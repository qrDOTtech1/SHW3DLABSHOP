/** 3DLAB : lots de courrier (tournées postales) et leurs cartes offertes, au format de l'API atelier. Fonction pure, testée. */
export type CarteLot = {
  ordre: number | null; entreprise: string; metier: string; ville: string;
  code: string; code_secret: string | null; lien: string;
};
export type LotAtelier = {
  id: string; nom: string; cree: string; statut: string; responsable: string; imprime_le: string | null; cartes: CarteLot[];
};

type LotSrc = { id: string; nom: string; creeLe: Date; statut: string; responsable: string; imprimeLe: Date | null };
type ProspectSrc = { lotCourrierId: string | null; lotOrdre: number | null; entreprise: string; nom: string; metier: string; ville: string; carteCode: string | null };

export function serialiserLots(lots: LotSrc[], prospects: ProspectSrc[], secrets: Map<string, string | null>, base: string): LotAtelier[] {
  const racine = base.replace(/\/+$/, "");
  return lots.map((l) => ({
    id: l.id, nom: l.nom, cree: l.creeLe.toISOString(), statut: l.statut, responsable: l.responsable,
    imprime_le: l.imprimeLe ? l.imprimeLe.toISOString() : null,
    cartes: prospects
      .filter((p) => p.lotCourrierId === l.id && p.carteCode)
      .sort((a, b) => (a.lotOrdre ?? 1e9) - (b.lotOrdre ?? 1e9))
      .map((p) => ({
        ordre: p.lotOrdre, entreprise: p.entreprise || p.nom, metier: p.metier, ville: p.ville,
        code: p.carteCode!, code_secret: secrets.get(p.carteCode!) ?? null, lien: `${racine}/r/${p.carteCode}`,
      })),
  }));
}
