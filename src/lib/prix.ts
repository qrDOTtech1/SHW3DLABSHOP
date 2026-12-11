/** Prix par paliers de quantité (gamme) : [{ min, unitCents }] — le meilleur palier atteint s'applique à tout. */
import { formatCents } from "@/lib/utils";

export type Palier = { min: number; unitCents: number; lot?: boolean };   // lot : affiché « les 10 : 49 € »

export function paliers(raw: unknown): Palier[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((x) => ({ min: Number((x as Palier).min), unitCents: Number((x as Palier).unitCents), lot: Boolean((x as Palier).lot) }))
    .filter((x) => x.min > 1 && x.unitCents > 0)
    .sort((a, b) => a.min - b.min);
}

export function prixUnitaire(baseCents: number, tiers: Palier[], quantite: number): number {
  let u = baseCents;
  for (const t of tiers) if (quantite >= t.min && t.unitCents < u) u = t.unitCents;
  return u;
}

/** « les 10 : 49 € » (prix rond au lot) ou « 19 € l'unité dès 4 ». */
export function libellePalier(t: Palier): string {
  return t.lot ? `les ${t.min} : ${formatCents(t.unitCents * t.min)}` : `${formatCents(t.unitCents)} l'unité dès ${t.min}`;
}

/** Prochain palier (incitation) : « Encore 3 pour passer à 4,90 € l'unité ». */
export function prochainPalier(tiers: Palier[], quantite: number, baseCents: number): string | null {
  const t = tiers.find((x) => x.min > quantite && x.unitCents < prixUnitaire(baseCents, tiers, quantite));
  if (!t) return null;
  const manque = t.min - quantite;
  return `Encore ${manque} pour ${libellePalier(t)}`;
}
