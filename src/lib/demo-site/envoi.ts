/** Courrier des sites de démonstration : textes, garde-fous d'envoi et règles de réponse. Fonctions pures. */
import { SITE } from "@/lib/seo";

export const JOURS_VALIDITE = 30, JOURS_RELANCE = 5, VALIDATIONS_MANUELLES = 20, FENETRE_SANTE = 100;
export const JOUR_MS = 86_400_000;

export type StatutDemo = "trouve" | "pret" | "envoye" | "vu" | "interesse" | "retire" | "expire" | "ecarte";
export const STATUTS_DEMO: Record<StatutDemo, string> = {
  trouve: "À valider", pret: "Prêt à envoyer", envoye: "Envoyé", vu: "Vu", interesse: "Intéressé", retire: "Refus", expire: "Expiré", ecarte: "Écarté",
};

/** Date, jour de semaine (0 = dimanche) et heure à Paris. */
export function aParis(d: Date) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23", weekday: "short" })
    .formatToParts(d).map((x) => [x.type, x.value]));
  return { jour: `${p.year}-${p.month}-${p.day}`, semaine: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday), heure: Number(p.hour) };
}

// ── Réglages : tout est coupé sans les trois variables
type Env = Record<string, string | undefined>;
const adresse = (s: string) => (/<([^>]+)>/.exec(s)?.[1] ?? s).trim().toLowerCase();

export function configEnvoi(env: Env) {
  const smtp = env.DEMO_SMTP_URL?.trim() ?? "", from = env.DEMO_FROM?.trim() ?? "", boutique = adresse(env.RESEND_FROM_EMAIL ?? "");
  const limite = env.DEMO_LIMITE_JOUR?.trim();
  const manque: string[] = [];
  if (env.DEMO_ENVOI !== "1") manque.push("DEMO_ENVOI=1");
  if (!smtp) manque.push("DEMO_SMTP_URL");
  else if (!/^smtps?:\/\/[^\s/]+/i.test(smtp)) manque.push("DEMO_SMTP_URL valide (smtps://utilisateur:motdepasse@serveur:465)");
  else if (/resend\./i.test(smtp)) manque.push("DEMO_SMTP_URL hors Resend (réservé aux emails de commande)");
  if (!from) manque.push("DEMO_FROM");
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adresse(from))) manque.push("DEMO_FROM valide (Steven - SHW3D <adresse@domaine>)");
  else if (boutique && adresse(from) === boutique) manque.push("DEMO_FROM différent de l'expéditeur des commandes");
  return {
    pret: manque.length === 0, manque, smtp, from, samedi: env.DEMO_SAMEDI === "1",
    limite: limite && /^\d+$/.test(limite) ? Number(limite) : 10,
    memeDomaine: Boolean(from && boutique && adresse(from).split("@")[1] === boutique.split("@")[1]),
  };
}
export type ConfigEnvoi = ReturnType<typeof configEnvoi>;

/** Raisons générales de ne rien envoyer maintenant (liste vide = envoi permis). */
export function blocagesGeneraux(o: { config: ConfigEnvoi; maintenant: Date; envoyesJour: number; arrete: boolean }): string[] {
  const b = o.config.manque.map((m) => `Variable manquante : ${m}`);
  const { semaine, heure } = aParis(o.maintenant);
  if (semaine === 0 || (semaine === 6 && !o.config.samedi)) b.push("Pas d'envoi ce jour de la semaine");
  if (heure < 9 || heure >= 18) b.push("Hors des heures d'envoi (9 h à 18 h)");
  if (o.envoyesJour >= o.config.limite) b.push(`Limite du jour atteinte (${o.config.limite})`);
  if (o.arrete) b.push("Envois arrêtés automatiquement : trop d'échecs ou de refus");
  return b;
}

export type DemoEnvoyable = { statut: string; email: string; valideLe: Date | null; envoyeLe: Date | null; relanceLe: Date | null; reponseLe: Date | null; expireLe: Date };

