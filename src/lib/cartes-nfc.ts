/** Cartes NFC / QR côté atelier : cartes offertes, appareils, CSV (sans dépendance, testé). */

/** Une carte offerte se réclame pendant 1 an à compter de sa création ; ensuite elle expire. */
export const VALIDITE_OFFRE_JOURS = 365;
const JOUR = 86400_000;
const ALPHABET_CODE = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";   // sans I, L, O, 0, 1 : lisible une fois imprimé

/** Code de réclamation secret (7 caractères ≈ 2,7·10¹⁰ combinaisons ; tentatives limitées côté serveur). */
export function genererCodeReclamation(longueur = 7, alea: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))) {
  return Array.from(alea(longueur), (x) => ALPHABET_CODE[x % ALPHABET_CODE.length]).join("");
}

/** « abc-d 23x » -> « ABCD23X » (le client tape le code imprimé comme il le lit, avec ou sans tirets ni espaces). */
export function normaliserCode(v: string) {
  return v.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/** Type d'appareil déduit du user-agent ; null = robot ou aperçu de lien (WhatsApp, Facebook…) : le scan ne compte pas. */
export function appareilDepuisUA(ua: string | null | undefined): "ios" | "android" | "autre" | null {
  const u = ua ?? "";
  if (!u || /bot|crawl|spider|preview|facebookexternalhit|whatsapp|telegram|slack|discord|curl|wget|python|headless/i.test(u)) return null;
  if (/iPhone|iPad|iPod/.test(u)) return "ios";
  if (/Android/.test(u)) return "android";
  return "autre";
}

/** Arrondi à la minute (on ne garde pas plus précis). */
export function aLaMinute(d = new Date()) {
  return new Date(Math.floor(d.getTime() / 60_000) * 60_000);
}

export type CarteOfferte = { codeReclamation: string | null; customerId: string | null; bookingId: string | null; premierScan: Date | null; createdAt: Date;
  /** prolongation décidée par l'atelier (sinon 1 an après la création) */
  offreJusquau?: Date | null };

/**
 * État d'une carte offerte : en stock (jamais scannée), scannée mais pas encore réclamée, réclamée,
 * ou expirée (non réclamée 1 an après sa création). null = pas une carte offerte.
 */
export function etatOffre(l: CarteOfferte, maintenant = new Date()): "stock" | "en_attente" | "reclamee" | "expiree" | null {
  if (!l.codeReclamation) return null;
  if (l.customerId || l.bookingId) return "reclamee";
  if (maintenant.getTime() >= limiteReclamation(l).getTime()) return "expiree";
  return l.premierScan ? "en_attente" : "stock";
}

/** Date limite de réclamation : 1 an après la création de la carte, ou la date prolongée par l'atelier si elle est plus tard. */
export function limiteReclamation(l: Pick<CarteOfferte, "createdAt" | "offreJusquau">) {
  const base = l.createdAt.getTime() + VALIDITE_OFFRE_JOURS * JOUR;
  return new Date(Math.max(base, l.offreJusquau?.getTime() ?? 0));
}

const cel = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
/** CSV (séparateur « ; », BOM pour Excel). */
export function csv(entetes: string[], lignes: unknown[][]) {
  return "\uFEFF" + [entetes, ...lignes].map((l) => l.map(cel).join(";")).join("\r\n");
}
