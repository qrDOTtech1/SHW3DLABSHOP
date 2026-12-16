import { db } from "@/lib/db";
import { sendEmail } from "@/lib/mailer";
import { publierGoogle } from "@/lib/buffer";
import { boutonPourLien, FICHES, type Fiche } from "@/lib/posts-google";

const MAX_PAR_PASSAGE = 4;

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

const canal = (f: "idf" | "vannes") => (f === "idf" ? process.env.BUFFER_CHANNEL_IDF : process.env.BUFFER_CHANNEL_VANNES)?.trim() || null;
const fichesDe = (f: string): ("idf" | "vannes")[] => (f === "les_deux" ? ["idf", "vannes"] : f === "vannes" ? ["vannes"] : ["idf"]);

type Post = { id: string; businessId: string; fiche: string; texte: string; lienCta: string | null; imageUrl: string | null; bufferIds: unknown };

/** Email de secours : le texte prêt à coller, l'image et la fiche où publier. */
async function emailSecours(p: Post, fiches: ("idf" | "vannes")[], raison: string) {
  const to = process.env.ADMIN_EMAIL?.trim();
  if (!to) { console.error(`[posts-google] ADMIN_EMAIL absente : post ${p.id} non transmis (${raison})`); return; }
  const noms = fiches.map((f) => FICHES[f]).join(" et ");
  const html = `
    <p>Ce post Google Business n'a pas pu être publié automatiquement (${esc(raison)}).</p>
    <p><strong>Fiche à utiliser :</strong> ${esc(noms)}<br>Sur la fiche : « Ajouter une mise à jour », coller le texte, joindre l'image, publier.</p>
    <pre style="white-space:pre-wrap;font-family:inherit;background:#f4f4f5;padding:12px;border-radius:8px">${esc(p.texte)}</pre>
    ${p.lienCta ? `<p><strong>Bouton :</strong> <a href="${esc(p.lienCta)}">${esc(p.lienCta)}</a></p>` : "<p>Pas de bouton.</p>"}
    ${p.imageUrl ? `<p><strong>Image :</strong> <a href="${esc(p.imageUrl)}">${esc(p.imageUrl)}</a></p>` : "<p>Pas d'image.</p>"}`;
  await sendEmail({ type: "post_google", to, subject: `Post Google à publier à la main : ${noms}`, html, businessId: p.businessId });
}

/**
 * Publie un post. Idempotent : le post est d'abord « réservé » (programme → envoi) par une mise à jour
 * conditionnelle ; un second appel concurrent ne trouve plus rien à réserver et s'arrête.
 */
export async function publierPost(id: string, maintenant = new Date()): Promise<"publie" | "echec" | "ignore"> {
  const reserve = await db.postGoogle.updateMany({ where: { id, statut: "programme" }, data: { statut: "envoi" } });
  if (reserve.count !== 1) return "ignore";
  const p = await db.postGoogle.findUniqueOrThrow({ where: { id } });
  const fiches = fichesDe(p.fiche);
  const deja = (p.bufferIds && typeof p.bufferIds === "object" ? p.bufferIds : {}) as Record<string, string>;
  const ids: Record<string, string> = { ...deja };
  const erreurs: string[] = [];
  const aRecopier: ("idf" | "vannes")[] = [];

  if (!process.env.BUFFER_API_KEY?.trim()) {
    await emailSecours(p, fiches, "BUFFER_API_KEY absente");
    await db.postGoogle.update({ where: { id }, data: { statut: "echec", erreur: "BUFFER_API_KEY absente : texte envoyé par email pour publication à la main." } });
    return "echec";
  }

  for (const f of fiches) {
    if (ids[f]) continue;                                   // déjà publié sur cette fiche (nouvel essai partiel)
    const channelId = canal(f);
    if (!channelId) { erreurs.push(`${FICHES[f]} : ${f === "idf" ? "BUFFER_CHANNEL_IDF" : "BUFFER_CHANNEL_VANNES"} absente`); aRecopier.push(f); continue; }
    try {
      ids[f] = await publierGoogle({
        channelId, texte: p.texte, imageUrl: p.imageUrl, lien: p.lienCta,
        bouton: p.lienCta ? boutonPourLien(p.lienCta) : "none",
      });
    } catch (e) {
      erreurs.push(`${FICHES[f]} : ${e instanceof Error ? e.message : String(e)}`.slice(0, 400));
      aRecopier.push(f);
    }
  }

  if (erreurs.length) {
    await db.postGoogle.update({ where: { id }, data: { statut: "echec", bufferIds: ids, erreur: `${erreurs.join(" | ")} — texte envoyé par email.`.slice(0, 1000) } });
    await emailSecours(p, aRecopier, erreurs.join(" ; "));
    return "echec";
  }
  await db.postGoogle.update({ where: { id }, data: { statut: "publie", bufferIds: ids, erreur: null, publieLe: maintenant } });
  return "publie";
}

/** Cron horaire : posts dus (publierLe ≤ maintenant, programmés), 4 au plus par passage. */
export async function publierPostsDus(maintenant = new Date()) {
  const dus = await db.postGoogle.findMany({
    where: { statut: "programme", publierLe: { lte: maintenant } },
    orderBy: { publierLe: "asc" }, take: MAX_PAR_PASSAGE, select: { id: true },
  });
  const res = { publies: 0, echecs: 0 };
  for (const d of dus) {
    const r = await publierPost(d.id, maintenant).catch(async (e) => {
      console.error("[posts-google]", d.id, e);
      await db.postGoogle.updateMany({ where: { id: d.id, statut: "envoi" }, data: { statut: "echec", erreur: String(e instanceof Error ? e.message : e).slice(0, 500) } });
      return "echec" as const;
    });
    if (r === "publie") res.publies++;
    else if (r === "echec") res.echecs++;
  }
  return res;
}

export type { Fiche };
