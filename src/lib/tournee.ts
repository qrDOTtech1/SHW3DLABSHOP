/** Tournée mobile (onglet Postal) : fonctions pures partagées entre l'écran, les actions serveur et les tests. */
import { DETOUR, haversineKm, MODES, type Mode, type Point } from "@/lib/postal";

export const RESULTATS = {
  remis: { nom: "Remis en main propre", court: "remis", lettre: "R", puce: "bg-emerald-600" },
  bal: { nom: "Déposé dans la boîte aux lettres", court: "BAL", lettre: "B", puce: "bg-teal-600" },
  absent: { nom: "Fermé / absent (repasser)", court: "absent", lettre: "A", puce: "bg-amber-500" },
  refus: { nom: "Refus (ne plus contacter)", court: "refus", lettre: "X", puce: "bg-rose-600" },
  introuvable: { nom: "Adresse introuvable", court: "introuvable", lettre: "?", puce: "bg-neutral-600" },
} as const;
export type Resultat = keyof typeof RESULTATS;
export const estResultat = (r: unknown): r is Resultat => typeof r === "string" && Object.hasOwn(RESULTATS, r);

/** Légende des cases de la feuille de tournée PDF. */
export const LEGENDE_PDF = "Cases : R = remis en main propre, B = boîte aux lettres, A = absent (repasser), X = refus (ne plus contacter), ? = adresse introuvable";

export type Arret = { id: string; lat: number | null; lon: number | null; resultat: Resultat | null; stop?: boolean };

/** Un arrêt est « à faire » tant qu'il n'a pas de résultat et que le commerce n'a pas demandé à ne plus être contacté. */
export const aFaire = (a: Pick<Arret, "resultat" | "stop">) => a.resultat == null && !a.stop;

export function progression(arrets: Pick<Arret, "resultat" | "stop">[]) {
  const total = arrets.length;
  const restants = arrets.filter(aFaire).length;
  const faits = total - restants;
  return { faits, total, restants, pourcent: total ? Math.round((faits / total) * 100) : 100 };
}

/** Compte des résultats (pour le résumé et les compteurs du lot). */
export function compterResultats(rs: (string | null | undefined)[]): Record<Resultat, number> {
  const c = { remis: 0, bal: 0, absent: 0, refus: 0, introuvable: 0 };
  for (const r of rs) if (estResultat(r)) c[r]++;
  return c;
}

const pt = (a: { lat: number | null; lon: number | null }): Point | null => (a.lat != null && a.lon != null ? { lat: a.lat, lon: a.lon } : null);

/** Arrêt à faire le plus proche d'une position (null si aucun arrêt localisé à faire). */
export function arretPlusProche<T extends Arret>(pos: Point, arrets: T[]): { arret: T; km: number } | null {
  let best: { arret: T; km: number } | null = null;
  for (const a of arrets) {
    const p = pt(a);
    if (!p || !aFaire(a)) continue;
    const km = haversineKm(pos, p);
    if (!best || km < best.km) best = { arret: a, km };
  }
  return best;
}

/** Distance restante (km, détour inclus) : position (ou arrêt courant) puis les arrêts à faire dans l'ordre, et durée estimée. */
export function resteAParcourir(depuis: Point | null, arrets: Arret[], mode: Mode): { km: number; minutes: number } {
  let prec = depuis, km = 0;
  for (const a of arrets) {
    const p = pt(a);
    if (!p || !aFaire(a)) continue;
    if (prec) km += haversineKm(prec, p) * DETOUR;
    prec = p;
  }
  return { km, minutes: (km / MODES[mode].kmh) * 60 };
}

/** Prochain arrêt à faire après l'indice donné (en bouclant), -1 si tout est fait. */
export function suivant(arrets: Pick<Arret, "resultat" | "stop">[], depuis: number): number {
  const n = arrets.length;
  for (let k = 1; k <= n; k++) { const i = (depuis + k) % n; if (aFaire(arrets[i])) return i; }
  return -1;
}

export type EtatProspect = { statut: string; prochaineAction: Date | null; distribueLe: Date | null; geoEchec: boolean; notes: string };

/** Mise à jour du prospect pour un résultat (mêmes effets que « Marquer distribué » pour remis et BAL). */
export function majProspect(r: Resultat, avant: EtatProspect, now: Date, note = "") {
  const base = { tourneeResultat: r, tourneeLe: now };
  switch (r) {
    case "remis":
    case "bal":
      return { ...base, distribueLe: avant.distribueLe ?? now, statut: avant.statut === "stop" ? "stop" : "contacte", prochaineAction: new Date(now.getTime() + 14 * 86400_000) };
    case "absent":
      return { ...base };   // statut inchangé (reste « à contacter ») : à repasser
    case "refus":
      return { ...base, statut: "stop", prochaineAction: null };
    case "introuvable": {
      const ligne = `Tournée ${now.toLocaleDateString("fr-FR")} : adresse introuvable${note ? ` (${note})` : ""}`;
      return { ...base, geoEchec: true, notes: avant.notes ? `${avant.notes}\n${ligne}` : ligne };
    }
  }
}

/** Texte de l'échange enregistré dans l'historique du prospect. */
export function resumeAction(lot: string, r: Resultat, note: string, photoUrl?: string | null) {
  return `Tournée ${lot} : ${RESULTATS[r].nom}${note ? ` [${note}]` : ""}${photoUrl ? ` Photo de preuve : ${photoUrl}` : ""}`;
}

/** Liens de navigation vers un arrêt. */
export function lienGoogle(p: Point, mode: Mode) {
  return `https://www.google.com/maps/dir/?api=1&destination=${p.lat.toFixed(6)},${p.lon.toFixed(6)}&travelmode=${MODES[mode].google}`;
}
export const lienWaze = (p: Point) => `https://waze.com/ul?ll=${p.lat.toFixed(6)},${p.lon.toFixed(6)}&navigate=yes`;
