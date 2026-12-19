import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import type { Product } from "@/lib/commande-config";
import { mentionAbonnement } from "@/lib/mention-abonnement";
import { productImage } from "@/lib/nfc-catalog";
import type { OfferLike } from "@/lib/offers";
import { SHOP_SLUG } from "@/lib/seo";
import { paiementEnLigne } from "@/lib/stripe";

/** Produit et offres tels que le client les voit : ancien parcours (/b/[slug]) et nouveau configurateur lisent la même chose. */
export const CHAMPS_PRODUIT = {
  id: true, name: true, description: true, category: true, priceCents: true,
  durationMinutes: true, imageUrl: true, withNfc: true, compareAtCents: true, priceTiers: true, couleursMax: true,
  surfaceImposee: true, logoClient: true, nomsMultiples: true, packContents: true, code: true, sansAbonnement: true, biTag: true, outil: true,
  optionBraille: true, optionLed: true, optionGrattoir: true, contactMoisInclus: true, contactAbonnementCents: true,
  addons: { where: { isActive: true }, orderBy: { createdAt: "asc" }, select: { id: true, name: true, priceCents: true } },
} satisfies Prisma.ServiceSelect;
export const CHAMPS_OFFRE = { id: true, label: true, kind: true, serviceId: true, minQuantity: true, minTotalCents: true, discountPercent: true, giftLabel: true } satisfies Prisma.OfferSelect;
export type ServiceVendu = Prisma.ServiceGetPayload<{ select: typeof CHAMPS_PRODUIT }>;

/** Liste blanche : ce qui n'est pas écrit ici ne part pas au navigateur. */
export function enProduit(s: ServiceVendu): Product {
  return {
    id: s.id, name: s.name, description: s.description, category: s.category, with_nfc: s.withNfc,
    price_cents: s.priceCents, compare_at_cents: s.compareAtCents, lead_days: Math.max(1, Math.round(s.durationMinutes / 1440)),
    image_url: s.imageUrl, price_tiers: s.priceTiers, couleurs_max: s.couleursMax, surface_imposee: s.surfaceImposee,
    logo_client: s.logoClient, noms_multiples: s.nomsMultiples, sans_abonnement: s.sansAbonnement, bi_tag: s.biTag, code: s.code, outil: s.outil,
    option_braille: s.optionBraille, option_led: s.optionLed, option_grattoir: s.optionGrattoir,
    contact_mois: s.contactMoisInclus, contact_abonnement: s.contactAbonnementCents,
    pack_contents: (s.packContents as Product["pack_contents"]) ?? null,
    addons: s.addons.map((a) => ({ id: a.id, name: a.name, price_cents: a.priceCents })),
  };
}

export type Mention = { sans: boolean; texte: string; precision: string } | null;
export type DonneesCreer = { slug: string; stripe: boolean; politique: string | null; offres: OfferLike[]; produit: Product; mention: Mention;
  famille: { code: string; nom: string; prix: number; image: string | null; pret: boolean }[] };

/** Données de la page « creer » à partir de ce qui vient de la base (sans accès à la base : testé). */
export function composerCreer(p: ServiceVendu, autres: Pick<ServiceVendu, "code" | "name" | "priceCents" | "category" | "imageUrl">[], boutique: { stripe: boolean; politique: string | null; offres: OfferLike[] },
  allume: (code: string) => boolean, image?: (code: string) => string | undefined): DonneesCreer {
  return { slug: SHOP_SLUG, stripe: boutique.stripe, politique: boutique.politique,
    offres: boutique.offres.map((o) => ({ id: o.id, label: o.label, kind: o.kind, serviceId: o.serviceId, minQuantity: o.minQuantity, minTotalCents: o.minTotalCents, discountPercent: o.discountPercent, giftLabel: o.giftLabel })),
    produit: enProduit(p), mention: mentionAbonnement(p),
    famille: autres.filter((x) => x.code && x.code !== p.code && !x.code.startsWith("offre-"))      // offre envoyée à la main : jamais montrée ailleurs
      .map((x) => ({ code: x.code!, nom: x.name, prix: x.priceCents, image: image?.(x.code!) ?? productImage(x.category, x.imageUrl, x.code), pret: allume(x.code!) })) };
}

/** null : produit inconnu ou retiré. Base injoignable : l'erreur remonte. Toujours relu en base : c'est la page où l'on paie. */
export async function donneesCreer(code: string, allume: (code: string) => boolean, image?: (code: string) => string | undefined): Promise<DonneesCreer | null> {
  const b = await db.business.findFirst({ where: { slug: SHOP_SLUG, isActive: true }, select: { id: true, cancellationPolicy: true, stripeConnected: true, stripeAccountId: true } });
  if (!b) return null;
  const [services, offres] = await Promise.all([
    db.service.findMany({ where: { businessId: b.id, isActive: true }, orderBy: { createdAt: "asc" }, select: CHAMPS_PRODUIT }),
    db.offer.findMany({ where: { businessId: b.id, isActive: true }, orderBy: { sortOrder: "asc" }, select: CHAMPS_OFFRE }),
  ]);
  const p = services.find((s) => s.code === code);
  return p ? composerCreer(p, services, { stripe: paiementEnLigne(b), politique: b.cancellationPolicy, offres }, allume, image) : null;
}

/** JSON posé dans une balise <script> : « < » échappé, aucun texte de la base ne peut la fermer. */
export const jsonPage = (x: unknown) => JSON.stringify(x).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
