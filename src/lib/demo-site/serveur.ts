import "server-only";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { expedier } from "@/lib/campagne";
import { sendEmail } from "@/lib/mailer";
import { SITE } from "@/lib/seo";
import { DELAI_MS, pageSirene } from "@/lib/sirene";
import { VILLES } from "./villes";
import { avancer, coupleDe, filtrerEntreprise, NAF_DEMO, type Candidat, type EntrepriseSirene } from "./regles";
import { examiner, nomCommune, type Resultat } from "./trouveur";
import { aParis, blocagesGeneraux, classerErreur, composerEmail, configEnvoi, FENETRE_SANTE, JOUR_MS, JOURS_RELANCE, JOURS_VALIDITE, prochainEmail, santeEnvois, VALIDATIONS_MANUELLES } from "./envoi";

export const NB_ETAPES = VILLES.length * NAF_DEMO.length;
export const etapeLisible = (etape: number) => { const c = coupleDe(etape, VILLES.length); return { ville: VILLES[c.ville].nom, metier: NAF_DEMO[c.naf][1] }; };
/** Au-delà de ce stock de démos en attente, la recherche se repose. */
const STOCK_MAX = 80;
const dans30Jours = (d: Date) => new Date(d.getTime() + JOURS_VALIDITE * JOUR_MS);
const echap = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const sansCasse = (email: string) => ({ equals: email, mode: "insensitive" as const });

/** Tout ce qui est effacé après un refus ou une expiration. Restent le SIREN et l'email, pour ne plus jamais écrire. */
const EFFACE = { nom: "", metier: "", ville: "", codePostal: "", telephone: "", emailPage: "", siteActuel: "", defauts: [] as string[], mesures: [] as string[], preuve: "", motif: "", message: "", rappel: "" };

export const reglagesDemo = (businessId: string) => db.demoReglages.upsert({ where: { businessId }, create: { businessId }, update: {} });

/** Opposition connue : désinscription de la prospection, client sans emails, ou refus d'une démo précédente. */
async function estOppose(businessId: string, email: string, siren: string, saufId?: string): Promise<boolean> {
  const [p, c, d] = await Promise.all([
    db.prospect.count({ where: { businessId, statut: "stop", OR: [{ email: sansCasse(email) }, { siret: { startsWith: siren } }] } }),
    db.customer.count({ where: { businessId, refusEmails: true, email: sansCasse(email) } }),
    db.demoSite.count({ where: { businessId, statut: "retire", email: sansCasse(email), ...(saufId ? { id: { not: saufId } } : {}) } }),
  ]);
  return p + c + d > 0;
}

/** Refus définitif : données effacées, adresse bloquée ici, dans la prospection et dans les emails de suivi. Sans effet si déjà fait. */
export async function retirerDemo(jeton: string): Promise<boolean> {
  const d = await db.demoSite.findUnique({ where: { jeton } });
  if (!d) return false;
  if (d.statut === "retire") return true;
  const { businessId, email, siren } = d;
  const dernier = await db.demoEnvoi.findFirst({ where: { demoId: d.id, resultat: "ok" }, orderBy: { creeLe: "desc" }, select: { id: true } });
  await db.$transaction([
    db.demoSite.updateMany({ where: { businessId, OR: [{ id: d.id }, { email: sansCasse(email) }], statut: { not: "retire" } }, data: { ...EFFACE, statut: "retire", reponseLe: new Date() } }),
    db.demoExamen.updateMany({ where: { businessId, siren }, data: { domaine: null } }),
    db.prospect.updateMany({ where: { businessId, statut: { not: "stop" }, OR: [{ email: sansCasse(email) }, { siret: { startsWith: siren } }] }, data: { statut: "stop", prochaineAction: null } }),
    db.customer.updateMany({ where: { businessId, email: sansCasse(email) }, data: { refusEmails: true } }),
    ...(dernier ? [db.demoEnvoi.update({ where: { id: dernier.id }, data: { resultat: "retrait" } })] : []),
  ]);
  return true;
}

