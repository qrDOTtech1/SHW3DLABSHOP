/** Collecte automatique de prospects dans OpenStreetMap (Overpass) : fonctions pures (requête, conversion, emails, échéances).
 *  Méthode reprise des scripts du commercial (SHW3D-COMMERCIAL/outils/collecte_osm.py et enrichir_emails.py). */

export const OVERPASS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
];
export const USER_AGENT = "SHW3D-collecte/1.0 (+https://shw3d.pro)";
export const RAYON_MAX_KM = 30;
export const MAX_SITES_PAR_RUN = 30;

export const FREQUENCES = { quotidienne: { nom: "Quotidienne", ms: 24 * 3600_000 }, hebdomadaire: { nom: "Hebdomadaire", ms: 7 * 24 * 3600_000 }, mensuelle: { nom: "Mensuelle", ms: 30 * 24 * 3600_000 } } as const;
export type Frequence = keyof typeof FREQUENCES;
export const estFrequence = (f: string): f is Frequence => f in FREQUENCES;

export const PRESETS: { nom: string; tags: string[] }[] = [
  { nom: "Coiffeur/barbier", tags: ["shop=hairdresser", "shop=barber"] },
  { nom: "Garage", tags: ["shop=car_repair"] },
  { nom: "Plombier", tags: ["craft=plumber"] },
  { nom: "Électricien", tags: ["craft=electrician"] },
  { nom: "Restaurant", tags: ["amenity=restaurant"] },
  { nom: "Boulangerie", tags: ["shop=bakery"] },
  { nom: "Fleuriste", tags: ["shop=florist"] },
  { nom: "Kiné", tags: ["healthcare=physiotherapist"] },
  { nom: "Avocat", tags: ["office=lawyer"] },
  { nom: "Agence immobilière", tags: ["office=estate_agent"] },
  { nom: "Photographe", tags: ["craft=photographer"] },
  { nom: "Architecte", tags: ["office=architect"] },
];

/** Lignes non vides d'un champ texte (une valeur par ligne). */
export const lignes = (t: string) => t.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);

/** Filtres OSM valides `cle=valeur` (lettres, chiffres, _ : -), les autres sont ignorés. */
export function lireTags(t: string): { cle: string; valeur: string }[] {
  return lignes(t).map((l) => /^([a-z0-9_:]+)\s*=\s*([A-Za-z0-9_:;-]+)$/.exec(l)).filter((m): m is RegExpExecArray => !!m)
    .map((m) => ({ cle: m[1], valeur: m[2] }));
}

const echapQl = (s: string) => s.replace(/\\/g, "\\\\").replace(/"/g, '\\"');

function selecteurs(tags: { cle: string; valeur: string }[], portee: string) {
  return tags.map((t) => `  nwr["${t.cle}"="${t.valeur}"]${portee};`).join("\n");
}

/** Requête Overpass pour une commune française (limite administrative niveau 8, code INSEE, dans la France). */
export function requeteVille(tags: string, ville: string): string {
  return `[out:json][timeout:60];
area["ISO3166-1"="FR"]["admin_level"="2"]->.fr;
area["boundary"="administrative"]["admin_level"="8"]["name"="${echapQl(ville)}"]["ref:INSEE"](area.fr)->.a;
(
${selecteurs(lireTags(tags), "(area.a)")}
);
out center tags;`;
}

/** Requête Overpass autour d'un point (rayon en km, plafonné). */
export function requeteRayon(tags: string, lat: number, lon: number, rayonKm: number): string {
  const m = Math.round(Math.min(Math.max(rayonKm, 1), RAYON_MAX_KM) * 1000);
  return `[out:json][timeout:60];
(
${selecteurs(lireTags(tags), `(around:${m},${lat},${lon})`)}
);
out center tags;`;
}

export type ElementOsm = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };

export type ProspectOsm = {
  osmId: string; entreprise: string; adresse: string; codePostal: string; ville: string; telephone: string; email: string;
  site: string; horaires: string; lat: number | null; lon: number | null; source: string; metier: string;
};

const jour = (d: Date) => d.toISOString().slice(0, 10);

