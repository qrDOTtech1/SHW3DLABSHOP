"use server";
import { revalidatePath } from "next/cache";
import { requireBusiness } from "@/lib/auth";
import { creerLot, filtreAtelier } from "@/lib/cartes-admin";
import { db } from "@/lib/db";
import { CODE_CARTE, prenomProfil } from "@/lib/nfc-atelier";

/** Crée un lot de cartes offertes (1 à 200). */
export async function creerLotAction(_prev: unknown, fd: FormData) {
  const ctx = await requireBusiness();
  const n = Math.round(Number(fd.get("nombre")));
  if (!(n >= 1 && n <= 200)) return { error: "Entre 1 et 200 cartes par lot." };
  const r = await creerLot(ctx.business.id, n, String(fd.get("nom") ?? ""));
  revalidatePath("/dashboard/cartes");
  return { success: `${r.crees} carte(s) créée(s) dans le lot « ${r.lot} ».`, lot: r.lot };
}

/**
 * Atelier NFC : note qu'une puce a été écrite puis relue identique (« ecrite-verifiee »),
 * ou qu'une puce déjà présente a été relue et contient bien cette carte (« verifiee »).
 * « par » = prénom du profil connecté (Steven, Hugo…).
 */
export async function enregistrerPuce(code: string, etat: "ecrite-verifiee" | "verifiee")
  : Promise<{ ok: true; le: string; par: string | null } | { error: string }> {
  const ctx = await requireBusiness();
  if (!CODE_CARTE.test(code)) return { error: "Code de carte invalide." };
  const l = await db.shortLink.findFirst({ where: { AND: [await filtreAtelier(ctx.business.id), { code }] }, select: { id: true, puceEcritePar: true, puceEcriteLe: true } });
  if (!l) return { error: "Carte introuvable dans cet atelier." };
  const maintenant = new Date();
  const par = prenomProfil(ctx.profile.full_name, ctx.profile.email);
  await db.shortLink.update({ where: { id: l.id }, data: etat === "ecrite-verifiee"
    ? { puceEcriteLe: maintenant, puceEcritePar: par, puceVerifieeLe: maintenant }
    : { puceVerifieeLe: maintenant, ...(l.puceEcriteLe ? {} : { puceEcriteLe: maintenant }) } });
  revalidatePath("/dashboard/cartes");
  return { ok: true, le: maintenant.toISOString(), par: etat === "ecrite-verifiee" ? par : l.puceEcritePar };
}
