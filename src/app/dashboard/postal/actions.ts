"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";
import { attribuerDestinataire } from "@/lib/cartes-admin";
import { geocoder, MODES, ordreTournee, estResponsable, type Mode } from "@/lib/postal";
import { DELAI_MS, PAGES_MAX_PAR_NAF, clesSirene, nafDuMetier, pageSirene, selectionner, versProspectsSirene, type ProspectSirene } from "@/lib/sirene";
import { calculerApercu, creerCartesCourrier, eligibles, geocoderProspects, lireFiltres, recupererLogo, type Apercu } from "@/lib/postal-serveur";

const champ = (fd: FormData, k: string, max = 300) => String(fd.get(k) ?? "").trim().slice(0, max);
const euros = (v: string) => { const n = Number(v.replace(",", ".").replace(/\s|€/g, "")); return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : 0; };

async function monLot(id: string) {
  const ctx = await requireBusiness();
  const lot = await db.lotCourrier.findFirst({ where: { id, businessId: ctx.business.id } });
  if (!lot) throw new Error("Lot introuvable");
  return lot;
}

export async function enregistrerReglages(fd: FormData) {
  const ctx = await requireBusiness();
  const data = { carteCents: euros(champ(fd, "carte")), papierCents: euros(champ(fd, "papier")), enveloppeCents: euros(champ(fd, "enveloppe")), timbreCents: euros(champ(fd, "timbre")) };
  await db.postalReglages.upsert({ where: { businessId: ctx.business.id }, create: { businessId: ctx.business.id, ...data }, update: data });
  revalidatePath("/dashboard/postal");
}

/** Aperçu de l'assistant : recalculé à chaque changement de filtre. */
export async function apercuTournee(filtres: unknown): Promise<Apercu> {
  const ctx = await requireBusiness();
  return calculerApercu(ctx.business.id, lireFiltres(filtres));
}

/** Géocode (BAN) les prospects éligibles sans coordonnées (200 par clic au plus). */
export async function localiserProspects(statut: string): Promise<{ ok: number; echecs: string[]; restants: number }> {
  const ctx = await requireBusiness();
  const sans = (await eligibles(ctx.business.id, lireFiltres({ statut }).statut)).filter((p) => p.lat == null);   // y compris les échecs passés : les géocodeurs de secours peuvent les trouver
  const r = await geocoderProspects(sans.slice(0, 200).map((p) => p.id));
  return { ...r, restants: Math.max(0, sans.length - 200) };
}

/** Valide la tournée : lot, cartes offertes (une par commerce, dans l'ordre), ordre de passage. */
export async function validerTournee(filtres: unknown, nom: string, logoMot: boolean): Promise<{ error: string } | void> {
  const ctx = await requireBusiness();
  const f = lireFiltres(filtres);
  const ap = await calculerApercu(ctx.business.id, f);
  if (!ap.arrets.length) return { error: "Aucun commerce ne correspond à ces filtres." };
  const nomLot = nom.trim().slice(0, 60) || `Tournée ${f.responsable} ${new Date().toLocaleDateString("fr-FR")}`;
  const { lot: lotCartes, codes } = await creerCartesCourrier(ctx.business.id, ap.arrets.length, `Courrier ${nomLot}`);
  const lot = await db.lotCourrier.create({ data: {
    businessId: ctx.business.id, nom: nomLot, responsable: f.responsable, lotCartes, depart: f.depart, modeTournee: f.mode,
    coutCents: ap.coutUnitaireCents > 0 ? ap.coutKitCents : null, filtres: f, logoMot,
  } });
  for (const [i, a] of ap.arrets.entries()) {
    await db.prospect.update({ where: { id: a.id }, data: { lotCourrierId: lot.id, lotOrdre: i + 1, tourneeOrdre: i + 1, carteCode: codes[i] ?? null, distribueLe: null, tourneeResultat: null, tourneeLe: null } });
  }
  await attribuerLot(ctx.business.id, lot.id);
  redirect(`/dashboard/postal/${lot.id}`);
}

