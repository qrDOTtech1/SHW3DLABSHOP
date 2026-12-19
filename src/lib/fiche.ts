import "server-only";
import { db } from "@/lib/db";
import { productImage } from "@/lib/nfc-catalog";
import { imagesProduit } from "@/lib/images-produits";
import { livraison, RETOURS, SHOP_SLUG, SITE } from "@/lib/seo";
import { mentionAbonnement } from "@/lib/mention-abonnement";
import { formatEuros } from "@/lib/utils";

/** Fiche produit : lecture, arguments et données pour Google, communs à l'ancienne et à la nouvelle page. */
const lireFiche = (code: string) => db.service.findFirst({
  where: { code, isActive: true, business: { slug: SHOP_SLUG } },
  select: { id: true, code: true, name: true, description: true, priceCents: true, compareAtCents: true, category: true,
    imageUrl: true, withNfc: true, biTag: true, outil: true, sansAbonnement: true, contactMoisInclus: true, priceTiers: true,
    contactAbonnementCents: true, durationMinutes: true, logoClient: true, optionBraille: true, optionLed: true },
});
export type Fiche = NonNullable<Awaited<ReturnType<typeof lireFiche>>>;
export const codeValable = (code: string) => /^[a-z0-9-]{2,40}$/.test(code);
/** null : produit inconnu ou retiré. Base injoignable : l'erreur remonte. */
export const fiche = async (code: string) => (codeValable(code) ? lireFiche(code) : null);

/** Offre de lancement : vrai compteur = commandes confirmées de l'offre livrées dans cette ville (10 au plus). */
export async function placesOffre(p: Fiche, ville: string) {
  return p.code?.startsWith("offre-") && ville ? Math.max(0, 10 - await db.booking.count({ where: { serviceId: p.id,
    status: { in: ["confirmed", "completed"] }, shippingAddress: { contains: ville, mode: "insensitive" } } }).catch(() => 0)) : null;
}

const walletActif = () => Boolean(process.env.GOOGLE_WALLET_ISSUER_ID?.trim() && process.env.GOOGLE_WALLET_SA_JSON?.trim());
const jours = (p: Fiche) => Math.max(1, Math.round(p.durationMinutes / 1440));

/** avecPrix : la ligne sur l'abonnement (la nouvelle fiche l'écrit déjà sous le bouton d'achat). */
export function pointsFiche(p: Fiche, avecPrix = true): string[] {
  const sans = mentionAbonnement(p)?.sans ? ", sans abonnement" : "";
  return [
    p.biTag ? "Deux puces NFC : un lien par face (contact au recto, avis au verso)" : p.withNfc ? "Puce NFC intégrée et programmée : on approche le téléphone, on touche la notification" : "QR code imprimé : se scanne avec l'appareil photo",
    p.logoClient && "Votre logo en relief",
    p.category === "souvenir" ? "Quatre modèles au choix : notre chanson, mariage, naissance, voyage" : null,
    p.category === "souvenir" ? "Vos textes, la police et deux couleurs au choix (plus de 70 teintes)" : "Textes, police, couleurs et finitions au choix (plus de 70 teintes)",
    p.category === "souvenir" ? `Lien modifiable depuis votre espace client${sans}` :
    p.category === "presentoir" ? `Votre lien personnalisé (avis Google, Instagram, prise de rendez-vous ou Wi-Fi), réglé à la commande${sans}`
      : `Carte de contact numérique livrée avec l'objet${p.contactMoisInclus ? ", modifiable depuis votre espace client" : `, réglée à la commande${sans}`}`,
    avecPrix && p.contactAbonnementCents ? `${mentionAbonnement(p)!.texte}. ${mentionAbonnement(p)!.precision}` : null,
    // Google Wallet : annoncé seulement quand il est réellement branché (variables posées par Steven sur Railway)
    p.category === "souvenir" && "Le contenu reste chez le service que vous choisissez : s'il y est supprimé, il ne s'ouvre plus",
    walletActif() && p.category !== "presentoir" && p.category !== "souvenir" && "Livrée avec sa version Google Wallet, prête à partager en deux gestes",
    p.optionBraille && "Nom en braille offert, sur demande",
    p.optionLed && "Option puce lumineuse",
    `Fabriqué en France à la commande, expédié sous ~${jours(p)} jours`,
  ].filter(Boolean) as string[];
}

