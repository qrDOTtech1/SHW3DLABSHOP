import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { verifySession, SESSION_COOKIE } from "@/lib/session";
import { jetonAgentValide } from "@/lib/acces-agent";
import { cleEssai, codeProduit, COOKIE_ESSAI, creerPour, frein, pagePour, type EtatVitrine } from "@/lib/vitrine/routes";

/** Interrupteur de la nouvelle vitrine. Le dernier état connu sert tout de suite et se relit derrière, au plus toutes les 10 s,
 *  une seule lecture à la fois ; seul le tout premier visiteur attend. Aucune réponse depuis le démarrage : ancien site. */
let etat: { t: number; e: EtatVitrine | null } = { t: 0, e: null }, lecture: Promise<void> | null = null;
function relire(): Promise<void> {
  return (lecture ??= (async () => {
    try {
      const r = await fetch(`http://127.0.0.1:${process.env.PORT || 3000}/api/vitrine/etat`, { cache: "no-store", headers: { "x-vitrine-cle": await cleEssai().catch(() => "") }, signal: AbortSignal.timeout(etat.e ? 4000 : 1500) });
      if (r.ok) etat.e = (await r.json()) as EtatVitrine;
    } catch { /* on garde le dernier état connu */ }
    etat.t = Date.now() - (etat.e ? 0 : 9_000); lecture = null;      // rien de lu encore (démarrage) : on réessaie vite
  })());
}
async function actives(suite: (p: Promise<void>) => void): Promise<EtatVitrine> {
  if (!etat.e) await relire(); else if (Date.now() - etat.t > 10_000) suite(relire());
  return etat.e ?? { pages: [], produits: {}, pret: false };
}

async function vitrine(request: NextRequest, event: NextFetchEvent): Promise<NextResponse> {
  const { pathname, searchParams } = request.nextUrl, boutique = process.env.SHOP_SLUG?.trim() || "shw-3dlab", ancienne = pagePour(pathname, searchParams, boutique);
  const commande = ["/configurateur", "/boutique", `/b/${boutique}`].includes(pathname.replace(/\/+$/, ""));   // adresses qui peuvent mener au nouveau configurateur
  if (!(ancienne || commande) || frein() || !["GET", "HEAD"].includes(request.method)) return NextResponse.next();
  const c = request.cookies.get(COOKIE_ESSAI)?.value, essai = Boolean(c) && c === await cleEssai();
  const e = essai && !commande ? null : await actives((p) => event.waitUntil(p)), creer = e && commande ? creerPour(pathname, searchParams, boutique, e, essai) : null;
  const page = creer ? "creer" : ancienne;
  if (!page || (!creer && !essai && !e?.pages.includes(page))) return NextResponse.next();
  const h = new Headers(request.headers); h.set("x-vitrine", "1"); if (essai) h.set("x-vitrine-essai", "1"); else h.delete("x-vitrine-essai");
  const url = request.nextUrl.clone(); url.pathname = `/vitrine/${page}`;
  h.delete("x-vitrine-produit"); h.delete("x-vitrine-vers");
  if (creer && "vers" in creer) { h.set("x-vitrine-vers", creer.vers); url.search = ""; }       // ancien lien : la route renvoie une adresse relative (ici, elle partirait vers « localhost » derrière Railway)
  else if (page === "produit" || creer) h.set("x-vitrine-produit", creer ? creer.code : codeProduit(pathname) ?? "");
  return NextResponse.rewrite(url, { request: { headers: h } });
}

/** Guards the shop back-office (/dashboard) by checking the signed session cookie. */
export async function middleware(request: NextRequest, event: NextFetchEvent) {
  const path = request.nextUrl.pathname;
  const isProtected =
    path.startsWith("/dashboard");
  if (!isProtected) return vitrine(request, event);

  if (jetonAgentValide(request.headers.get("x-agent-token"))) {
    console.log("[acces-agent]", request.method, path);
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const profileId = token ? await verifySession(token) : null;

  if (!profileId) {
    const url = request.nextUrl.clone();
    // aucun lien vers la connexion : l'accès au back-office se fait par l'adresse secrète /acces/<ADMIN_LOGIN_SLUG>
    url.pathname = "/";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/", "/boutique", "/b/:slug", "/services", "/solution", "/ville", "/pourquoi-shw3d", "/cartes-nfc", "/configurateur", "/produits/:code", "/creation-site", "/exemples-sites"],
};