/** Email à envoyer pour cette démo : première proposition, unique relance, ou la raison de ne rien envoyer. */
export function prochainEmail(d: DemoEnvoyable, o: { maintenant: Date; oppose: boolean; aRepondu?: boolean; emailDejaVise?: boolean }): { type: "premier" | "relance" } | { non: string } {
  if (o.oppose) return { non: "Opposition enregistrée" };
  if (!d.email.includes("@")) return { non: "Pas d'adresse" };
  if (d.statut === "trouve") return { non: "Pas encore validée" };
  if (d.statut === "pret") {
    if (!d.valideLe) return { non: "Pas encore validée" };
    if (d.envoyeLe) return { non: "Déjà envoyée" };
    if (o.emailDejaVise) return { non: "Adresse déjà contactée pour une autre entreprise" };
    return { type: "premier" };
  }
  if (d.statut !== "envoye" && d.statut !== "vu") return { non: `Statut ${d.statut}` };
  if (d.reponseLe || o.aRepondu) return { non: "Une réponse a été reçue" };
  if (d.relanceLe) return { non: "Déjà relancée" };
  if (!d.envoyeLe || o.maintenant.getTime() - d.envoyeLe.getTime() < JOURS_RELANCE * JOUR_MS) return { non: "Trop tôt pour relancer" };
  if (d.expireLe <= o.maintenant) return { non: "Expirée" };
  return { type: "relance" };
}

/** Santé des derniers envois. Arrêt au-delà de 5 % d'incidents (un incident isolé ne suffit pas). */
export function santeEnvois(resultats: string[]) {
  const r = resultats.slice(0, FENETRE_SANTE), incidents = r.filter((x) => x !== "ok").length;
  const taux = r.length ? (incidents * 100) / r.length : 0;
  return { total: r.length, incidents, taux, arreter: incidents >= 2 && taux > 5 };
}

/** Erreur SMTP : refus de l'adresse, panne avant tout envoi (à retenter), ou issue inconnue (considérée envoyée, jamais doublée). */
export function classerErreur(e: { code?: string; responseCode?: number; command?: string; message?: string }): "refus" | "panne" | "incertain" {
  const etape = (e.command ?? "").toUpperCase(), n = e.responseCode ?? 0;
  if (["EAUTH", "EDNS", "ETLS"].includes(e.code ?? "") || /^(AUTH|EHLO|HELO|LHLO|STARTTLS|MAIL)/.test(etape)) return "panne";
  if (/^(RCPT|DATA)/.test(etape)) return n >= 500 ? "refus" : n >= 400 ? "panne" : "incertain";
  // nodemailer note « CONN » même pour une coupure survenue après l'envoi du message : seul un échec de connexion est certain
  return /ECONNREFUSED|ENOTFOUND|EHOSTUNREACH|ENETUNREACH/.test(e.message ?? "") ? "panne" : "incertain";
}

// ── Textes
const jourLong = (d: Date) => d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });
export const dateExpiration = jourLong;
export const lienDemo = (jeton: string) => `${SITE}/proposition/${jeton}`;
export const lienSuppression = (jeton: string) => `${lienDemo(jeton)}/supprimer`;

export type DemoTexte = { jeton: string; nom: string; ville: string; telephone: string; emailPage: string; expireLe: Date };