/** Titre pour Google : les mots que les gens tapent. Le nom du produit, lui, reste celui de la base. */
const TITRES: Record<string, string> = {
  "carte-nfc-essentiel": "Carte de visite NFC simple", "carte-qr": "Carte de visite QR code en relief", "carte-aimantee": "Carte de visite aimantée, NFC", "carte-denudeur": "Carte de visite électricien, dénudeur",
  "carte-peigne": "Carte de visite barbier, peigne", "carte-jauge": "Carte de visite jauge de perçage", "carte-pied": "Carte de visite pied à coulisse", "carte-regle": "Carte de visite règle, NFC", "porte-cle-nfc": "Porte-clé NFC personnalisé", "presentoir-avis": "Présentoir NFC, modèles au choix",
};
const couper = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, n - 1).replace(/\s+\S*$/, "").replace(/[\s,;:.]+$/, "")}…`);

export function metaFiche(p: Fiche) {
  const sans = mentionAbonnement(p)?.sans;
  return { titre: `${TITRES[p.code ?? ""] ?? p.name}${sans && p.code === "carte-nfc-essentiel" ? " sans abonnement" : ""} — ${formatEuros(p.priceCents)}`, image: imagesProduit(p.code)[0]?.src ?? productImage(p.category, p.imageUrl, p.code),
    description: couper(`${p.name} à ${formatEuros(p.priceCents)}${sans ? ", sans abonnement" : ""} : ${p.description ?? ""}`, 158),
    chemin: `/produits/${p.code}`, cachee: Boolean(p.code?.startsWith("offre-")) };   // offre envoyée à la main : jamais dans Google
}

/** /cartes-nfc : la carte montrée en tête avec son prix, et la liste des trois cartes comparées. */
export function schemasCartes(produits: { code: string | null; name: string; description: string | null; priceCents: number; category: string; imageUrl: string | null; durationMinutes?: number }[]): object[] {
  const pro = produits.find((p) => p.code === "carte-nfc-pro"), trois = ["carte-nfc-pro", "carte-nfc-essentiel", "carte-qr"].map((c) => produits.find((p) => p.code === c)).filter((p) => p !== undefined);
  return [...(pro?.durationMinutes ? [schemasFiche(pro as Fiche)[0]] : []),
    ...(trois.length ? [{ "@context": "https://schema.org", "@type": "ItemList", itemListElement: trois.map((p, i) => ({ "@type": "ListItem", position: i + 1, name: p.name, url: `${SITE}/produits/${p.code}` })) }] : [])];
}

/** Données structurées : le produit et le fil d'Ariane. */
export function schemasFiche(p: Fiche): object[] {
  const { image } = metaFiche(p), images = imagesProduit(p.code).map((x) => SITE + x.src);
  return [{
    "@context": "https://schema.org", "@type": "Product", name: p.name, sku: p.code, description: p.description ?? p.name,
    brand: { "@type": "Brand", name: "SHW3D" }, countryOfOrigin: "FR", ...(images.length ? { image: images } : image ? { image: [SITE + image] } : {}),
    offers: { "@type": "Offer", price: (p.priceCents / 100).toFixed(2), priceCurrency: "EUR", availability: "https://schema.org/InStock",
      url: `${SITE}/produits/${p.code}`, seller: { "@type": "Organization", name: "SHW3D" },
      hasMerchantReturnPolicy: RETOURS, shippingDetails: livraison(jours(p)) },
  }, { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: "Accueil", item: SITE },
    { "@type": "ListItem", position: 2, name: "La gamme", item: `${SITE}/b/${SHOP_SLUG}` },
    { "@type": "ListItem", position: 3, name: p.name, item: `${SITE}/produits/${p.code}` } ] }];
}