/** Élément Overpass -> prospect (null si sans nom). Seulement des données d'entreprise, jamais de nom de personne. */
export function versProspect(e: ElementOsm, o: { metier: string; ville: string; date: Date }): ProspectOsm | null {
  const t = e.tags ?? {};
  const entreprise = (t.name ?? "").trim();
  if (!entreprise) return null;
  const v = (...k: string[]) => (k.map((x) => t[x]).find((x) => x && x.trim()) ?? "").trim();
  return {
    osmId: `${e.type}/${e.id}`, entreprise: entreprise.slice(0, 300),
    adresse: [t["addr:housenumber"], t["addr:street"]].filter(Boolean).join(" ").trim().slice(0, 300),
    codePostal: v("addr:postcode").slice(0, 10), ville: (v("addr:city") || o.ville).slice(0, 300),
    telephone: v("phone", "contact:phone").slice(0, 30), email: v("email", "contact:email").toLowerCase().slice(0, 300),
    site: v("website", "contact:website").slice(0, 300), horaires: v("opening_hours").slice(0, 500),
    lat: e.lat ?? e.center?.lat ?? null, lon: e.lon ?? e.center?.lon ?? null,
    source: `OpenStreetMap ${e.type}/${e.id} (ODbL) - collecte ${jour(o.date)}`, metier: o.metier,
  };
}

/** Code postal français (5 chiffres, 01 à 98). Sert à écarter une commune homonyme hors de France. */
export const codePostalFrancais = (cp: string) => /^(0[1-9]|[1-8]\d|9[0-8])\d{3}$/.test(cp.trim());

/** Une règle est due si active et jamais lancée ou lancée il y a plus que sa fréquence. */
export function regleDue(r: { active: boolean; frequence: string; dernierRun: Date | null }, maintenant: Date): boolean {
  if (!r.active) return false;
  if (!r.dernierRun) return true;
  const ms = estFrequence(r.frequence) ? FREQUENCES[r.frequence].ms : FREQUENCES.hebdomadaire.ms;
  return maintenant.getTime() - r.dernierRun.getTime() >= ms;
}

export function prochainRun(r: { active: boolean; frequence: string; dernierRun: Date | null }): Date | null {
  if (!r.active) return null;
  if (!r.dernierRun) return new Date();
  return new Date(r.dernierRun.getTime() + (estFrequence(r.frequence) ? FREQUENCES[r.frequence].ms : FREQUENCES.hebdomadaire.ms));
}

/** Champs qu'OSM peut mettre à jour sur un prospect existant : seulement si OSM a une valeur non vide et différente. */
export function changements(existant: { telephone: string; email: string; site: string; horaires: string; adresse: string }, osm: ProspectOsm) {
  const d: Partial<Record<"telephone" | "email" | "site" | "horaires" | "adresse", string>> = {};
  for (const k of ["telephone", "email", "site", "horaires", "adresse"] as const) if (osm[k] && osm[k] !== existant[k]) d[k] = osm[k];
  return d;
}

// ── Emails sur les sites (règles de enrichir_emails.py)
const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const IGNORER = ["example.", "domain.com", "sentry", "wixpress", ".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp", "@2x", "wordpress", "googlemail.com", "godaddy"];
const PREFERES = ["contact@", "info@", "hello@", "bonjour@"];

