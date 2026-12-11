/** Offres automatiques (remise selon la quantité, cadeau selon le montant ou la quantité) : calcul pur, partagé
 *  entre le tunnel (affichage + incitations « encore 2 pour… ») et le serveur (montant réellement facturé). */

export type OfferLike = {
  id: string; label: string; kind: string; serviceId: string | null; minQuantity: number | null;
  minTotalCents: number | null; discountPercent: number | null; giftLabel: string | null;
};

export type OffersResult = {
  discountPercent: number; discountCents: number; offerLabel: string | null;
  gifts: string[]; next: string[];
  /** cadeaux selon le montant : pour la barre de progression du panier */
  paliersCadeau: { label: string; minTotalCents: number; atteint: boolean }[];
};

export function applyOffers(offers: OfferLike[], productId: string, quantity: number, grossCents: number, unitCents: number): OffersResult {
  const visees = offers.filter((o) => !o.serviceId || o.serviceId === productId);
  let best: OfferLike | null = null;
  const gifts: string[] = [], next: string[] = [];
  const paliersCadeau: OffersResult["paliersCadeau"] = [];
  let prochainPalier: OfferLike | null = null;           // seulement le palier de remise le plus proche
  for (const o of visees) {
    const okQ = !o.minQuantity || quantity >= o.minQuantity;
    const okT = !o.minTotalCents || grossCents >= o.minTotalCents;
    if (o.kind === "quantite" && o.discountPercent) {
      if (okQ && okT) { if (!best || o.discountPercent > (best.discountPercent ?? 0)) best = o; }
      else if (o.minQuantity && quantity < o.minQuantity && (!prochainPalier || o.minQuantity < (prochainPalier.minQuantity ?? 0))) {
        prochainPalier = o;
      }
    } else if (o.kind === "cadeau" && o.giftLabel) {
      if (o.minTotalCents) paliersCadeau.push({ label: o.giftLabel, minTotalCents: o.minTotalCents, atteint: okQ && okT });
      if (okQ && okT) gifts.push(o.giftLabel);
      else if (o.minTotalCents && grossCents < o.minTotalCents) {
        /* affiché en barre de progression (paliersCadeau), pas en texte */
      } else if (o.minQuantity && quantity < o.minQuantity) {
        next.push(`Encore ${o.minQuantity - quantity} exemplaire(s) pour recevoir : ${o.giftLabel}`);
      }
    }
  }
  if (prochainPalier) {
    const manque = (prochainPalier.minQuantity ?? 0) - quantity;
    next.unshift(`Encore ${manque} exemplaire${manque > 1 ? "s" : ""} pour ${prochainPalier.label.toLowerCase()}`);
  }
  const discountPercent = best?.discountPercent ?? 0;
  const discountCents = Math.round((grossCents * discountPercent) / 100);
  void unitCents;
  return { discountPercent, discountCents, offerLabel: best?.label ?? null, gifts, next: next.slice(0, 2),
    paliersCadeau: paliersCadeau.sort((a, b) => a.minTotalCents - b.minTotalCents) };
}
