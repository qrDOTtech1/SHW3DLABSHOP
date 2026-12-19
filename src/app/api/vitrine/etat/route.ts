import { NextResponse } from "next/server";
import { etatVitrine } from "@/lib/vitrine/etat";
import { cleEssai } from "@/lib/vitrine/routes";

export const dynamic = "force-dynamic";
/** Interrupteur, lu par le middleware. Les identifiants (offres envoyées à la main comprises) ne sont donnés qu'à lui. */
export async function GET(req: Request) {
  const h = { "Cache-Control": "no-store" };
  try {
    const { pages, produits, pret } = await etatVitrine(), cle = await cleEssai().catch(() => ""), moi = Boolean(cle) && req.headers.get("x-vitrine-cle") === cle;
    return NextResponse.json({ pages: moi ? pages : pages.filter((p) => !p.startsWith("creer:offre-")), produits: moi ? produits : {}, pret }, { headers: h });
  }
  catch { return NextResponse.json({ error: "base injoignable" }, { status: 503, headers: h }); }
}
