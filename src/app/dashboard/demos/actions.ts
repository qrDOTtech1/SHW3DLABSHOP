"use server";
import { revalidatePath } from "next/cache";
import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";
import { noterRebond, reglagesDemo, retirerDemo } from "@/lib/demo-site/serveur";

const CHEMIN = "/dashboard/demos";

async function mienne(fd: FormData) {
  const ctx = await requireBusiness();
  const d = await db.demoSite.findFirst({ where: { id: String(fd.get("id")), businessId: ctx.business.id } });
  if (!d) throw new Error("Démo introuvable");
  return d;
}

export async function basculerRecherche() {
  const ctx = await requireBusiness();
  const g = await reglagesDemo(ctx.business.id);
  await db.demoReglages.update({ where: { businessId: ctx.business.id }, data: { actif: !g.actif } });
  revalidatePath(CHEMIN);
}

/** Reprise après l'arrêt automatique : les incidents passés ne comptent plus. */
export async function reprendreEnvois() {
  const ctx = await requireBusiness();
  await db.demoReglages.updateMany({ where: { businessId: ctx.business.id }, data: { arretLe: null, arretMotif: null, repriseLe: new Date() } });
  revalidatePath(CHEMIN);
}

export async function validerDemo(fd: FormData) {
  const d = await mienne(fd);
  await db.demoSite.updateMany({ where: { id: d.id, statut: "trouve" }, data: { statut: "pret", valideLe: new Date(), valideManuel: true } });
  revalidatePath(CHEMIN);
}

export async function ecarterDemo(fd: FormData) {
  const d = await mienne(fd);
  await db.demoSite.updateMany({ where: { id: d.id, statut: { notIn: ["retire", "expire"] } }, data: { statut: "ecarte", motif: "Écarté par l'atelier" } });
  revalidatePath(CHEMIN);
}

/** Réponse reçue par email : plus de relance. */
export async function noterReponse(fd: FormData) {
  const d = await mienne(fd);
  await db.demoSite.updateMany({ where: { id: d.id, reponseLe: null }, data: { reponseLe: new Date() } });
  revalidatePath(CHEMIN);
}

export async function noterRefus(fd: FormData) {
  await retirerDemo((await mienne(fd)).jeton);
  revalidatePath(CHEMIN);
}

export async function signalerRebond(fd: FormData) {
  const d = await mienne(fd);
  if (d.statut === "envoye" || d.statut === "vu") await noterRebond(d.id);
  revalidatePath(CHEMIN);
}
