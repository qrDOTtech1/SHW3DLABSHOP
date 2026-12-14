import { db } from "@/lib/db";

export const SITE = (process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://shw3d.pro").replace(/\/$/, "");
export const SHOP_SLUG = process.env.SHOP_SLUG?.trim() || "shw-3dlab";

/** Prix d'appel du catalogue (Carte QR) : repli quand la base n'est pas joignable. */
export const PRIX_APPEL = 900;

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

/** Conditions reelles (CGV) : objet personnalise = pas de retractation, defaut refait ou rembourse ; livraison offerte en France. */
export const RETOURS = {
  "@type": "MerchantReturnPolicy", applicableCountry: "FR",
  returnPolicyCategory: "https://schema.org/MerchantReturnNotPermitted",   // personnalise (art. L221-28 3°) ; defaut : refait ou rembourse
};
export function livraison(joursFabrication: number) {
  return {
    "@type": "OfferShippingDetails",
    shippingRate: { "@type": "MonetaryAmount", value: "0", currency: "EUR" },
    shippingDestination: { "@type": "DefinedRegion", addressCountry: "FR" },
    deliveryTime: { "@type": "ShippingDeliveryTime",
      handlingTime: { "@type": "QuantitativeValue", minValue: 1, maxValue: Math.max(1, joursFabrication), unitCode: "DAY" },
      transitTime: { "@type": "QuantitativeValue", minValue: 2, maxValue: 4, unitCode: "DAY" } },
  };
}
