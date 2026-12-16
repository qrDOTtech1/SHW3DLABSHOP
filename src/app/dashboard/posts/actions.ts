"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";
import { appUrl } from "@/lib/stripe";
import { estFiche, imageValide, lienBouton, lireDateLocaleParis, lirePlanPosts, planifier, verifierTexte } from "@/lib/posts-google";
import { publierPost } from "@/lib/posts-google-serveur";

const champ = (fd: FormData, k: string, max = 2000) => String(fd.get(k) ?? "").trim().slice(0, max);
const TYPES_IMAGE = ["image/png", "image/jpeg", "image/webp"];

async function monPost(id: string) {
  const ctx = await requireBusiness();
  const p = await db.postGoogle.findFirst({ where: { id, businessId: ctx.business.id } });
  if (!p) throw new Error("Post introuvable");
  return p;
}

/** Image : fichier téléversé (stocké en base) > lien saisi (chemin /medias/... complété avec l'adresse du site). */
async function lireImage(fd: FormData): Promise<{ url: string | null } | { error: string }> {
  const f = fd.get("imageFichier");
  if (f instanceof File && f.size > 0) {
    if (f.size > 5_000_000) return { error: "Image trop lourde (5 Mo maximum)." };
    if (!TYPES_IMAGE.includes(f.type)) return { error: "Image : JPG, PNG ou WebP (Google refuse vidéos et GIF)." };
    const u = await db.upload.create({ data: { mime: f.type, nom: `post-google/${f.name}`.slice(0, 120), data: Buffer.from(await f.arrayBuffer()) } });
    return { url: appUrl(`/api/posts-image/${u.id}`) };
  }
  let url = champ(fd, "imageUrl", 500);
  if (!url) return { url: null };
  if (url.startsWith("/")) url = appUrl(url);
  if (!imageValide(url)) return { error: "L'image doit être une adresse complète en https (NEXT_PUBLIC_APP_URL doit être en https pour un chemin /medias/...)." };
  return { url };
}

export type EtatForm = { error?: string } | undefined;

/** Création ou modification d'un post (seuls les posts non publiés sont modifiables). */
export async function enregistrerPost(_prev: EtatForm, fd: FormData): Promise<EtatForm> {
  const ctx = await requireBusiness();
  const id = champ(fd, "id", 60);
  const fiche = champ(fd, "fiche", 20);
  if (!estFiche(fiche)) return { error: "Choisissez une fiche." };
  const texte = String(fd.get("texte") ?? "").replace(/\r\n?/g, "\n").trim();
  const v = verifierTexte(texte);
  if (v.erreur) return { error: v.erreur };
  const lienBrut = champ(fd, "lienCta", 500);
  const lienCta = lienBrut ? lienBouton(lienBrut) : null;
  if (lienBrut && !lienCta) return { error: "Le lien du bouton doit commencer par https:// (une adresse email reste dans le texte)." };
  const publierLe = lireDateLocaleParis(champ(fd, "publierLe", 30));
  if (!publierLe) return { error: "Date de publication invalide." };
  const img = await lireImage(fd);
  if ("error" in img) return { error: img.error };
  const imageUrl = img.url;

  if (id) {
    const p = await monPost(id);
    if (p.statut === "publie" || p.statut === "envoi") return { error: "Ce post est déjà publié ou en cours d'envoi." };
    await db.postGoogle.update({ where: { id }, data: { fiche, texte, lienCta, imageUrl, publierLe, statut: p.statut === "annule" ? "annule" : "programme", erreur: p.statut === "annule" ? p.erreur : null } });
  } else {
    await db.postGoogle.create({ data: { businessId: ctx.business.id, fiche, texte, lienCta, imageUrl, publierLe } });
  }
  revalidatePath("/dashboard/posts");
  redirect("/dashboard/posts");
}

export type EtatImport = { error?: string; ok?: string } | undefined;

/** Import du plan de posts (markdown collé ou fichier .md) : un mardi 08:00 Paris par semaine, à partir de mardi prochain. */
export async function importerPlan(_prev: EtatImport, fd: FormData): Promise<EtatImport> {
  const ctx = await requireBusiness();
  const f = fd.get("fichier");
  let md = String(fd.get("markdown") ?? "");
  if (f instanceof File && f.size > 0) {
    if (f.size > 1_000_000) return { error: "Fichier trop lourd." };
    md = await f.text();
  }
  if (!md.trim()) return { error: "Collez le plan ou choisissez le fichier POSTS_GOOGLE_BUSINESS.md." };
  const posts = lirePlanPosts(md);
  if (!posts.length) return { error: "Aucun post trouvé : le plan doit contenir des sections « ## Semaine N » et « ### Fiche … » avec le texte en citation (>)." };
  const trop = posts.find((p) => verifierTexte(p.texte).erreur);
  if (trop) return { error: `Semaine ${trop.semaine} : ${verifierTexte(trop.texte).erreur}` };
  const plan = planifier(posts, new Date());
  await db.postGoogle.createMany({ data: plan.map((p) => ({
    businessId: ctx.business.id, fiche: p.fiche, texte: p.texte, lienCta: p.lienCta, imageUrl: null,
    publierLe: p.publierLe, statut: p.statut, erreur: p.erreur,
  })) });
  revalidatePath("/dashboard/posts");
  const annules = plan.filter((p) => p.statut === "annule").length;
  return { ok: `${plan.length} posts créés (${plan.length - annules} programmés le mardi à 8 h${annules ? `, ${annules} annulé${annules > 1 ? "s" : ""} : présentoir d'avis Google` : ""}). Ajoutez les photos recommandées avant la date de chaque post.` };
}

export async function annulerPost(fd: FormData) {
  const p = await monPost(champ(fd, "id", 60));
  if (p.statut === "programme" || p.statut === "echec") await db.postGoogle.update({ where: { id: p.id }, data: { statut: "annule" } });
  revalidatePath("/dashboard/posts");
}

/** Réactive un post annulé ou en échec (les fiches déjà publiées ne sont pas republiées). */
export async function reactiverPost(fd: FormData) {
  const p = await monPost(champ(fd, "id", 60));
  if (p.statut === "annule" || p.statut === "echec") await db.postGoogle.update({ where: { id: p.id }, data: { statut: "programme", erreur: null } });
  revalidatePath("/dashboard/posts");
}

export async function replanifierPost(fd: FormData) {
  const p = await monPost(champ(fd, "id", 60));
  const d = lireDateLocaleParis(champ(fd, "publierLe", 30));
  if (d && p.statut !== "publie" && p.statut !== "envoi") await db.postGoogle.update({ where: { id: p.id }, data: { publierLe: d } });
  revalidatePath("/dashboard/posts");
}

export async function publierMaintenant(fd: FormData) {
  const p = await monPost(champ(fd, "id", 60));
  if (p.statut === "annule" || p.statut === "echec") await db.postGoogle.update({ where: { id: p.id }, data: { statut: "programme" } });
  await publierPost(p.id);
  revalidatePath("/dashboard/posts");
}
