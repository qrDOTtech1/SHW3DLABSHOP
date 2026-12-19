import { NextResponse } from "next/server";
import { META, rendre } from "@/lib/vitrine/rendu";
import { estPage } from "@/lib/vitrine/routes";

export const dynamic = "force-dynamic";

/** Page de la nouvelle vitrine. Le middleware y envoie les visiteurs ; une visite directe est ramenée à la vraie adresse. */
export async function GET(req: Request, { params }: { params: Promise<{ page: string }> }) {
  const { page } = await params;
  if (!estPage(page)) return new NextResponse("Page introuvable", { status: 404 });
  if (req.headers.get("x-vitrine") !== "1") return new NextResponse(null, { status: 307, headers: { Location: META[page].chemin } });
  const h = await rendre(page), essai = req.headers.get("x-vitrine-essai") === "1";
  return new NextResponse(h, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-cache", Vary: "Cookie", ...(essai ? { "X-Robots-Tag": "noindex" } : {}) } });
}
