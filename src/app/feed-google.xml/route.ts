import { db } from "@/lib/db";
import { SHOP_SLUG, SITE } from "@/lib/seo";
import { productImage } from "@/lib/nfc-catalog";
import { imagesProduit } from "@/lib/images-produits";
import { fluxGoogle } from "@/lib/flux-google";

export const dynamic = "force-dynamic";   // généré depuis la base à chaque requête (prix, stock, descriptions à jour)

/** Flux produits Google Merchant Center (RSS 2.0 + espace de noms g:). */
export async function GET() {
  const produits = await db.service.findMany({
    where: { isActive: true, code: { not: null }, business: { slug: SHOP_SLUG }, NOT: { code: { startsWith: "offre-" } } },
    select: { code: true, name: true, description: true, priceCents: true, compareAtCents: true, category: true, imageUrl: true },
    orderBy: { priceCents: "asc" },
  });
  const xml = fluxGoogle(produits.map((p) => { const [une, ...autres] = imagesProduit(p.code).map((x) => x.src); return { ...p, image: une ?? productImage(p.category, p.imageUrl, p.code), autres }; }), SITE);
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=900" } });
}
