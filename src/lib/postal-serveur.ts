import "server-only";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { genererCodeReclamation } from "@/lib/cartes-nfc";
import { etapes, geocoder, haversineKm, MODES, ordreTournee, requeteBan, RESPONSABLES, estResponsable, type Mode, type Point } from "@/lib/postal";

export type Filtres = {
  responsable: string; depart: string; villes: string[]; rayonKm: number | null;
  metiers: string[]; statut: string; nombre: number; mode: Mode;
  /** tournée de repassage : commerces imposés (absents d'un lot), les autres filtres sont ignorés */
  ids?: string[];
};

export function filtresParDefaut(): Filtres {
  return { responsable: "Steven", depart: RESPONSABLES.Steven.depart, villes: [], rayonKm: null, metiers: [], statut: "a_contacter", nombre: 25, mode: "pied" };
}

/** Nettoie des filtres venant du client ou de LotCourrier.filtres. */
export function lireFiltres(x: unknown): Filtres {
  const o = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
  const d = filtresParDefaut();
  const liste = (v: unknown) => (Array.isArray(v) ? v.map(String).filter(Boolean).slice(0, 200) : []);
  const rayon = Number(o.rayonKm);
  const statut = String(o.statut ?? d.statut);
  return {
    responsable: estResponsable(String(o.responsable)) ? String(o.responsable) : d.responsable,
    depart: typeof o.depart === "string" ? o.depart.slice(0, 300) : d.depart,
    villes: liste(o.villes), metiers: liste(o.metiers),
    rayonKm: Number.isFinite(rayon) && rayon > 0 ? Math.min(rayon, 500) : null,
    statut: ["stop", "contacte"].includes(statut) ? d.statut : statut,
    nombre: Math.max(1, Math.min(500, Math.round(Number(o.nombre) || d.nombre))),
    mode: (String(o.mode) in MODES ? String(o.mode) : d.mode) as Mode,
    ...(liste(o.ids).length ? { ids: liste(o.ids) } : {}),
  };
}

/** Prospects pouvant entrer dans une tournée (adresse complète, pas archivé, pas « stop » ni « contacté », pas déjà dans un lot ouvert). */
export async function eligibles(businessId: string, statut: string) {
  return db.prospect.findMany({
    where: {
      businessId, statut: { equals: statut, notIn: ["stop", "contacte"] }, archive: false,
      adresse: { not: "" }, codePostal: { not: "" }, ville: { not: "" },
      OR: [{ lotCourrierId: null }, { lotCourrier: { statut: "clos" } }],
    },
    select: { id: true, entreprise: true, nom: true, adresse: true, codePostal: true, ville: true, metier: true, lat: true, lon: true, geoEchec: true },
    orderBy: { entreprise: "asc" },
  });
}

/** Tournée de repassage : les commerces donnés (même s'ils sont encore dans un lot ouvert), sauf « ne plus contacter » et archivés. */
async function repassage(businessId: string, ids: string[]) {
  return db.prospect.findMany({
    where: { businessId, id: { in: ids }, statut: { not: "stop" }, archive: false },
    select: { id: true, entreprise: true, nom: true, adresse: true, codePostal: true, ville: true, metier: true, lat: true, lon: true, geoEchec: true },
    orderBy: { entreprise: "asc" },
  });
}

export async function coutUnitaire(businessId: string) {
  const r = await db.postalReglages.findUnique({ where: { businessId } });
  return r ? r.carteCents + r.papierCents + r.enveloppeCents + r.timbreCents : 0;
}

export type Apercu = {
  disponibles: number; depart: Point | null; departEchec: boolean;
  arrets: { id: string; entreprise: string; adresse: string; lat: number | null; lon: number | null; cumulKm: number | null; cumulMin: number | null }[];
  totalKm: number; minutes: number; coutUnitaireCents: number; coutKitCents: number; sansCoordonnees: number;
};

