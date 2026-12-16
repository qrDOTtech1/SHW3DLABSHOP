"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";
import { estFrequence, lignes, lireTags, RAYON_MAX_KM, REGLES_RECOMMANDEES } from "@/lib/collecte";
import { lancerRegle } from "@/lib/collecte-serveur";

const champ = (fd: FormData, k: string, max = 300) => String(fd.get(k) ?? "").trim().slice(0, max);
const CHEMIN = "/dashboard/prospection/sources";

async function mienne(id: string) {
  const ctx = await requireBusiness();
  const r = await db.regleCollecte.findFirst({ where: { id, businessId: ctx.business.id } });
  if (!r) throw new Error("Règle introuvable");
  return r;
}

export type EtatForm = { error?: string } | null;

export async function enregistrerRegle(_prev: EtatForm, fd: FormData): Promise<EtatForm> {
  const ctx = await requireBusiness();
  const id = champ(fd, "id");
  const tags = lireTags(champ(fd, "tags", 3000));
  const zoneType = champ(fd, "zoneType") === "rayon" ? "rayon" : "villes";
  const villes = lignes(champ(fd, "villes", 5000)).slice(0, 50);
  const centre = champ(fd, "centre");
  const rayon = Math.round(Number(champ(fd, "rayonKm").replace(",", ".")));
  const frequence = champ(fd, "frequence");
  const data = {
    nom: champ(fd, "nom", 120), metier: champ(fd, "metier", 120), tags: tags.map((t) => `${t.cle}=${t.valeur}`).join("\n"),
    zoneType, villes: villes.join("\n"), centre, rayonKm: zoneType === "rayon" ? rayon : null,
    frequence: estFrequence(frequence) ? frequence : "hebdomadaire", enrichirEmails: fd.get("enrichirEmails") === "on",
  };
  if (!data.nom) return { error: "Donnez un nom à la règle." };
  if (!data.metier) return { error: "Indiquez le métier (il sera noté sur chaque prospect)." };
  if (!tags.length) return { error: "Ajoutez au moins un filtre OSM au format cle=valeur (ex. shop=hairdresser)." };
  if (zoneType === "villes" && !villes.length) return { error: "Indiquez au moins une ville (une par ligne)." };
  if (zoneType === "rayon" && (!centre || !(rayon >= 1 && rayon <= RAYON_MAX_KM))) return { error: `Indiquez une adresse de centre et un rayon de 1 à ${RAYON_MAX_KM} km.` };
  if (id) { await mienne(id); await db.regleCollecte.update({ where: { id }, data }); }
  else await db.regleCollecte.create({ data: { ...data, businessId: ctx.business.id } });
  revalidatePath(CHEMIN);
  redirect(CHEMIN);
}

export async function basculerRegle(fd: FormData) {
  const r = await mienne(String(fd.get("id")));
  await db.regleCollecte.update({ where: { id: r.id }, data: { active: !r.active } });
  revalidatePath(CHEMIN);
}

/** Supprime la règle ; les prospects collectés restent (regleId remis à vide). */
export async function supprimerRegle(fd: FormData) {
  const r = await mienne(String(fd.get("id")));
  await db.regleCollecte.delete({ where: { id: r.id } });
  revalidatePath(CHEMIN);
}

export type EtatLancer = { error?: string; success?: string } | null;

export async function lancerMaintenant(_prev: EtatLancer, fd: FormData): Promise<EtatLancer> {
  const r = await mienne(String(fd.get("id")));
  const res = await lancerRegle(r);
  revalidatePath(CHEMIN);
  revalidatePath("/dashboard/prospection");
  const etape = res.nbEtapes > 1 ? `${res.ville || "Zone"} (ville ${res.etape}/${res.nbEtapes}${res.finCycle ? ", cycle terminé" : ""}) : ` : "";
  const bilan = `${etape}${res.ajouts} ajouté(s), ${res.majs} mis à jour, ${res.archives} archivé(s), ${res.emails} email(s) trouvé(s).`;
  return res.erreur ? { error: `${bilan} Erreur : ${res.erreur}` } : { success: bilan };
}

/** Crée d'un clic les règles recommandées absentes (vague 1 active, vague 2 en pause). */
export async function creerReglesRecommandees() {
  const ctx = await requireBusiness();
  const deja = new Set((await db.regleCollecte.findMany({ where: { businessId: ctx.business.id }, select: { nom: true } })).map((r) => r.nom));
  for (const r of REGLES_RECOMMANDEES) {
    if (deja.has(r.nom)) continue;
    await db.regleCollecte.create({ data: { businessId: ctx.business.id, nom: r.nom, metier: r.metier, tags: r.tags, zoneType: "villes",
      villes: r.villes, centre: "", frequence: r.frequence, active: r.active, enrichirEmails: true } });
  }
  revalidatePath(CHEMIN);
}