export function composerEmail(d: DemoTexte, type: "premier" | "relance") {
  const infos = `nom, activité${d.telephone ? ", ville et téléphone" : " et ville"}`;
  const fin = `Pour supprimer cette page et ne plus recevoir de message de ma part, en un clic :
${lienSuppression(d.jeton)}

Bonne journée,
Steven
SHW3D, ${SITE}`;
  const texte = type === "premier" ? `Bonjour,

Je m'appelle Steven, de SHW3D. Je crée des sites internet depuis 2016.

J'ai préparé une page de démonstration pour ${d.nom} (${d.ville}). Je l'ai faite de ma propre initiative, à partir d'informations professionnelles publiques (${infos}), sans votre logo ni vos photos.

Vous pouvez la voir ici, le lien est privé :
${lienDemo(d.jeton)}

Si elle vous plaît, un bouton sur la page permet de me le dire. Vous pouvez aussi répondre à ce message. Sinon, vous n'avez rien à faire : la page sera supprimée au bout de 30 jours, le ${jourLong(d.expireLe)}.

J'ai trouvé votre adresse email sur votre site : ${d.emailPage}

${fin}

SHW3D fabrique aussi des cartes de visite NFC imprimées en 3D.` : `Bonjour,

Je vous ai écrit il y a quelques jours au sujet de la page de démonstration que j'ai préparée, de ma propre initiative, pour ${d.nom} (${d.ville}). Elle est toujours visible à cette adresse privée :
${lienDemo(d.jeton)}

Elle sera supprimée le ${jourLong(d.expireLe)}. C'est mon dernier message à ce sujet.

Votre adresse email est publiée sur votre site : ${d.emailPage}

${fin}`;
  const esc = texte.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const html = `<!doctype html><html lang="fr"><body style="margin:0;padding:16px;font:15px/1.6 Arial,sans-serif;color:#18181b"><div style="max-width:600px">${
    esc.split("\n\n").map((p) => `<p style="margin:0 0 16px">${p.replace(/https?:\/\/[^\s<]+/g, (u) => `<a href="${u}">${u}</a>`).replace(/\n/g, "<br>")}</p>`).join("")}</div></body></html>`;
  return {
    objet: `${type === "relance" ? "Dernier message : une" : "Une"} page de démonstration pour ${d.nom}`.replace(/[\r\n]+/g, " "),
    texte, html,
    entetes: { "List-Unsubscribe": `<${lienSuppression(d.jeton)}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
  };
}

// ── Page publique
export const jetonValide = (j: string) => /^[A-Za-z0-9_-]{32}$/.test(j);
type Etat = { statut: string; envoyeLe: Date | null; expireLe: Date } | null;

/** Page visible, fermée (410) ou inconnue (404 : jamais envoyée, donc lien jamais communiqué). */
export function etatPage(d: Etat, maintenant: Date): "visible" | "fermee" | "inconnue" {
  if (!d || (!d.envoyeLe && d.statut !== "retire")) return "inconnue";
  if (["retire", "expire", "ecarte"].includes(d.statut) || d.expireLe <= maintenant) return "fermee";
  return "visible";
}

export type Reponse = { action: "retirer" } | { action: "interesse"; message: string; rappel: string } | { action: "invalide" };
/** Lecture du formulaire. Un refus l'emporte toujours ; il reste possible après expiration. */
export function lireReponse(f: { get(k: string): unknown }): Reponse {
  const v = (k: string, max: number) => { const x = f.get(k); return typeof x === "string" ? x.replace(/\u0000/g, "").trim().slice(0, max) : ""; };
  const r = v("reponse", 20);
  if (r === "retirer" || v("List-Unsubscribe", 20) === "One-Click") return { action: "retirer" };
  if (r === "interesse") return { action: "interesse", message: v("message", 2000), rappel: v("rappel", 40) };
  return { action: "invalide" };
}

/** Vraie visite ? Robots, analyseurs de liens, préchargements et ouvertures dans la minute de l'envoi sont ignorés. */
export function vraieVisite(o: { methode: string; entetes: { get(k: string): string | null }; envoyeLe: Date | null; maintenant: Date }): boolean {
  const ua = o.entetes.get("user-agent") ?? "";
  if (o.methode !== "GET" || !/^Mozilla\//.test(ua) || !o.entetes.get("accept-language")) return false;
  if (/bot|crawl|spider|slurp|scan|preview|fetch|monitor|headless|phantom|python|curl|wget|java\/|go-http|libwww|okhttp|axios|facebookexternalhit|whatsapp|telegram|skype|slack|discord|safelinks|proofpoint|mimecast|barracuda|symantec|fireeye|trendmicro|sophos|forcepoint|virustotal|urldefense|lighthouse/i.test(ua)) return false;
  if (/prefetch|preview|prerender/i.test(`${o.entetes.get("purpose") ?? ""} ${o.entetes.get("sec-purpose") ?? ""} ${o.entetes.get("x-purpose") ?? ""}`)) return false;
  return !(o.envoyeLe && o.maintenant.getTime() - o.envoyeLe.getTime() < 60_000);
}