/** Page de réclamation : nom de l'entreprise du destinataire, et son logo seulement si l'option du lot est cochée (jamais sur la carte 3D). */
async function attribuerLot(businessId: string, lotId: string) {
  const lot = await db.lotCourrier.findFirst({ where: { id: lotId, businessId } });
  if (!lot) return;
  const ps = await db.prospect.findMany({ where: { lotCourrierId: lot.id, carteCode: { not: null } },
    select: { carteCode: true, entreprise: true, logoMime: true, logoData: true } });
  for (const p of ps) {
    const logo = lot.logoMot && p.logoMime && p.logoData ? { mime: p.logoMime, data: Buffer.from(p.logoData) } : null;
    await attribuerDestinataire(businessId, p.carteCode!, { entreprise: p.entreprise, logo }).catch(() => null);
  }
}

export async function marquerImprime(fd: FormData) {
  const lot = await monLot(champ(fd, "id"));
  await db.lotCourrier.update({ where: { id: lot.id }, data: { statut: "imprime", imprimeLe: new Date() } });
  revalidatePath(`/dashboard/postal/${lot.id}`);
}

/** Distribution (tout le lot ou un prospect) : même effet que l'action groupée « courrier » + date de distribution. */
export async function marquerDistribue(fd: FormData) {
  const lot = await monLot(champ(fd, "id"));
  const pid = champ(fd, "prospectId");
  const ps = await db.prospect.findMany({ where: { lotCourrierId: lot.id, distribueLe: null, statut: { not: "stop" }, ...(pid ? { id: pid } : {}) }, select: { id: true } });
  const now = new Date(), dans14 = new Date(Date.now() + 14 * 86400_000);
  for (const { id } of ps) {
    await db.$transaction([
      db.prospectAction.create({ data: { prospectId: id, type: "courrier", resume: `Courrier déposé (lot « ${lot.nom} ») : carte offerte + mot.` } }),
      db.prospect.update({ where: { id }, data: { statut: "contacte", prochaineAction: dans14, distribueLe: now } }),
    ]);
  }
  const restants = await db.prospect.count({ where: { lotCourrierId: lot.id, distribueLe: null, statut: { not: "stop" } } });
  if (!restants && ["preparation", "imprime"].includes(lot.statut)) await db.lotCourrier.update({ where: { id: lot.id }, data: { statut: "distribue", distribueLe: now } });
  revalidatePath(`/dashboard/postal/${lot.id}`);
  revalidatePath("/dashboard/prospection");
}

export async function changerStatutLot(fd: FormData) {
  const lot = await monLot(champ(fd, "id"));
  const s = champ(fd, "statut");
  if (s === "clos") await db.lotCourrier.update({ where: { id: lot.id }, data: { statut: "clos", closLe: new Date() } });
  else if (s === "relance") await db.lotCourrier.update({ where: { id: lot.id }, data: { statut: "relance" } });
  revalidatePath(`/dashboard/postal/${lot.id}`);
}

export async function modifierLot(fd: FormData) {
  const lot = await monLot(champ(fd, "id"));
  const cout = champ(fd, "cout");
  const resp = champ(fd, "responsable");
  await db.lotCourrier.update({ where: { id: lot.id }, data: {
    coutCents: cout ? euros(cout) : null, depart: champ(fd, "depart"), logoMot: fd.get("logoMot") === "on",
    ...(estResponsable(resp) ? { responsable: resp } : {}),
  } });
  await attribuerLot(lot.businessId, lot.id);
  revalidatePath(`/dashboard/postal/${lot.id}`);
}

export async function relocaliser(fd: FormData) {
  const lot = await monLot(champ(fd, "id"));
  const ps = await db.prospect.findMany({ where: { lotCourrierId: lot.id, OR: [{ lat: null }, { lon: null }] }, select: { id: true } });
  await geocoderProspects(ps.map((p) => p.id));
  revalidatePath(`/dashboard/postal/${lot.id}`);
}

/** Itinéraire : plus proche voisin depuis le départ puis 2-opt ; enregistre l'ordre de passage. */
export async function calculerItineraire(fd: FormData) {
  const lot = await monLot(champ(fd, "id"));
  const mode = (champ(fd, "mode") in MODES ? champ(fd, "mode") : "pied") as Mode;
  const ps = await db.prospect.findMany({ where: { lotCourrierId: lot.id }, orderBy: { lotOrdre: "asc" } });
  const loc = ps.filter((p) => p.lat != null && p.lon != null);
  const pts = loc.map((p) => ({ lat: p.lat!, lon: p.lon! }));
  const depart = (await geocoder(lot.depart)) ?? pts[0];
  const ordre = depart ? ordreTournee(depart, pts) : [];
  let n = 0;
  for (const i of ordre) await db.prospect.update({ where: { id: loc[i].id }, data: { tourneeOrdre: ++n } });
  for (const p of ps.filter((x) => x.lat == null || x.lon == null)) await db.prospect.update({ where: { id: p.id }, data: { tourneeOrdre: ++n } });
  await db.lotCourrier.update({ where: { id: lot.id }, data: { modeTournee: mode } });
  revalidatePath(`/dashboard/postal/${lot.id}`);
}