/** « Ça m'intéresse » : statut, puis email à l'atelier. Un second clic sans message ne renvoie rien. */
export async function noterInteret(d: { id: string; businessId: string }, message: string, rappel: string): Promise<void> {
  const maintenant = new Date();
  const premier = await db.demoSite.updateMany({ where: { id: d.id, statut: { in: ["envoye", "vu"] }, expireLe: { gt: maintenant } }, data: { statut: "interesse", reponseLe: maintenant } });
  if (message || rappel) await db.demoSite.updateMany({ where: { id: d.id, statut: "interesse" }, data: { ...(message ? { message } : {}), ...(rappel ? { rappel } : {}) } });
  if (!premier.count && !message && !rappel) return;
  const x = await db.demoSite.findUnique({ where: { id: d.id }, include: { business: { select: { email: true } } } });
  if (!x || x.statut !== "interesse") return;
  const ligne = (t: string, v: string) => (v ? `<p><b>${t} :</b> ${echap(v).replace(/\n/g, "<br>")}</p>` : "");
  await sendEmail({
    type: "demo_interesse", to: x.business.email, businessId: x.businessId, subject: `Site démo : ${x.nom} est intéressé`.slice(0, 150),
    html: `<p>${echap(x.nom)} (${echap(x.ville)}) a cliqué sur « Ça m'intéresse ».</p>${ligne("Message", x.message)}${ligne("À rappeler au", x.rappel)}${ligne("Téléphone publié", x.telephone)}${ligne("Email", x.email)}${ligne("Site actuel", x.siteActuel)}<p><a href="${SITE}/dashboard/demos?statut=interesse">Ouvrir Sites démo</a></p>`,
  });
}

/** Adresse en erreur signalée après coup (message de rejet reçu dans la boîte). */
export async function noterRebond(id: string) {
  const e = await db.demoEnvoi.findFirst({ where: { demoId: id }, orderBy: { creeLe: "desc" } });
  await db.$transaction([
    db.demoSite.update({ where: { id }, data: { statut: "ecarte", motif: "Adresse en erreur (message rejeté)" } }),
    ...(e ? [db.demoEnvoi.update({ where: { id: e.id }, data: { resultat: "rebond" } })] : []),
  ]);
}

/** Rejet ou plainte signalés par le fournisseur d'envoi. */
export async function incidentEnvoi(email: string, plainte: boolean) {
  const d = await db.demoSite.findFirst({ where: { email: sansCasse(email), statut: { in: ["envoye", "vu"] } }, orderBy: { envoyeLe: "desc" } });
  if (!d) return;
  if (plainte) await retirerDemo(d.jeton); else await noterRebond(d.id);
}

// ── Recherche
async function enregistrer(businessId: string, c: Candidat, r: Resultat): Promise<void> {
  const domaine = r.domaine ?? null;
  await db.demoExamen.upsert({ where: { businessId_siren: { businessId, siren: c.siren } }, create: { businessId, siren: c.siren, domaine, resultat: r.resultat }, update: { domaine, resultat: r.resultat } });
  if (domaine) {
    // un même site pour plusieurs entreprises : groupe ou réseau, on les écarte toutes
    const autres = await db.demoExamen.findMany({ where: { businessId, domaine, siren: { not: c.siren } }, select: { siren: true } });
    if (autres.length) {
      const sirens = [c.siren, ...autres.map((a) => a.siren)];
      await db.$transaction([
        db.demoExamen.updateMany({ where: { businessId, siren: { in: sirens } }, data: { resultat: "partage" } }),
        db.demoSite.updateMany({ where: { businessId, siren: { in: sirens }, statut: { in: ["trouve", "pret"] } }, data: { statut: "ecarte", motif: "Site partagé par plusieurs entreprises" } }),
      ]);
      return;
    }
  }
  if (r.resultat !== "cible" || !r.email) return;
  const deja = await db.demoSite.count({ where: { businessId, OR: [{ siren: c.siren }, { email: sansCasse(r.email) }] } });
  if (deja || (await estOppose(businessId, r.email, c.siren))) return;
  const ville = await nomCommune(c.commune, c.ville);
  await db.demoSite.create({ data: {
    businessId, jeton: randomBytes(24).toString("base64url"), siren: c.siren, nom: c.nom.slice(0, 120), metier: c.metier, ville, codePostal: c.codePostal,
    telephone: r.telephone ?? "", email: r.email, emailPage: (r.emailPage ?? "").slice(0, 300), siteActuel: (r.site ?? "").slice(0, 300), defauts: r.defauts ?? [], preuve: r.preuve ?? "",
    expireLe: dans30Jours(new Date()),
  } });
}

