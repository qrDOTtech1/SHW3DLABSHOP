import { NextResponse } from "next/server";
import { fiche, placesOffre } from "@/lib/fiche";
import { allumes } from "@/lib/vitrine/etat";
import { donneesCreer } from "@/lib/vitrine/produits-creer";
import { introuvable, META, photoVitrine, rendre, type Vue } from "@/lib/vitrine/rendu";
import { estServie } from "@/lib/vitrine/routes";
import { SHOP_SLUG } from "@/lib/seo";

export const dynamic = "force-dynamic";

/** Page de la nouvelle vitrine. Le middleware y envoie les visiteurs ; une visite directe est ramenée à la vraie adresse. */
export async function GET(req: Request, { params }: { params: Promise<{ page: string }> }) {
  const { page } = await params;
  if (!estServie(page)) return new NextResponse("Page introuvable", { status: 404 });
  if (req.headers.get("x-vitrine") !== "1") return new NextResponse(null, { status: 307, headers: { Location: META[page === "creer" ? "configurateur" : page].chemin } });
  const vers = req.headers.get("x-vitrine-vers");
  if (page === "creer" && vers?.startsWith("/configurateur?")) return new NextResponse(null, { status: 307, headers: { Location: vers, "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" } });   // 307 : l'interrupteur peut revenir en arrière
  const essai = req.headers.get("x-vitrine-essai") === "1"; let vue: Vue | undefined;
  const allume = await allumes(essai);
  const tetes = { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-cache", Vary: "Cookie", ...(essai ? { "X-Robots-Tag": "noindex" } : {}) };
  if (page === "creer") {
    const creer = await donneesCreer(req.headers.get("x-vitrine-produit") ?? "", allume, photoVitrine);
    if (!creer) return new NextResponse(null, { status: 307, headers: { Location: `/b/${SHOP_SLUG}`, "Cache-Control": "private, no-store" } });   // retiré de la vente à l'instant : la boutique
    return new NextResponse(await rendre(page, undefined, { allume, creer }), { headers: tetes });
  }
  if (page === "produit") {
    const p = await fiche(req.headers.get("x-vitrine-produit") ?? "");
    if (p) { const ville = (new URL(req.url).searchParams.get("ville") ?? "").trim().slice(0, 60); vue = { p, ville, places: await placesOffre(p, ville) }; }
  }
  const perdu = page === "produit" && !vue, h = perdu ? await introuvable() : await rendre(page, vue, { allume });
  return new NextResponse(h, { status: perdu ? 404 : 200, headers: tetes });
}
