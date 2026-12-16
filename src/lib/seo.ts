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
  "@context": "https://schema.org", "@type": "Organization", "@id": `${SITE}/#organisation`,
  name: "SHW3D", alternateName: ["SHW 3D", "shw3d.pro", "SHW3D boutique officielle"], url: SITE,
  logo: { "@type": "ImageObject", url: `${SITE}/brand/email/logo.png`, width: 440, height: 87 },
  image: `${SITE}/brand/icone-192.png`,
  description: "SHW3D fabrique des cartes de visite NFC et QR imprimées en 3D en relief, des porte-clés et des présentoirs d'avis, à la commande, dans deux ateliers en France : Val-de-Marne et Vannes.",
  slogan: "La carte de visite qu'on pose sur le téléphone.",
  areaServed: { "@type": "Country", name: "France" },
  location: [
    { "@type": "Place", name: "Atelier SHW3D Val-de-Marne", address: { "@type": "PostalAddress", addressRegion: "Val-de-Marne", addressCountry: "FR" } },
    { "@type": "Place", name: "Atelier SHW3D Vannes", address: { "@type": "PostalAddress", addressLocality: "Vannes", addressRegion: "Morbihan", addressCountry: "FR" } },
  ],
  knowsAbout: ["carte de visite NFC", "carte de visite QR code", "impression 3D", "présentoir avis Google NFC"],
};

/** Nom du site pour Google (affiché au-dessus du lien dans les résultats). */
export const SITE_WEB = { "@context": "https://schema.org", "@type": "WebSite", "@id": `${SITE}/#site`, name: "SHW3D", alternateName: "SHW 3D", url: SITE,
  publisher: { "@id": `${SITE}/#organisation` }, inLanguage: "fr-FR" };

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