/** Examine une page de résultats, 8 entreprises à la fois. Faux si le temps manque : la page sera reprise, sans refaire ce qui est enregistré. */
async function traiterPage(businessId: string, candidats: Candidat[], limite: number): Promise<boolean> {
  const faits = new Set((await db.demoExamen.findMany({ where: { businessId, siren: { in: candidats.map((c) => c.siren) } }, select: { siren: true } })).map((x) => x.siren));
  const file = candidats.filter((c) => !faits.has(c.siren));
  let base: Promise<void> = Promise.resolve();          // écritures une par une : deux entreprises au même site se voient toujours
  await Promise.all(Array.from({ length: 8 }, async () => {
    while (file.length && Date.now() < limite) {
      const c = file.shift()!;
      const r = await examiner(c);
      const ecriture = base.then(() => enregistrer(businessId, c, r));
      base = ecriture.catch(() => {});
      await ecriture;
    }
  }));
  return file.length === 0;
}

/** Un passage de recherche (environ 60 s), repris là où le précédent s'est arrêté. Rien si l'interrupteur est coupé. */
export async function chercherDemos(businessId: string, budgetMs = 60_000) {
  if ((await db.demoSite.count({ where: { businessId, statut: { in: ["trouve", "pret"] } } })) >= STOCK_MAX) return null;
  const debut = Date.now(), limite = debut + budgetMs - 20_000;    // une visite en cours peut encore durer une vingtaine de secondes
  const prise = await db.demoReglages.updateMany({
    where: { businessId, actif: true, OR: [{ verrou: null }, { verrou: { lt: new Date(debut - 15 * 60_000) } }] }, data: { verrou: new Date(debut), dernierPassage: new Date(debut) } });
  if (!prise.count) return null;
  let pages = 0, erreur: string | null = null;
  try {
    const g = await db.demoReglages.findUniqueOrThrow({ where: { businessId } });
    let a = { etape: g.etape % NB_ETAPES, page: Math.max(1, g.page), essais: g.essais };
    while (Date.now() < limite) {
      const couple = coupleDe(a.etape, VILLES.length), ville = VILLES[couple.ville], [naf, metier] = NAF_DEMO[couple.naf];
      const rep = await pageSirene({ lat: ville.lat, lon: ville.lon }, 5, naf, a.page);
      if (rep) {
        const vus = new Set<string>();
        const candidats = (rep.results ?? []).flatMap((r) => { const f = filtrerEntreprise(r as EntrepriseSirene, metier); return "candidat" in f && !vus.has(f.candidat.siren) ? (vus.add(f.candidat.siren), [f.candidat]) : []; });
        if (!(await traiterPage(businessId, candidats, limite))) break;
        pages++;
      }
      a = avancer(a, { ok: !!rep, totalPages: rep?.total_pages ?? 1 }, NB_ETAPES);
      await db.demoReglages.update({ where: { businessId }, data: a });
      if (!rep) { erreur = `SIRENE ne répond pas (${ville.nom}, ${metier})`; break; }
      await new Promise((r) => setTimeout(r, DELAI_MS));
    }
  } catch (e) { erreur = (e as Error).message.slice(0, 300); } finally {
    await db.demoReglages.update({ where: { businessId }, data: { verrou: null, erreur } });
  }
  return { pages, erreur };
}

// ── Entretien : vues, réponses, rejets, expirations, validation automatique
async function entretenir(businessId: string, maintenant: Date) {
  await db.demoSite.updateMany({ where: { businessId, statut: "envoye", vuLe: { not: null } }, data: { statut: "vu" } });
  await db.demoSite.updateMany({ where: { businessId, statut: { in: ["envoye", "vu"] }, expireLe: { lte: maintenant } }, data: { ...EFFACE, statut: "expire" } });
  // jamais envoyées, ou écartées : données effacées après 90 jours
  await db.demoSite.updateMany({ where: { businessId, statut: { in: ["trouve", "pret", "ecarte"] }, creeLe: { lt: new Date(maintenant.getTime() - 90 * JOUR_MS) } }, data: { ...EFFACE, statut: "expire" } });

  // messages de rejet arrivés dans la boîte de la boutique (si les réponses y arrivent)
  const rejets = await db.courriel.findMany({ where: { businessId, sens: "recu", recuLe: { gte: new Date(maintenant.getTime() - 3 * JOUR_MS) },
    OR: [{ de: { contains: "mailer-daemon", mode: "insensitive" } }, { de: { contains: "postmaster@", mode: "insensitive" } }] }, select: { texte: true, html: true }, take: 100 });
  if (rejets.length) {
    const recents = await db.demoSite.findMany({ where: { businessId, statut: { in: ["envoye", "vu"] }, envoyeLe: { gte: new Date(maintenant.getTime() - 10 * JOUR_MS) } }, select: { id: true, email: true } });
    for (const d of recents) if (rejets.some((r) => `${r.texte} ${r.html}`.toLowerCase().includes(d.email.toLowerCase()))) await noterRebond(d.id);
  }
  if ((await db.demoSite.count({ where: { businessId, valideManuel: true } })) >= VALIDATIONS_MANUELLES)
    await db.demoSite.updateMany({ where: { businessId, statut: "trouve" }, data: { statut: "pret", valideLe: maintenant } });
}

