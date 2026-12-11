import { db } from "@/lib/db";

export const SITE = (process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://shw3d.pro").replace(/\/$/, "");
export const SHOP_SLUG = process.env.SHOP_SLUG?.trim() || "shw-3dlab";

/** Prix d'appel (le moins cher de la gamme active), pour les données structurées et les pages. */
export async function prixMini(): Promise<number | null> {
  const s = await db.service.findFirst({
    where: { isActive: true, business: { slug: SHOP_SLUG } }, orderBy: { priceCents: "asc" }, select: { priceCents: true },
  }).catch(() => null);
  return s?.priceCents ?? null;
}

export function jsonLd(data: object) {
  return { __html: JSON.stringify(data).replace(/</g, "\\u003c") };
}

export const ORGANISATION = {
  "@context": "https://schema.org", "@type": "Organization", name: "SHW3D", url: SITE,
  logo: `${SITE}/brand/icone-192.png`, description: "Cartes de visite NFC et QR, porte-clés et présentoirs fabriqués en France, à la commande.",
};