/** Icônes des sites des prospects du lot (site du prospect uniquement, jamais Google). */
export async function recupererLogos(fd: FormData) {
  const lot = await monLot(champ(fd, "id"));
  const ps = await db.prospect.findMany({ where: { lotCourrierId: lot.id, site: { not: "" }, logoData: null }, select: { id: true, site: true } });
  for (const p of ps) {
    const l = await recupererLogo(p.site);
    if (l) await db.prospect.update({ where: { id: p.id }, data: { logoMime: l.mime, logoData: l.data } });
  }
  await attribuerLot(lot.businessId, lot.id);
  revalidatePath(`/dashboard/postal/${lot.id}`);
}

/** « Chercher autour du départ » : commerces SIRENE (Licence Ouverte) les plus proches du départ, ajoutés comme prospects localisés. */
export async function chercherAutourDuDepart(o: { depart: string; rayonKm: number; metiers: string[]; nombre: number; inclureEI?: boolean }):
  Promise<{ error: string } | { trouves: number; deja: number; ajoutes: number; exclusEI: number; departNom: string }> {
  const ctx = await requireBusiness();
  const depart = String(o.depart ?? "").trim().slice(0, 300);
  const rayonKm = Math.min(50, Math.max(0.5, Number(o.rayonKm) || 2));
  const nombre = Math.min(500, Math.max(1, Math.round(Number(o.nombre) || 25)));
  const metiers = (Array.isArray(o.metiers) ? o.metiers : []).map(String).filter((m) => nafDuMetier(m).length);
  if (!metiers.length) return { error: "Choisissez au moins un métier reconnu par SIRENE (coiffeur / barbier, garage automobile, restaurant…)." };
  const c = await geocoder(depart);
  if (!c) return { error: `Adresse de départ introuvable : « ${depart} ».` };

  const date = new Date(), objectif = nombre * 3;
  const candidats: ProspectSirene[] = [];
  let attente = Promise.resolve();
  for (const metier of metiers) for (const naf of nafDuMetier(metier)) {
    let vusNaf = 0;
    for (let page = 1; page <= PAGES_MAX_PAR_NAF; page++) {
      await attente;
      attente = new Promise((ok) => setTimeout(ok, DELAI_MS));   // ≤ 5 requêtes/s
      const r = await pageSirene(c, rayonKm, naf, page);
      if (!r?.results?.length) break;
      for (const x of r.results) { const ps = versProspectsSirene(x, { metier, date }); candidats.push(...ps); vusNaf += ps.length; }
      if (vusNaf >= objectif || page >= (r.total_pages ?? 1)) break;
    }
  }

  const existants = await db.prospect.findMany({ where: { businessId: ctx.business.id },
    select: { siret: true, entreprise: true, ville: true, telephone: true, email: true } });   // statut stop inclus : jamais réajouté
  const cles = new Set(existants.flatMap(clesSirene));
  const actifs = new Set<string>();
  const { gardes, deja, exclusEI } = selectionner(candidats, { depart: c, clesExistantes: cles, inclureEI: !!o.inclureEI });
  for (const p of candidats) if (p.siret) actifs.add(p.siret);
  let ajoutes = 0;
  for (const p of gardes.slice(0, Math.ceil(nombre * 1.2))) {
    try {
      await db.prospect.create({ data: {
        businessId: ctx.business.id, entreprise: p.entreprise, metier: p.metier, adresse: p.adresse, codePostal: p.codePostal, ville: p.ville,
        lat: p.lat, lon: p.lon, siret: p.siret, source: p.source, statut: "a_contacter",
      } });
      ajoutes++;
    } catch { /* course avec une autre création (siret unique) : ignoré */ }
  }
  revalidatePath("/dashboard/prospection");
  revalidatePath("/dashboard/postal/nouveau");
  return { trouves: actifs.size, deja, ajoutes, exclusEI, departNom: depart };
}