/** Sélection + tournée optimisée pour l'assistant (et pour la création du lot). */
export async function calculerApercu(businessId: string, f: Filtres): Promise<Apercu> {
  const [tous, depart, unit] = await Promise.all([f.ids?.length ? repassage(businessId, f.ids) : eligibles(businessId, f.statut), geocoder(f.depart), coutUnitaire(businessId)]);
  let liste = f.ids?.length ? tous : tous.filter((p) => (!f.villes.length || f.villes.includes(p.ville)) && (!f.metiers.length || f.metiers.includes(p.metier)));
  if (f.rayonKm && depart && !f.ids?.length) liste = liste.filter((p) => p.lat != null && p.lon != null && haversineKm(depart, { lat: p.lat, lon: p.lon }) <= f.rayonKm!);
  const disponibles = liste.length;
  // au-delà de N : on garde les plus proches du départ (si connu), sinon l'ordre alphabétique
  if (depart) liste = [...liste].sort((a, b) => (a.lat == null ? Infinity : haversineKm(depart, { lat: a.lat, lon: a.lon! }))
    - (b.lat == null ? Infinity : haversineKm(depart, { lat: b.lat, lon: b.lon! })));
  liste = liste.slice(0, f.nombre);
  const loc = liste.filter((p) => p.lat != null && p.lon != null);
  const sans = liste.filter((p) => p.lat == null || p.lon == null);
  const pts = loc.map((p) => ({ lat: p.lat!, lon: p.lon! }));
  const origine = depart ?? pts[0];
  const ordre = origine ? ordreTournee(origine, pts) : [];
  const ordonnes = ordre.map((i) => loc[i]);
  const et = origine ? etapes(origine, ordre.map((i) => pts[i]), f.mode) : [];
  const fin = et[et.length - 1];
  const arrets = [
    ...ordonnes.map((p, i) => ({ id: p.id, entreprise: p.entreprise || p.nom, adresse: `${p.adresse}, ${p.codePostal} ${p.ville}`, lat: p.lat, lon: p.lon, cumulKm: et[i].cumulKm, cumulMin: et[i].cumulMin })),
    ...sans.map((p) => ({ id: p.id, entreprise: p.entreprise || p.nom, adresse: `${p.adresse}, ${p.codePostal} ${p.ville}`, lat: null, lon: null, cumulKm: null, cumulMin: null })),
  ];
  return { disponibles, depart, departEchec: !!f.depart.trim() && !depart, arrets, totalKm: fin?.cumulKm ?? 0, minutes: fin?.cumulMin ?? 0,
    coutUnitaireCents: unit, coutKitCents: unit * arrets.length, sansCoordonnees: sans.length };
}

/** Géocode (BAN) les prospects sans coordonnées, un par un (~100 ms d'écart). Ne lève jamais d'erreur. */
export async function geocoderProspects(ids: string[]) {
  const ps = await db.prospect.findMany({ where: { id: { in: ids }, OR: [{ lat: null }, { lon: null }] } });
  let ok = 0; const echecs: string[] = [];
  for (const p of ps) {
    const pt = await geocoder(requeteBan(p.adresse, p.codePostal, p.ville));
    await db.prospect.update({ where: { id: p.id }, data: pt ? { lat: pt.lat, lon: pt.lon, geoEchec: false } : { geoEchec: true } });
    if (pt) ok++; else echecs.push(p.entreprise || p.nom);
    await new Promise((r) => setTimeout(r, 100));
  }
  return { ok, echecs };
}

export type StatsLot = {
  prospects: number; distribues: number; cartesReclamees: number; desinscrits: number;
  commandes: number; caCents: number; parrainageCents: number; roiCents: number | null;
};

/** Indicateurs d'un lot : cartes réclamées, désinscriptions, commandes attribuées (email du prospect ou carte du lot réclamée). */
export async function statsLot(lot: { id: string; businessId: string; creeLe: Date; coutCents: number | null }): Promise<StatsLot> {
  const ps = await db.prospect.findMany({ where: { lotCourrierId: lot.id }, select: { email: true, statut: true, distribueLe: true, carteCode: true, updatedAt: true } });
  const codes = ps.map((p) => p.carteCode).filter(Boolean) as string[];
  const cartes = await db.shortLink.findMany({ where: { code: { in: codes } }, select: { reclameeLe: true, customerId: true } });
  const emails = [...new Set(ps.map((p) => p.email.trim().toLowerCase()).filter(Boolean))];
  const clientsEmail = emails.length ? await db.customer.findMany({
    where: { businessId: lot.businessId, OR: emails.map((e) => ({ email: { equals: e, mode: "insensitive" as const } })) }, select: { id: true } }) : [];
  const clients = [...new Set([...clientsEmail.map((c) => c.id), ...(cartes.map((c) => c.customerId).filter(Boolean) as string[])])];
  const commandes = clients.length ? await db.booking.findMany({
    where: { businessId: lot.businessId, customerId: { in: clients }, createdAt: { gte: lot.creeLe }, status: { not: "cancelled" } },
    select: { payments: { where: { status: "succeeded" }, select: { amountCents: true } } } }) : [];
  const parr = clients.length ? await db.parrainage.aggregate({ where: { parrainId: { in: clients }, statut: "valide", createdAt: { gte: lot.creeLe } }, _sum: { creditCents: true } }) : null;
  const caCents = commandes.reduce((t, b) => t + b.payments.reduce((u, p) => u + p.amountCents, 0), 0);
  return {
    prospects: ps.length, distribues: ps.filter((p) => p.distribueLe).length,
    cartesReclamees: cartes.filter((c) => c.reclameeLe).length,
    desinscrits: ps.filter((p) => p.statut === "stop" && p.distribueLe && p.updatedAt >= p.distribueLe).length,
    commandes: commandes.length, caCents, parrainageCents: parr?._sum.creditCents ?? 0,
    roiCents: lot.coutCents == null ? null : caCents - lot.coutCents,
  };
}