// ── Envoi
export async function etatEnvois(businessId: string, maintenant = new Date()) {
  const [g, recents] = await Promise.all([
    reglagesDemo(businessId),
    db.demoEnvoi.findMany({ where: { businessId, creeLe: { gte: new Date(maintenant.getTime() - 26 * 3600_000) } }, select: { creeLe: true } }),
  ]);
  const derniers = await db.demoEnvoi.findMany({ where: { businessId, ...(g.repriseLe ? { creeLe: { gt: g.repriseLe } } : {}) }, orderBy: { creeLe: "desc" }, take: FENETRE_SANTE, select: { resultat: true } });
  const jour = aParis(maintenant).jour, config = configEnvoi(process.env);
  const envoyesJour = recents.filter((e) => aParis(e.creeLe).jour === jour).length;
  return { reglages: g, config, envoyesJour, sante: santeEnvois(derniers.map((d) => d.resultat)), blocages: blocagesGeneraux({ config, maintenant, envoyesJour, arrete: !!g.arretLe }) };
}

/** Plus de 5 % d'échecs ou de refus : tout s'arrête, et l'atelier est prévenu une seule fois. */
async function arreterSiMauvaiseSante(businessId: string, sante: ReturnType<typeof santeEnvois>): Promise<boolean> {
  if (!sante.arreter) return false;
  const motif = `${sante.incidents} échec(s) ou refus sur les ${sante.total} derniers envois (${sante.taux.toFixed(1)} %)`;
  const pose = await db.demoReglages.updateMany({ where: { businessId, arretLe: null }, data: { arretLe: new Date(), arretMotif: motif } });
  if (pose.count) {
    const b = await db.business.findUnique({ where: { id: businessId }, select: { email: true } });
    if (b) await sendEmail({ type: "demo_alerte", to: b.email, businessId, subject: "Sites démo : envois arrêtés automatiquement",
      html: `<p>Les envois de sites de démonstration sont arrêtés : ${motif}.</p><p>Vérifiez les adresses et l'expéditeur, puis reprenez depuis <a href="${SITE}/dashboard/demos">Sites démo</a>.</p>` });
  }
  return true;
}

/** Une réponse est-elle arrivée dans la boîte de la boutique depuis l'envoi ? */
const aRepondu = async (businessId: string, email: string, depuis: Date) =>
  (await db.courriel.count({ where: { businessId, sens: "recu", recuLe: { gte: depuis }, de: { contains: email, mode: "insensitive" } } })) > 0;

