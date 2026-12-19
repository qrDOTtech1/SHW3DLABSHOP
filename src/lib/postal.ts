/** Courrier postal : fonctions pures (tournée, distances, liens Google Maps, GPX, CSV, texte du mot). */

export type Point = { lat: number; lon: number };
export type Mode = "pied" | "velo" | "voiture";

export const MODES: Record<Mode, { nom: string; kmh: number; osrm: string; google: string }> = {
  pied: { nom: "À pied", kmh: 4.5, osrm: "foot", google: "walking" },
  velo: { nom: "À vélo", kmh: 14, osrm: "bike", google: "bicycling" },
  voiture: { nom: "En voiture", kmh: 25, osrm: "driving", google: "driving" },
};
/** Les rues ne sont pas des lignes droites : distance à vol d'oiseau x 1,3 (estimation). */
export const DETOUR = 1.3;

export const STATUTS_LOT = {
  preparation: "En préparation",
  imprime: "Imprimé",
  distribue: "Distribué",
  relance: "Relancé",
  clos: "Clos",
} as const;
export type StatutLot = keyof typeof STATUTS_LOT;

export const RESPONSABLES = {
  Steven: { email: "steven@shw3d.pro", atelier: "Val-de-Marne", atelierDans: "du Val-de-Marne", depart: "40 rue du Bois des Joncs Marins, 94170 Le Perreux-sur-Marne" },
  Hugo: { email: "hugo@shw3d.pro", atelier: "Vannes", atelierDans: "de Vannes", depart: "" },
} as const;
export type Responsable = keyof typeof RESPONSABLES;
export const estResponsable = (r: string): r is Responsable => r in RESPONSABLES;

/** Distance à vol d'oiseau en km. */
export function haversineKm(a: Point, b: Point): number {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Longueur d'un trajet ouvert : départ puis les arrêts dans l'ordre donné. */
export function longueurTrajet(depart: Point, pts: Point[], ordre: number[]): number {
  let d = 0, prec = depart;
  for (const i of ordre) { d += haversineKm(prec, pts[i]); prec = pts[i]; }
  return d;
}

/** Ordre de visite : plus proche voisin depuis le départ, puis amélioration 2-opt (trajet ouvert, sans retour). */
export function ordreTournee(depart: Point, pts: Point[]): number[] {
  const n = pts.length;
  if (n === 0) return [];
  const reste = new Set(pts.map((_, i) => i));
  const ordre: number[] = [];
  let prec = depart;
  while (reste.size) {
    let best = -1, bd = Infinity;
    for (const i of reste) { const d = haversineKm(prec, pts[i]); if (d < bd) { bd = d; best = i; } }
    ordre.push(best); reste.delete(best); prec = pts[best];
  }
  // 2-opt : noeud 0 = départ (fixe), on inverse des segments tant que ça raccourcit
  const P = (k: number) => (k === 0 ? depart : pts[ordre[k - 1]]);
  let mieux = true, tours = 0;
  while (mieux && tours++ < 200) {
    mieux = false;
    for (let i = 1; i < n; i++) {
      for (let j = i + 1; j <= n; j++) {
        const a = P(i - 1), b = P(i), c = P(j), d = j < n ? P(j + 1) : null;
        const avant = haversineKm(a, b) + (d ? haversineKm(c, d) : 0);
        const apres = haversineKm(a, c) + (d ? haversineKm(b, d) : 0);
        if (apres < avant - 1e-9) {
          const seg = ordre.slice(i - 1, j).reverse();
          ordre.splice(i - 1, seg.length, ...seg);
          mieux = true;
        }
      }
    }
  }
  return ordre;
}

/** Étapes avec distance cumulée (km, détour inclus) et durée estimée (minutes). */
export function etapes(depart: Point, pts: Point[], mode: Mode): { km: number; cumulKm: number; cumulMin: number }[] {
  let prec = depart, cumul = 0;
  return pts.map((p) => {
    const km = haversineKm(prec, p) * DETOUR;
    cumul += km; prec = p;
    return { km, cumulKm: cumul, cumulMin: (cumul / MODES[mode].kmh) * 60 };
  });
}

export function decouper<T>(xs: T[], taille: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < xs.length; i += taille) out.push(xs.slice(i, i + taille));
  return out;
}

const coord = (p: Point) => `${p.lat.toFixed(6)},${p.lon.toFixed(6)}`;

/** Liens Google Maps par tranches de 10 arrêts (1 destination + 9 étapes) ; chaque tranche part du dernier arrêt de la précédente. */
export function liensGoogleMaps(depart: Point, stops: Point[], mode: Mode, parLien = 10): string[] {
  let origine = depart;
  return decouper(stops, parLien).map((tr) => {
    const dest = tr[tr.length - 1];
    const q = new URLSearchParams({ api: "1", origin: coord(origine), destination: coord(dest), travelmode: MODES[mode].google });
    if (tr.length > 1) q.set("waypoints", tr.slice(0, -1).map(coord).join("|"));
    origine = dest;
    return "https://www.google.com/maps/dir/?" + q.toString();
  });
}

