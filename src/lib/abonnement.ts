/** Abonnement de la carte de contact (2,90 €/mois) : règles de dates, sans dépendance (testées). */

/** Marge après la fin d'une période payée : laisse à Stripe le temps de relancer un paiement refusé. */
export const GRACE_JOURS = 3;
const JOUR = 86400_000;

/** Nouvelle date de fin de modification après un paiement : fin de la période payée + marge, jamais en recul. */
export function echeanceApresPaiement(actuelle: Date | null, finPeriode: Date): Date {
  const cible = new Date(finPeriode.getTime() + GRACE_JOURS * JOUR);
  return actuelle && actuelle > cible ? actuelle : cible;
}

/**
 * Premier prélèvement = fin des mois offerts (période d'essai Stripe). Stripe exige un essai d'au moins 48 h :
 * en dessous, ou si la période est finie, on facture tout de suite (undefined = pas d'essai).
 */
export function finEssai(modifiableJusquau: Date | null, maintenant = new Date()): number | undefined {
  if (!modifiableJusquau || modifiableJusquau.getTime() < maintenant.getTime() + 49 * 3600_000) return undefined;
  return Math.floor(modifiableJusquau.getTime() / 1000);
}

/** Rappel « fin des mois offerts » : 7 jours avant, seulement sans abonnement en cours. */
export function rappelFinEssaiDu(l: { modifiableJusquau: Date | null; abonnement: string | null }, maintenant = new Date()) {
  if (!l.modifiableJusquau || l.abonnement === "actif") return false;
  const reste = l.modifiableJusquau.getTime() - maintenant.getTime();
  return reste > 0 && reste <= 7 * JOUR;
}
