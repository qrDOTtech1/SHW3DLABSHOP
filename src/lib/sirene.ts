/** Source SIRENE : API « Recherche d'entreprises » (recherche-entreprises.api.gouv.fr), Licence Ouverte 2.0,
 *  gratuite, sans clé, réutilisation commerciale autorisée. Limite ~7 req/s : on reste sous 5 req/s.
 *  Fonctions pures ici (testées) ; l'appel réseau `pageSirene` prend un fetch injectable. */
import { haversineKm, type Point } from "@/lib/postal";
import { cleDoublon } from "@/lib/prospection";

/** Codes NAF par métier (libellés utilisés dans la prospection). */
export const NAF_PAR_METIER: Record<string, string[]> = {
  "coiffeur / barbier": ["96.02A"],
  "garage automobile": ["45.20A", "45.20B"],
  "restaurant": ["56.10A"],
  "restauration rapide": ["56.10C"],
  "artisan batiment": ["43.22A", "43.21A", "43.32A", "43.34Z"],
  "fleuriste": ["47.76Z"],
  "boulangerie": ["10.71C"],
  "pharmacie": ["47.73Z"],
  "dentiste": ["86.23Z"],
  "agence immobilière": ["68.31Z"],
  "hôtel": ["55.10Z"],
  "photographe": ["74.20Z"],
  "notaire": ["69.10Z"],
};
export const METIERS_SIRENE = Object.keys(NAF_PAR_METIER);
export const nafDuMetier = (m: string): string[] => NAF_PAR_METIER[m.trim().toLowerCase()] ?? NAF_PAR_METIER[m] ?? [];

export const SIRENE_URL = "https://recherche-entreprises.api.gouv.fr/near_point";
export const PAGES_MAX_PAR_NAF = 10;
export const PAR_PAGE = 25;
export const DELAI_MS = 220;   // ≤ 5 requêtes/s

export type EtabSirene = {
  siret?: string; adresse?: string; latitude?: string | number | null; longitude?: string | number | null;
  etat_administratif?: string; activite_principale?: string; liste_enseignes?: string[] | null;
  code_postal?: string | null; libelle_commune?: string | null; est_siege?: boolean;
};
export type ResultatSirene = {
  siren?: string; nom_complet?: string; nom_raison_sociale?: string | null; nature_juridique?: string | null;
  complements?: { est_entrepreneur_individuel?: boolean } | null; matching_etablissements?: EtabSirene[];
};
export type ReponseSirene = { total_results?: number; total_pages?: number; results?: ResultatSirene[] };

export type ProspectSirene = {
  siret: string; entreprise: string; adresse: string; codePostal: string; ville: string;
  lat: number; lon: number; metier: string; source: string; naf: string; ei: boolean; enseigne: boolean; dateCreation?: string;
};

export function urlSirene(c: Point, rayonKm: number, naf: string, page: number): string {
  const r = Math.min(50, Math.max(0.1, rayonKm));
  return `${SIRENE_URL}?lat=${c.lat}&long=${c.lon}&radius=${r}&activite_principale=${encodeURIComponent(naf)}&per_page=${PAR_PAGE}&page=${page}`;
}