const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** GPX 1.1 : un point de passage par arrêt + une route dans l'ordre de la tournée. */
export function gpx(nom: string, depart: Point | null, stops: (Point & { nom: string; desc?: string })[]): string {
  const wpt = stops.map((s, i) => `  <wpt lat="${s.lat}" lon="${s.lon}"><name>${i + 1}. ${xml(s.nom)}</name>${s.desc ? `<desc>${xml(s.desc)}</desc>` : ""}</wpt>`);
  const rte = [...(depart ? [{ ...depart, nom: "Départ" }] : []), ...stops]
    .map((s) => `    <rtept lat="${s.lat}" lon="${s.lon}"><name>${xml(s.nom)}</name></rtept>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="SHW3D" xmlns="http://www.topografix.com/GPX/1/1">\n  <metadata><name>${xml(nom)}</name></metadata>\n${wpt.join("\n")}\n  <rte><name>${xml(nom)}</name>\n${rte.join("\n")}\n  </rte>\n</gpx>\n`;
}

function cel(v: unknown): string {
  const s = v == null ? "" : String(v);
  return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
/** CSV `;` avec BOM UTF-8 (Excel). */
export function csvPostal(entetes: readonly string[], lignes: unknown[][]): string {
  return "﻿" + [entetes, ...lignes].map((l) => l.map(cel).join(";")).join("\r\n");
}

export const COLONNES_RAPPORT = ["lot", "date", "responsable", "prospects", "cartes_revendiquees", "commandes", "ca_attribue", "statut"] as const;

/** Requête BAN : adresse + code postal + ville. */
export const requeteBan = (adresse: string, cp: string, ville: string) => [adresse, cp, ville].map((x) => x.trim()).filter(Boolean).join(" ");

/** Lit la réponse de api-adresse.data.gouv.fr : point accepté si score >= 0,5. */
export function lireBan(json: unknown): Point | null {
  const f = (json as { features?: { geometry?: { coordinates?: number[] }; properties?: { score?: number } }[] })?.features?.[0];
  const c = f?.geometry?.coordinates;
  if (!c || c.length < 2 || typeof c[0] !== "number" || typeof c[1] !== "number") return null;
  if ((f?.properties?.score ?? 0) < 0.5) return null;
  return { lon: c[0], lat: c[1] };
}

/** Géocode via la Base Adresse Nationale (fetch injectable pour les tests). Jamais d'exception : null si échec. */
export async function geocoder(q: string, f: typeof fetch = fetch): Promise<Point | null> {
  if (!q.trim()) return null;
  // 1. Base Adresse Nationale (la plus précise en France)
  try {
    const r = await f(`https://api-adresse.data.gouv.fr/search/?q=${encodeURIComponent(q)}&limit=1`, { signal: AbortSignal.timeout(8000) });
    if (r.ok) { const p = lireBan(await r.json()); if (p) return p; }
  } catch { /* secours ci-dessous */ }
  // 2. Photon (OpenStreetMap, Komoot) limité à la France
  try {
    const r = await f(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=1&lang=fr&bbox=-5.5,41.2,9.8,51.2`, { signal: AbortSignal.timeout(8000) });
    if (r.ok) { const p = lirePhoton(await r.json()); if (p) return p; }
  } catch { /* secours ci-dessous */ }
  // 3. Nominatim (OpenStreetMap), France seulement
  try {
    const r = await f(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=fr&q=${encodeURIComponent(q)}`,
      { signal: AbortSignal.timeout(8000), headers: { "User-Agent": "SHW3D-postal/1.0 (+https://shw3d.pro)" } });
    if (r.ok) return lireNominatim(await r.json());
  } catch { /* introuvable */ }
  return null;
}

export function lirePhoton(json: unknown): Point | null {
  const c = (json as { features?: { geometry?: { coordinates?: number[] } }[] })?.features?.[0]?.geometry?.coordinates;
  return c && typeof c[0] === "number" && typeof c[1] === "number" ? { lon: c[0], lat: c[1] } : null;
}

export function lireNominatim(json: unknown): Point | null {
  const x = (json as { lat?: string; lon?: string }[])?.[0];
  const lat = Number(x?.lat), lon = Number(x?.lon);
  return x && Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : null;
}

/** Ton du mot selon le métier : Clarkson (commerces de « scène »), May (métiers techniques et réglementés),
 *  Clarkson × May (commerces de proximité et de beauté). Toujours une touche pince-sans-rire. */
export type TonMot = "clarkson" | "may" | "mix";
export function tonMot(metier: string): TonMot {
  const m = metier.toLowerCase();
  if (/garage|m[ée]cani|auto|pneu|artisan|b[âa]timent|plomb|[ée]lectric|menuis|peint|dentist|pharma|notaire|avocat|m[ée]dec|kin[ée]|sant[ée]|architect/.test(m)) return "may";
  if (/resto|restaur|traiteur|caf[ée]|bar\b|h[ôo]tel|photo|coach|sport|consult|cr[ée]at/.test(m)) return "clarkson";
  return "mix";
}

/** Métier au pluriel (libellés). */
export function metierPluriel(metier: string): string {
  const m = metier.toLowerCase();
  const table: [RegExp, string][] = [[/coiff|barb/, "salons"], [/garage|m[ée]cani|auto/, "garages"], [/resto|restaur/, "restaurants"],
    [/traiteur/, "traiteurs"], [/h[ôo]tel/, "hôtels"], [/pharma/, "pharmacies"], [/dentist/, "cabinets dentaires"], [/notaire/, "études notariales"],
    [/artisan|b[âa]timent|plomb|[ée]lectric|menuis|peint/, "artisans"], [/fleur/, "fleuristes"], [/photo/, "photographes"]];
  for (const [re, p] of table) if (re.test(m)) return p;
  return "professionnels";
}

/** Texte du mot A6 (paragraphes ; "" = espace). */
export function texteMot(o: { responsable: Responsable; metier: string; ville: string; code: string | null; jeton: string }) {
  const r = RESPONSABLES[o.responsable];
  const ton = tonMot(o.metier);
  const ville = o.ville || "votre ville";
  const avant = {
    clarkson: [
      "Bonjour,", "",
      "La carte de visite en papier a été inventée au XVIIe siècle. Depuis, on a marché sur la Lune. Nous avons estimé qu'il était temps de passer à autre chose.", "",
      `Dans cette enveloppe, il y a donc une carte imprimée en 3D, en relief, dans notre atelier ${r.atelierDans}. Nous avons pris la liberté de la faire à votre nom. Certains appellent ça de l'audace. D'autres, de l'impolitesse. Nous laissons les juristes trancher.`, "",
      "Approchez un téléphone, touchez la notification : votre fiche s'ouvre. Elle est à vous. Pour y mettre votre numéro, vos horaires et vos avis Google, scannez-la et saisissez ce code :",
    ],
    may: [
      "Bonjour,", "",
      `Cet objet mérite deux minutes d'explication. C'est une carte de visite imprimée en 3D dans notre atelier ${r.atelierDans}, avec une puce dans son épaisseur. Un téléphone qui s'approche l'alimente une fraction de seconde et affiche une notification ; on la touche, et voilà votre fiche. Pas de pile, rien à installer, et aucune notice de quarante pages. Nous avons vérifié.`, "",
      "Nous avons pris la liberté de la personnaliser à votre nom, pour que vous jugiez sur pièce. Elle vous appartient : scannez-la et saisissez ce code pour y mettre votre numéro, vos horaires et vos avis :",
    ],
    mix: [
      "Bonjour,", "",
      "Vous venez d'ouvrir une enveloppe qui contient votre propre carte de visite. Vous ne l'avez pas commandée. Nous en sommes parfaitement conscients.", "",
      `Elle est imprimée en relief dans notre atelier ${r.atelierDans}, avec une puce dedans : approchez un téléphone, touchez la notification, votre fiche s'ouvre. Pour y mettre votre numéro, vos horaires et vos avis Google, scannez-la et saisissez ce code :`,
    ],
  }[ton];
  const choix = {
    clarkson: "Et si le design ne vous plaît pas, tant mieux : nous fabriquerons avec plaisir celui que vous aurez choisi, ou un présentoir d'avis Google pour votre comptoir.",
    may: "Si vous préférez choisir vous-même couleurs, texte et logo, ou essayer un autre de nos objets (porte-clé, présentoir d'avis Google), ce sera un plaisir de le fabriquer.",
    mix: "Elle ne vous ressemble pas tout à fait ? C'est normal : nous avons deviné, et nous devinons mal. Nous serons ravis de fabriquer celle que vous aurez choisie, ou un présentoir d'avis Google.",
  }[ton];
  return {
    ton,
    avant,
    code: o.code ? `Votre code : ${o.code}` : null,
    aide: "(gratuit, sans engagement, valable un an)",
    apres: [
      choix, "",
      `Vous faites partie des professionnels de ${ville} que nous avons choisis pour recevoir cette carte. Vous pouvez aussi profiter de l'offre réservée à nos premiers clients : le Pack Artisan à 49\u00a0€ au lieu de 69\u00a0€, modifications offertes, sans abonnement. shw3d.pro/offre`, "",
      o.responsable,
      `SHW3D, ${r.atelier} · ${r.email}`,
    ],
    rgpd: `Prospection B2B. Vos coordonnées professionnelles proviennent d'annuaires publics (OpenStreetMap). Pour ne plus être sollicité, écrivez à ${r.email} ou suivez shw3d.pro/desinscription/${o.jeton}.`,
  };
}