/** Envoi horaire : relances dues, puis nouvelles propositions, par le canal commun de la prospection. */
export async function envoyerDemos(businessId: string, maintenant = new Date()) {
  let e = await etatEnvois(businessId, maintenant);
  if (await arreterSiMauvaiseSante(businessId, e.sante)) return { envoyes: 0, blocages: ["Envois arrêtés automatiquement"] };
  if (e.blocages.length) return { envoyes: 0, blocages: e.blocages };
  const parPassage = Math.max(1, Math.ceil(e.config.limite / 9));          // étalé sur les 9 heures ouvrées
  const ilYa5Jours = new Date(maintenant.getTime() - JOURS_RELANCE * JOUR_MS);
  const [relances, nouvelles] = await Promise.all([
    db.demoSite.findMany({ where: { businessId, statut: { in: ["envoye", "vu"] }, relanceLe: null, reponseLe: null, envoyeLe: { lte: ilYa5Jours }, expireLe: { gt: maintenant } }, orderBy: { envoyeLe: "asc" }, take: 50 }),
    db.demoSite.findMany({ where: { businessId, statut: "pret", envoyeLe: null }, orderBy: { valideLe: "asc" }, take: 50 }),
  ]);
  const file = [...relances, ...nouvelles];
  if (!file.length) return { envoyes: 0, blocages: [] };

  const erreurEnvoi = (m: string | null) => db.demoReglages.update({ where: { businessId }, data: { erreurEnvoi: m?.slice(0, 300) ?? null } });
  let envoyes = 0;
  {
    await erreurEnvoi(null);
    for (const d of file) {
      if (envoyes >= parPassage) break;
      e = await etatEnvois(businessId, new Date());                        // chaque garde est revérifiée avant chaque envoi
      if (e.blocages.length || (await arreterSiMauvaiseSante(businessId, e.sante))) break;
      const oppose = await estOppose(businessId, d.email, d.siren, d.id);
      if (oppose) { await retirerDemo(d.jeton); continue; }
      const repondu = d.envoyeLe ? await aRepondu(businessId, d.email, d.envoyeLe) : false;
      if (repondu) { await db.demoSite.update({ where: { id: d.id }, data: { reponseLe: new Date() } }); continue; }
      const emailDejaVise = (await db.demoSite.count({ where: { businessId, id: { not: d.id }, email: sansCasse(d.email), envoyeLe: { not: null } } })) > 0;
      const p = prochainEmail(d, { maintenant: new Date(), oppose, aRepondu: repondu, emailDejaVise });
      if ("non" in p) { if (emailDejaVise && d.statut === "pret") await db.demoSite.update({ where: { id: d.id }, data: { statut: "ecarte", motif: p.non } }); continue; }

      // Réservation avant l'envoi : deux passages simultanés ou une coupure ne peuvent pas écrire deux fois
      const t = new Date(), expireLe = p.type === "premier" ? dans30Jours(t) : d.expireLe;
      const pris = p.type === "premier"
        ? await db.demoSite.updateMany({ where: { id: d.id, statut: "pret", envoyeLe: null }, data: { statut: "envoye", envoyeLe: t, expireLe } })
        : await db.demoSite.updateMany({ where: { id: d.id, statut: { in: ["envoye", "vu"] }, relanceLe: null, reponseLe: null }, data: { relanceLe: t } });
      if (!pris.count) continue;
      const envoi = await db.demoEnvoi.create({ data: { businessId, demoId: d.id, type: p.type } });
      const m = composerEmail({ ...d, expireLe }, p.type);
      try {
        await expedier({ to: d.email, subject: m.objet, text: m.texte, html: m.html, headers: m.entetes });
        envoyes++;
      } catch (x) {
        const err = x as Error & { statut?: number; code?: string; responseCode?: number; command?: string }, classe = classerErreur(err);
        if (classe === "refus") {
          await db.$transaction([
            db.demoEnvoi.update({ where: { id: envoi.id }, data: { resultat: "refus" } }),
            db.demoSite.updateMany({ where: { id: d.id, statut: { not: "retire" } }, data: { statut: "ecarte", motif: `Adresse refusée : ${err.message}`.slice(0, 200) } }),
          ]);
          continue;
        }
        if (classe === "panne") await db.$transaction([          // rien n'est parti : on rend la place, nouvel essai au prochain passage
          db.demoEnvoi.delete({ where: { id: envoi.id } }),
          db.demoSite.updateMany({ where: { id: d.id, statut: { in: ["envoye", "vu"] } }, data: p.type === "premier" ? { statut: "pret", envoyeLe: null } : { relanceLe: null } }),
        ]);
        await erreurEnvoi(`${classe === "panne" ? "Panne d'envoi" : "Envoi interrompu, considéré comme parti"} : ${err.message}`);
        break;
      }
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
  return { envoyes, blocages: [] as string[] };
}

/** Recherche seule, entre deux tâches horaires. Le verrou évite deux passages en même temps. */
export async function rechercheCron() {
  const biz = await db.business.findFirst({ orderBy: { createdAt: "asc" }, select: { id: true } });
  return biz ? chercherDemos(biz.id) : null;
}

/** Tâche horaire : entretien, envois (coupés par défaut), puis un passage de recherche (coupé par défaut). */
export async function demosCron(maintenant = new Date()) {
  const biz = await db.business.findFirst({ orderBy: { createdAt: "asc" }, select: { id: true } });
  if (!biz) return null;
  await reglagesDemo(biz.id);
  await entretenir(biz.id, maintenant);
  const envoi = await envoyerDemos(biz.id, maintenant).catch((x) => { console.error("[cron] démos, envoi", x); return null; });
  const recherche = await chercherDemos(biz.id).catch((x) => { console.error("[cron] démos, recherche", x); return null; });
  return { envoyes: envoi?.envoyes ?? 0, recherche };
}
