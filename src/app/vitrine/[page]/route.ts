import { NextResponse } from "next/server";
import { fiche, placesOffre } from "@/lib/fiche";
import { introuvable, META, rendre, type Vue } from "@/lib/vitrine/rendu";
import { estPage } from "@/lib/vitrine/routes";

export const dynamic = "force-dynamic";

/** Page de la nouvelle vitrine. Le middleware y envoie les visiteurs ; une visite directe est ramenée à la vraie adresse. */
export async function GET(req: Request, { params }: { params: Promise<{ page: string }> }) {
  const { page } = await params;
  if (!estPage(page)) return new NextResponse("Page introuvable", { status: 404 });
  if (req.headers.get("x-vitrine") !== "1") return new NextResponse(null, { status: 307, headers: { Location: META[page].chemin } });
  const essai = req.headers.get("x-vitrine-essai") === "1"; let vue: Vue | undefined;
  if (page === "produit") {
    const p = await fiche(req.headers.get("x-vitrine-produit") ?? "");
    if (p) { const ville = (new URL(req.url).searchParams.get("ville") ?? "").trim().slice(0, 60); vue = { p, ville, places: await placesOffre(p, ville) }; }
  }
  const perdu = page === "produit" && !vue, h = perdu ? await introuvable() : await rendre(page, vue);
  return new NextResponse(h, { status: perdu ? 404 : 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-cache", Vary: "Cookie", ...(essai ? { "X-Robots-Tag": "noindex" } : {}) } });
}
