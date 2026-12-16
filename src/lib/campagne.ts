import "server-only";
import nodemailer from "nodemailer";
import { db } from "@/lib/db";
import { SITE } from "@/lib/seo";

/**
 * Campagnes de prospection par email. Envoi par une BOITE DEDIEE en SMTP (jamais par Resend, reserve aux emails
 * du site) : PROSPECTION_SMTP_URL = smtp(s)://utilisateur:motdepasse@serveur:port, PROSPECTION_FROM = « Steven … <…> »,
 * PROSPECTION_LIMITE_JOUR (20 par defaut). Texte brut, un lien de desinscription unique par prospect.
 */
export const LIMITE_JOUR = Math.max(1, Number(process.env.PROSPECTION_LIMITE_JOUR) || 20);
export const BALISES = ["entreprise", "nom", "ville", "metier", "lien_desinscription", "lien_offre", "lien_demo", "lien_bitag", "lien_presentoir", "lien_pro"] as const;

export function smtpPret() {
  return Boolean(process.env.PROSPECTION_SMTP_URL?.trim() && process.env.PROSPECTION_FROM?.trim());
}

export function lienDesinscription(jeton: string) {
  return `${SITE}/desinscription/${jeton}`;
}

/** Remplace les balises {{…}} ; une balise vide laisse un texte propre (ex. pas de nom -> « Bonjour, »). */
export function remplir(texte: string, p: { entreprise: string; nom: string; ville: string; metier: string; jeton: string }) {
  const v: Record<string, string> = {
    entreprise: p.entreprise || p.nom, nom: p.nom, ville: p.ville, metier: p.metier,
    lien_desinscription: lienDesinscription(p.jeton), lien_offre: `${SITE}/produits/offre-lancement-artisan${p.ville ? `?ville=${encodeURIComponent(p.ville)}` : ""}`, lien_demo: `${SITE}/demo`,
    lien_bitag: `${SITE}/produits/carte-bi-tag`, lien_presentoir: `${SITE}/produits/presentoir-avis`,
    lien_pro: `${SITE}/pro/${({ coiffure: "coiffeur", coiffeur: "coiffeur", garage: "garage", mecanique: "garage", restaurant: "resto", resto: "resto" } as Record<string, string>)[p.metier.toLowerCase()] ?? "artisan"}${p.ville ? `?ville=${encodeURIComponent(p.ville)}` : ""}`,
  };
  return texte.replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k) => (k in v ? v[k] : m)).replace(/ ,/g, ",").replace(/[ \t]+\n/g, "\n");
}

/** Emails de campagne deja envoyes aujourd'hui (heure de Paris approchee par le jour UTC). */
export async function envoyesAujourdhui(businessId: string) {
  const debut = new Date(); debut.setHours(0, 0, 0, 0);
  return db.prospectAction.count({ where: { type: "email_campagne", createdAt: { gte: debut }, prospect: { businessId } } });
}

/** Prospects eligibles : statut « a contacter », un email, jamais demarches par campagne. */
export function eligibles(businessId: string, f: { metier?: string; ville?: string }, n: number) {
  return db.prospect.findMany({
    where: { businessId, statut: "a_contacter", archive: false, email: { contains: "@" }, envois: 0,
      ...(f.metier ? { metier: f.metier } : {}), ...(f.ville ? { ville: f.ville } : {}) },
    orderBy: { createdAt: "asc" }, take: n,
  });
}