/** Icône du site du prospect : apple-touch-icon, puis icon, puis /favicon.ico (seulement s'il est servi en PNG).
 *  PNG, JPEG ou WebP, 32 px ou plus, 1 Mo max, 5 s max par requête. Jamais Google. */
export async function recupererLogo(site: string): Promise<{ mime: string; data: Buffer } | null> {
  let base: URL;
  try { base = new URL(/^https?:\/\//i.test(site) ? site : `https://${site}`); } catch { return null; }
  if (!["http:", "https:"].includes(base.protocol)) return null;
  const get = async (u: string) => { try { const r = await fetch(u, { signal: AbortSignal.timeout(5000), redirect: "follow", headers: { "User-Agent": "Mozilla/5.0 (compatible; SHW3D)" } }); return r.ok ? r : null; } catch { return null; } };
  const candidats: string[] = [];
  const page = await get(base.toString());
  if (page && (page.headers.get("content-type") ?? "").includes("html")) {
    const html = (await page.text()).slice(0, 300_000);
    const links = [...html.matchAll(/<link\b[^>]*>/gi)].map((m) => m[0]);
    const attr = (t: string, a: string) => t.match(new RegExp(`${a}\\s*=\\s*["']([^"']+)["']`, "i"))?.[1];
    for (const rel of ["apple-touch-icon", "icon"]) {
      for (const l of links) {
        const r = (attr(l, "rel") ?? "").toLowerCase().split(/\s+/);
        const href = attr(l, "href");
        if (!href || !r.includes(rel)) continue;
        try { const u = new URL(href, page.url || base).toString(); if (!candidats.includes(u)) candidats.push(u); } catch { /* lien invalide */ }
      }
    }
  }
  const favicon = new URL("/favicon.ico", base).toString();
  if (!candidats.includes(favicon)) candidats.push(favicon);
  for (const u of candidats) {
    const r = await get(u);
    if (!r) continue;
    if (u === favicon && !(r.headers.get("content-type") ?? "").includes("image/png")) continue;
    const buf = new Uint8Array(await r.arrayBuffer());
    if (buf.length > 1_000_000) continue;
    const info = imageInfo(buf);
    if (info && info.taille >= 32) return { mime: info.mime, data: Buffer.from(buf) };
  }
  return null;
}

/** Type et taille (plus petit côté) d'une image PNG, JPEG ou WebP, d'après ses octets. */
export function imageInfo(b: Uint8Array): { mime: string; taille: number } | null {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (b.length > 24 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { mime: "image/png", taille: Math.min(v.getUint32(16), v.getUint32(20)) };
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1], len = (b[i + 2] << 8) | b[i + 3];
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { mime: "image/jpeg", taille: Math.min((b[i + 5] << 8) | b[i + 6], (b[i + 7] << 8) | b[i + 8]) };
      i += 2 + len;
    }
    return null;
  }
  const txt = (o: number, n: number) => String.fromCharCode(...b.slice(o, o + n));
  if (b.length > 30 && txt(0, 4) === "RIFF" && txt(8, 4) === "WEBP") {
    const k = txt(12, 4);
    if (k === "VP8X") return { mime: "image/webp", taille: Math.min(1 + (b[24] | (b[25] << 8) | (b[26] << 16)), 1 + (b[27] | (b[28] << 8) | (b[29] << 16))) };
    if (k === "VP8 ") return { mime: "image/webp", taille: Math.min(v.getUint16(26, true) & 0x3fff, v.getUint16(28, true) & 0x3fff) };
    if (k === "VP8L") { const x = v.getUint32(21, true); return { mime: "image/webp", taille: Math.min((x & 0x3fff) + 1, ((x >> 14) & 0x3fff) + 1) }; }
  }
  return null;
}

const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
/** Comme creerLot (cartes-admin) mais renvoie les codes créés, dans l'ordre (une carte par commerce de la tournée). */
export async function creerCartesCourrier(businessId: string, nombre: number, nom: string) {
  let lot = `${nom.trim().slice(0, 40) || "Lot"} ${new Date().toISOString().slice(0, 10)}`;
  if (await db.shortLink.count({ where: { businessId, lot } })) lot += ` ${randomBytes(2).toString("hex")}`;
  const codes: string[] = [];
  for (let i = 0; i < nombre; i++) {
    for (let essai = 0; essai < 5; essai++) {
      const code = Array.from(randomBytes(7), (x) => ALPHABET[x % ALPHABET.length]).join("");
      try {
        await db.shortLink.create({ data: { code, url: "https://shw3d.pro", mode: "carte", businessId, lot, codeReclamation: genererCodeReclamation() } });
        codes.push(code); break;
      } catch { /* collision de code : on réessaie */ }
    }
  }
  return { lot, codes };
}
