"use server";
import { revalidatePath } from "next/cache";
import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";
import { envoyerCampagne } from "@/lib/campagne";

export async function enregistrerModele(fd: FormData) {
  const ctx = await requireBusiness();
  const cle = String(fd.get("cle") ?? "").trim().toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 30);
  const objet = String(fd.get("objet") ?? "").trim().slice(0, 200), corps = String(fd.get("corps") ?? "").slice(0, 5000);
  if (!cle || !objet || !corps) return;
  await db.modeleEmail.upsert({ where: { businessId_cle: { businessId: ctx.business.id, cle } },
    create: { businessId: ctx.business.id, cle, objet, corps }, update: { objet, corps } });
  revalidatePath("/dashboard/prospection/campagne");
}

export async function supprimerModele(fd: FormData) {
  const ctx = await requireBusiness();
  await db.modeleEmail.deleteMany({ where: { businessId: ctx.business.id, cle: String(fd.get("cle")) } });
  revalidatePath("/dashboard/prospection/campagne");
}

export async function lancerCampagne(_prev: unknown, fd: FormData) {
  const ctx = await requireBusiness();
  const r = await envoyerCampagne(ctx.business.id, String(fd.get("cle") ?? ""),
    { metier: String(fd.get("metier") ?? "") || undefined, ville: String(fd.get("ville") ?? "") || undefined }, Number(fd.get("nombre")) || 0);
  revalidatePath("/dashboard/prospection");
  revalidatePath("/dashboard/prospection/campagne");
  return r;
}
