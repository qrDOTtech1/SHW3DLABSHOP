"use server";
import { revalidatePath } from "next/cache";
import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";

/** Change la destination d'un lien court (QR / puce) : rien à réimprimer ni à reprogrammer. */
export async function changerDestination(fd: FormData) {
  const ctx = await requireBusiness();
  const id = String(fd.get("id")), url = String(fd.get("url") ?? "").trim();
  if (!/^https?:\/\/\S{3,}$/.test(url) || url.length > 500) return;
  const l = await db.shortLink.findUnique({ where: { id } });
  if (!l) return;
  if (l.bookingId) {
    const b = await db.booking.findFirst({ where: { id: l.bookingId, businessId: ctx.business.id }, select: { id: true } });
    if (!b) return;
  }
  await db.shortLink.update({ where: { id }, data: { url } });
  if (l.bookingId) revalidatePath(`/dashboard/bookings/${l.bookingId}`);
}

/** Prolonge la période où le client peut modifier sa carte de contact (abonnement payé à part). */
export async function prolongerCarte(fd: FormData) {
  const ctx = await requireBusiness();
  const id = String(fd.get("id")), mois = Math.max(1, Math.min(36, Number(fd.get("mois")) || 1));
  const l = await db.shortLink.findUnique({ where: { id } });
  if (!l?.bookingId) return;
  const b = await db.booking.findFirst({ where: { id: l.bookingId, businessId: ctx.business.id }, select: { id: true } });
  if (!b) return;
  const depart = l.modifiableJusquau && l.modifiableJusquau > new Date() ? l.modifiableJusquau : new Date();
  await db.shortLink.update({ where: { id }, data: { modifiableJusquau: new Date(depart.getTime() + mois * 30.44 * 86400_000) } });
  revalidatePath(`/dashboard/bookings/${l.bookingId}`);
}

/** L'atelier configure (ou corrige) la carte de contact d'un client : service gratuit, sans limite de date. */
export async function adminModifierCarte(_prev: unknown, fd: FormData) {
  const ctx = await requireBusiness();
  const id = String(fd.get("id"));
  const l = await db.shortLink.findUnique({ where: { id } });
  if (!l?.bookingId || !(await db.booking.findFirst({ where: { id: l.bookingId, businessId: ctx.business.id }, select: { id: true } }))) return { error: "Carte introuvable." };
  const { enregistrerCarte } = await import("@/lib/carte-edition");
  const r = await enregistrerCarte(l, fd);
  if (r.error) return r;
  revalidatePath(`/dashboard/bookings/${l.bookingId}`);
  return { success: "Carte enregistrée : elle est en ligne." };
}
