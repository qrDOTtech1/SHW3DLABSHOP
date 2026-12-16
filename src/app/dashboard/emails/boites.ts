import "server-only";
import { db } from "@/lib/db";
import { DOMAINE } from "@/lib/courriels";

export const BOITES_DE_BASE = ["steven", "hugo", "commandes", "contact"].map((l) => `${l}@${DOMAINE}`);

/** Adresses @shw3d.pro déjà vues (reçues ou envoyées) + les boîtes de base. */
export async function boitesConnues(businessId: string): Promise<string[]> {
  const lignes = await db.courriel.findMany({
    where: { businessId }, orderBy: { recuLe: "desc" }, take: 2000, select: { a: true, cc: true, de: true },
  });
  const set = new Set(BOITES_DE_BASE);
  for (const l of lignes) for (const x of [...l.a, ...l.cc, l.de]) if (x.endsWith(`@${DOMAINE}`)) set.add(x);
  return [...set].sort();
}