/** Envoie la campagne (dans la limite du jour) ; chaque envoi est note dans l'historique du prospect. */
export async function envoyerCampagne(businessId: string, cle: string, f: { metier?: string; ville?: string }, demande: number) {
  if (!smtpPret()) return { error: "Boîte d'envoi non configurée (PROSPECTION_SMTP_URL et PROSPECTION_FROM)." };
  const modele = await db.modeleEmail.findUnique({ where: { businessId_cle: { businessId, cle } } });
  if (!modele) return { error: "Modèle introuvable." };
  if (!modele.corps.includes("{{lien_desinscription}}")) return { error: "Le modèle doit contenir {{lien_desinscription}}." };
  const reste = LIMITE_JOUR - (await envoyesAujourdhui(businessId));
  if (reste <= 0) return { error: `Limite de ${LIMITE_JOUR} envois atteinte aujourd'hui : reprenez demain.` };
  const cibles = await eligibles(businessId, f, Math.min(reste, Math.max(1, demande)));
  if (!cibles.length) return { error: "Aucun prospect à contacter avec ce filtre (statut « À contacter », email renseigné, jamais écrit)." };
  const transport = nodemailer.createTransport(process.env.PROSPECTION_SMTP_URL!.trim());
  let ok = 0; const echecs: string[] = [];
  for (const p of cibles) {
    const lien = lienDesinscription(p.jeton);
    try {
      await transport.sendMail({
        from: process.env.PROSPECTION_FROM!.trim(), to: p.email, subject: remplir(modele.objet, p), text: remplir(modele.corps, p), html: htmlCampagne(remplir(modele.corps, p)),
        headers: { "List-Unsubscribe": `<${lien}/un-clic>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
      });
      await db.$transaction([
        db.prospect.update({ where: { id: p.id }, data: { statut: "contacte", envois: { increment: 1 }, dernierEnvoi: new Date(),
          prochaineAction: new Date(Date.now() + 5 * 86400_000) } }),
        db.prospectAction.create({ data: { prospectId: p.id, type: "email_campagne", resume: `Campagne « ${cle} » : ${remplir(modele.objet, p)}` } }),
      ]);
      ok++;
      await new Promise((r) => setTimeout(r, 1500));            // pas de rafale : un envoi toutes les 1,5 s
    } catch (e) {
      echecs.push(`${p.entreprise || p.email} : ${(e as Error).message.slice(0, 80)}`);
      await db.prospectAction.create({ data: { prospectId: p.id, type: "echec_envoi", resume: (e as Error).message.slice(0, 300) } }).catch(() => null);
    }
  }
  return { success: `${ok} email(s) envoyé(s)${echecs.length ? `, ${echecs.length} échec(s) : ${echecs.slice(0, 3).join(" ; ")}` : ""}.` };
}

/** Desinscription : statut « ne plus contacter », definitif (les campagnes ne prennent que « a contacter »). */
export async function desinscrire(jeton: string) {
  const p = await db.prospect.findUnique({ where: { jeton } });
  if (!p) return false;
  if (p.statut !== "stop") {
    await db.$transaction([
      db.prospect.update({ where: { id: p.id }, data: { statut: "stop", prochaineAction: null } }),
      db.prospectAction.create({ data: { prospectId: p.id, type: "note", resume: "Désinscription par le lien de l'email : ne plus contacter." } }),
    ]);
  }
  return true;
}

/** Sante des campagnes sur 30 jours : envois, desinscriptions, echecs d'envoi -> alerte si la reputation se degrade. */
export async function sante(businessId: string) {
  const depuis = new Date(Date.now() - 30 * 86400_000);
  const compte = (type: string, contient?: string) => db.prospectAction.count({ where: { type, createdAt: { gte: depuis }, prospect: { businessId },
    ...(contient ? { resume: { contains: contient } } : {}) } });
  const [envois, desinscrits, echecs] = await Promise.all([compte("email_campagne"), compte("note", "Désinscription"), compte("echec_envoi")]);
  const taux = (n: number) => (envois ? (n * 100) / envois : 0);
  const alerte = envois >= 20 && (taux(desinscrits) > 5 || taux(echecs) > 5);
  return { envois, desinscrits, echecs, tauxDesinscription: taux(desinscrits), tauxEchec: taux(echecs), alerte };
}

/** Version HTML d'un email de campagne : le texte tel quel (liens cliquables) + la signature SHW3D (logo). */
export function htmlCampagne(texte: string): string {
  const esc = texte.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1">$1</a>').replace(/\n/g, "<br>");
  return `<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.6;color:#18181b;max-width:600px">${esc}`
    + `<br><br><a href="https://shw3d.pro"><img src="https://shw3d.pro/brand/email/logo.png" width="150" alt="SHW3D" style="border:0;width:150px;height:auto"></a></div>`;
}