/** « FRANCK PROVOST SALONS » -> « Franck Provost Salons » (articles et liaisons en minuscules sauf en tête). */
export function casseTitre(s: string): string {
  const petits = new Set(["de", "du", "des", "la", "le", "les", "et", "a", "à", "au", "aux", "en", "sur", "d", "l", "sous", "lès", "les"]);
  // Majuscule en début de mot et après « d' » / « l' » (L'Atelier), mais pas « Joy'S » : la lettre après l'apostrophe
  // ne prend la majuscule que si ce qui précède est une seule lettre.
  const maj = (w: string) => w.replace(/^(\p{L})/u, (c) => c.toUpperCase()).replace(/^(\p{L}['’])(\p{L})/u, (_, a: string, c: string) => a + c.toUpperCase());
  return s.trim().replace(/\s+/g, " ").toLowerCase().split(" ").map((w, i) =>
    w.split("-").map((x, j) => (i > 0 || j > 0) && petits.has(x) ? x : maj(x)).join("-")).join(" ");
}

/** Partie « rue » de l'adresse SIRENE : retire « <code postal> <commune> » final. */
export function rueSeule(adresse: string, cp: string, commune: string): string {
  let a = adresse.trim().replace(/\s+/g, " ");
  if (cp) { const i = a.lastIndexOf(` ${cp} `); if (i >= 0) a = a.slice(0, i); else if (a.endsWith(` ${cp}`)) a = a.slice(0, -cp.length - 1); }
  else if (commune && a.toUpperCase().endsWith(` ${commune.toUpperCase()}`)) a = a.slice(0, -commune.length - 1);
  return casseTitre(a);
}

const jour = (d: Date) => d.toISOString().slice(0, 10);

/** Un résultat de l'API -> prospects (un par établissement actif localisé). */
export function versProspectsSirene(r: ResultatSirene, o: { metier: string; date: Date }): ProspectSirene[] {
  const ei = r.complements?.est_entrepreneur_individuel === true || String(r.nature_juridique ?? "").startsWith("1");
  const nj = String(r.nature_juridique ?? "");
  if (nj.startsWith("92") || nj.startsWith("7") || nj.startsWith("8")) return [];   // associations, organismes publics : pas des commerces
  const out: ProspectSirene[] = [];
  for (const e of r.matching_etablissements ?? []) {
    if (e.etat_administratif !== "A" || !e.siret) continue;
    const lat = Number(e.latitude), lon = Number(e.longitude);
    if (e.latitude == null || e.longitude == null || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const ens = (e.liste_enseignes ?? []).map((x) => x?.trim()).filter(Boolean) as string[];
    const nom = (ens[0] ?? r.nom_complet ?? r.nom_raison_sociale ?? "").replace(/\s*\([^)]*\)/g, "").trim();   // sigles entre parenthèses retirés
    if (!nom.trim()) continue;
    if (!ens.length && nomIllisible(nom)) continue;            // « SARL F.G. » : nom juridique sans enseigne, illisible sur un mot
    const dateCreation = String((e as { date_creation?: string }).date_creation ?? "");
    const cp = (e.code_postal ?? "").trim(), ville = (e.libelle_commune ?? "").trim();
    out.push({
      siret: e.siret, entreprise: casseTitre(nom), adresse: rueSeule(e.adresse ?? "", cp, ville), codePostal: cp, ville: casseTitre(ville),
      lat, lon, metier: o.metier, naf: e.activite_principale ?? "", ei, enseigne: ens.length > 0, dateCreation,
      source: `SIRENE (Licence Ouverte) - recherche-entreprises.api.gouv.fr - siret ${e.siret} - ${jour(o.date)}`,
    });
  }
  return out;
}

/** Nom juridique sans valeur pour un client : forme sociale suivie de quelques initiales (« SARL F.G. », « SAS ABC »). */
export function nomIllisible(nom: string): boolean {
  const m = /^(sarl|sas|sasu|eurl|sa|snc|sci|selarl)\b[\s.]*(.*)$/i.exec(nom.trim());
  return Boolean(m && m[2].replace(/[^a-z0-9]/gi, "").length <= 4);
}

/** Adresse très probablement personnelle : entrepreneur individuel sans enseigne (tous métiers),
 *  et tout entrepreneur individuel du bâtiment (NAF 43.xx), enseigne ou non (l'artisan travaille souvent depuis chez lui). */
export function adressePersonnelle(p: Pick<ProspectSirene, "ei" | "enseigne" | "naf">): boolean {
  if (!p.ei) return false;
  return !p.enseigne || p.naf.startsWith("43.");
}

/** Clés de doublon : siret + clés habituelles (entreprise + ville). */
export function clesSirene(p: { siret?: string | null; entreprise?: string; ville?: string; telephone?: string; email?: string }): string[] {
  return [...(p.siret ? ["s:" + p.siret] : []), ...cleDoublon(p)];
}

/** Trie par distance au départ (le plus proche d'abord) et annote la distance. */
export function trierParDistance<T extends Point>(pts: T[], depart: Point): (T & { distanceKm: number })[] {
  return pts.map((p) => ({ ...p, distanceKm: haversineKm(depart, p) })).sort((a, b) => a.distanceKm - b.distanceKm);
}

/** Filtre complet : siret unique, hors base (clés existantes), hors adresses personnelles (sauf option), trié par distance. */
export function selectionner(ps: ProspectSirene[], o: { depart: Point; clesExistantes: Set<string>; inclureEI: boolean }) {
  let deja = 0, exclusEI = 0;
  const vus = new Set<string>(), gardes: ProspectSirene[] = [];
  // Exploitants successifs d'une même boutique : à adresse et métier égaux, on garde celui avec enseigne, puis le plus récent.
  const ordre = [...ps].sort((a, b) => Number(b.enseigne) - Number(a.enseigne) || (b.dateCreation ?? "").localeCompare(a.dateCreation ?? ""));
  for (const p of ordre) {
    const cles = [...clesSirene(p), `a:${p.metier}|${p.adresse.toLowerCase().replace(/\s+/g, " ").trim()}|${p.codePostal}`];
    if (cles.some((k) => vus.has(k))) continue;
    cles.forEach((k) => vus.add(k));
    if (cles.some((k) => o.clesExistantes.has(k))) { deja++; continue; }
    if (!o.inclureEI && adressePersonnelle(p)) { exclusEI++; continue; }
    gardes.push(p);
  }
  return { gardes: trierParDistance(gardes, o.depart), deja, exclusEI };
}

/** Une page de l'API (jamais d'exception : null si échec). */
export async function pageSirene(c: Point, rayonKm: number, naf: string, page: number, f: typeof fetch = fetch, essai = 0): Promise<ReponseSirene | null> {
  try {
    const r = await f(urlSirene(c, rayonKm, naf, page), { signal: AbortSignal.timeout(15000), headers: { Accept: "application/json" } });
    if (r.status === 429 && essai < 3) { await new Promise((ok) => setTimeout(ok, 1500)); return pageSirene(c, rayonKm, naf, page, f, essai + 1); }
    return r.ok ? ((await r.json()) as ReponseSirene) : null;
  } catch { return null; }
}
