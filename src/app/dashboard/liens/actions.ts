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
