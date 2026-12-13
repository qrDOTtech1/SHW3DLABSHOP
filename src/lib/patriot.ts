/** Jours où le logo du site passe en bleu, blanc, rouge (heure de Paris). */
export const JOURS_PATRIOT: { mois: number; du: number; au: number; nom: string }[] = [
  { mois: 5, du: 8, au: 8, nom: "8 mai" },
  { mois: 6, du: 21, au: 21, nom: "Fête de la musique" },
  { mois: 7, du: 13, au: 15, nom: "Fête nationale" },
  { mois: 11, du: 11, au: 11, nom: "11 novembre" },
];

/** NEXT_PUBLIC_LOGO_PATRIOT : "on" = toujours (grand match, événement), "off" = jamais, sinon selon le calendrier. */
export function logoPatriot(date = new Date()): boolean {
  const force = process.env.NEXT_PUBLIC_LOGO_PATRIOT?.trim().toLowerCase();
  if (force === "on") return true;
  if (force === "off") return false;
  const p = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", month: "numeric", day: "numeric" }).formatToParts(date);
  const mois = Number(p.find((x) => x.type === "month")?.value), jour = Number(p.find((x) => x.type === "day")?.value);
  return JOURS_PATRIOT.some((j) => j.mois === mois && jour >= j.du && jour <= j.au);
}
