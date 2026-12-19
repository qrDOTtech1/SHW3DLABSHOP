import { formatEuros } from "@/lib/utils";

type Produit = { category: string; sansAbonnement?: boolean | null; contactMoisInclus?: number | null; contactAbonnementCents?: number | null };
const normal = (s: string) => s.replace(/\s/g, "\u00a0");

/**
 * Seule mention d'abonnement affichée sur un produit, décidée par la base (Steven, 19/12 : « tout n'est pas sans abonnement »).
 * Un prix mensuel l'emporte toujours ; ni prix ni « sans abonnement » : on n'en parle pas.
 * « la carte continue de fonctionner » : vérifié, /r/[code] s'affiche sans regarder l'abonnement ; seules la modification et les statistiques s'arrêtent.
 */
export function mentionAbonnement(p: Produit): { sans: boolean; texte: string; precision: string } | null {
  if (p.contactAbonnementCents) {
    const prix = normal(`${formatEuros(p.contactAbonnementCents)}/mois`);
    return { sans: false, texte: `Fiche modifiable ${p.contactMoisInclus ? `${p.contactMoisInclus} mois inclus, puis ${prix}` : `pour ${prix}`} si vous voulez continuer à la modifier`,
      precision: "Si vous arrêtez là, votre page reste en ligne et l'objet continue de fonctionner tel quel." };
  }
  if (p.sansAbonnement) return { sans: true, texte: p.category === "souvenir" ? "Lien modifiable, sans abonnement" : "Sans abonnement", precision: "" };
  return null;
}