export function domaine(site: string): string {
  try { return new URL(/^https?:\/\//i.test(site) ? site : "http://" + site).hostname.toLowerCase().replace(/^www\./, ""); } catch { return ""; }
}

/** Emails plausibles d'une page (liens mailto: décodés), sans les faux positifs d'images, d'exemples et de services tiers. */
export function extraireEmails(html: string): string[] {
  const texte = html.replace(/mailto:([^"'?>\s]+)/gi, (_, m: string) => { try { return " " + decodeURIComponent(m) + " "; } catch { return " " + m + " "; } })
    .replace(/&#64;|&#x40;|\[at\]|\(at\)/gi, "@");
  const vus = new Set<string>();
  for (const m of texte.match(EMAIL_RE) ?? []) {
    const e = m.toLowerCase().replace(/^[._%+-]+/, "");
    if (IGNORER.some((x) => e.includes(x))) continue;
    if (e.length > 40 || (e.match(/\d/g) ?? []).length > 4) continue;
    vus.add(e);
  }
  return [...vus];
}

/** Choix : d'abord une adresse du domaine du site, sinon la première plausible ; contact@/info@… en tête, puis la plus courte. */
export function choisirEmail(emails: string[], site: string): string | null {
  if (!emails.length) return null;
  const d = domaine(site);
  const tri = [...emails].sort((a, b) => Number(!PREFERES.some((p) => a.startsWith(p))) - Number(!PREFERES.some((p) => b.startsWith(p))) || a.length - b.length);
  const memeDomaine = tri.filter((e) => d && (e.split("@")[1] === d || e.split("@")[1].endsWith("." + d)));
  return memeDomaine[0] ?? tri[0];
}

/** robots.txt : vrai si `Disallow: /` s'applique à tous les agents (User-agent: *). */
export function robotsInterdit(robots: string): boolean {
  let pourTous = false, dansGroupe = false;
  for (const brut of robots.split(/\r?\n/)) {
    const l = brut.replace(/#.*/, "").trim();
    const m = /^([a-z-]+)\s*:\s*(.*)$/i.exec(l);
    if (!m) continue;
    const [cle, val] = [m[1].toLowerCase(), m[2].trim()];
    if (cle === "user-agent") { if (!dansGroupe) pourTous = false; dansGroupe = true; if (val === "*") pourTous = true; continue; }
    dansGroupe = false;
    if (cle === "disallow" && pourTous && val === "/") return true;
  }
  return false;
}

/** Règles recommandées par le commercial (vague 1 active, vague 2 en pause) : créées d'un clic, sans doublon de nom. */
const IDF_COIF = "Créteil\nMaisons-Alfort\nSaint-Maur-des-Fossés\nVincennes\nNogent-sur-Marne\nFontenay-sous-Bois\nAlfortville\nIvry-sur-Seine\nVillejuif\nChoisy-le-Roi";
export const REGLES_RECOMMANDEES: { nom: string; metier: string; tags: string; villes: string; frequence: Frequence; active: boolean }[] = [
  { nom: "Coiffeurs IDF", metier: "coiffeur / barbier", tags: "shop=hairdresser\nshop=barber", villes: IDF_COIF, frequence: "hebdomadaire", active: true },
  { nom: "Garages IDF", metier: "garage automobile", tags: "shop=car_repair\nshop=tyres\nshop=car", villes: "Créteil\nVitry-sur-Seine\nChampigny-sur-Marne\nMaisons-Alfort\nSaint-Maur-des-Fossés", frequence: "hebdomadaire", active: true },
  { nom: "Artisans IDF", metier: "artisan batiment", tags: "craft=plumber\ncraft=electrician\ncraft=carpenter\ncraft=painter", villes: "Créteil\nVitry-sur-Seine\nChampigny-sur-Marne\nMaisons-Alfort\nSaint-Maur-des-Fossés\nNogent-sur-Marne\nVincennes", frequence: "hebdomadaire", active: true },
  { nom: "Restaurants IDF", metier: "restaurant", tags: "amenity=restaurant", villes: "Créteil\nMaisons-Alfort\nSaint-Maur-des-Fossés\nNogent-sur-Marne\nVincennes", frequence: "hebdomadaire", active: true },
  { nom: "Coiffeurs Vannes", metier: "coiffeur / barbier", tags: "shop=hairdresser\nshop=barber", villes: "Vannes\nSéné\nSaint-Avé\nArradon\nTheix-Noyalo\nPloeren\nElven\nAuray", frequence: "hebdomadaire", active: true },
  { nom: "Garages Vannes", metier: "garage automobile", tags: "shop=car_repair\nshop=tyres\nshop=car", villes: "Vannes\nSéné\nSaint-Avé\nTheix-Noyalo\nPloeren\nElven", frequence: "hebdomadaire", active: true },
  { nom: "Artisans Vannes", metier: "artisan batiment", tags: "craft=plumber\ncraft=electrician\ncraft=carpenter\ncraft=painter", villes: "Vannes\nSéné\nSaint-Avé\nArradon\nPloeren\nElven\nAuray\nLorient\nPontivy", frequence: "hebdomadaire", active: true },
  { nom: "Restaurants Vannes", metier: "restaurant", tags: "amenity=restaurant", villes: "Vannes\nSéné\nArradon\nAuray", frequence: "hebdomadaire", active: true },
  { nom: "Dentistes IDF", metier: "dentiste", tags: "amenity=dentist", villes: "Créteil\nMaisons-Alfort\nSaint-Maur-des-Fossés\nVincennes\nFontenay-sous-Bois\nVitry-sur-Seine\nChampigny-sur-Marne\nMontreuil", frequence: "mensuelle", active: false },
  { nom: "Pharmacies IDF", metier: "pharmacie", tags: "amenity=pharmacy", villes: "Créteil\nMaisons-Alfort\nSaint-Maur-des-Fossés\nVincennes\nFontenay-sous-Bois", frequence: "mensuelle", active: false },
  { nom: "Hôtels Vannes", metier: "hôtel", tags: "tourism=hotel", villes: "Vannes\nSéné\nArradon\nAuray\nLarmor-Plage\nBaden", frequence: "mensuelle", active: false },
  { nom: "Notaires IDF", metier: "notaire", tags: "office=notary", villes: "Créteil\nMaisons-Alfort\nSaint-Maur-des-Fossés\nVincennes\nVitry-sur-Seine", frequence: "mensuelle", active: false },
  { nom: "Notaires Vannes", metier: "notaire", tags: "office=notary", villes: "Vannes\nSéné\nAuray", frequence: "mensuelle", active: false },
];
