/** Relance de paiement en ligne non finalisé : règles pures (testées). */

export const RELANCE_MIN_MS = 1 * 3600_000;
export const RELANCE_MAX_MS = 23 * 3600_000;

export type CandidatRelance = {
  createdAt: Date;
  email: string | null | undefined;
  refusEmails: boolean;
  dejaEnvoyee: boolean;
};

/** Commande créée il y a 1 h à 23 h, client joignable, pas désinscrit, pas déjà relancé. */
export function relanceEligible(c: CandidatRelance, now: Date): boolean {
  const age = now.getTime() - c.createdAt.getTime();
  if (age < RELANCE_MIN_MS || age > RELANCE_MAX_MS) return false;
  if (!c.email || !c.email.includes("@")) return false;
  if (c.refusEmails || c.dejaEnvoyee) return false;
  return true;
}
