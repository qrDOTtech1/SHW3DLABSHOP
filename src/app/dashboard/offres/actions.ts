"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";

const schema = z.object({
  id: z.string().uuid().optional().or(z.literal("")),
  label: z.string().trim().min(3, "Libellé trop court").max(80),
  kind: z.enum(["quantite", "cadeau"]),
  service_id: z.string().uuid().optional().or(z.literal("")),
  min_quantity: z.coerce.number().int().min(0).max(1000),
  min_total_euros: z.coerce.number().min(0).max(10000),
  discount_percent: z.coerce.number().int().min(0).max(90),
  gift_label: z.string().trim().max(120).optional().or(z.literal("")),
});

export async function upsertOffer(_prev: unknown, fd: FormData) {
  const ctx = await requireBusiness();
  const p = schema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  const d = p.data;
  if (d.kind === "quantite" && !d.discount_percent) return { error: "Indique le pourcentage de remise." };
  if (d.kind === "cadeau" && !d.gift_label) return { error: "Indique le cadeau offert." };
  if (!d.min_quantity && !d.min_total_euros) return { error: "Indique une quantité ou un montant minimum." };
  if (d.service_id) {
    const s = await db.service.findFirst({ where: { id: d.service_id, businessId: ctx.business.id } });
    if (!s) return { error: "Produit inconnu." };
  }
  const data = {
    label: d.label, kind: d.kind, serviceId: d.service_id || null,
    minQuantity: d.min_quantity || null, minTotalCents: d.min_total_euros ? Math.round(d.min_total_euros * 100) : null,
    discountPercent: d.kind === "quantite" ? d.discount_percent : null, giftLabel: d.kind === "cadeau" ? d.gift_label || null : null,
  };
  if (d.id) await db.offer.updateMany({ where: { id: d.id, businessId: ctx.business.id }, data });
  else await db.offer.create({ data: { ...data, businessId: ctx.business.id } });
  revalidatePath("/dashboard/offres");
  return { success: "Offre enregistrée." };
}

export async function toggleOffer(fd: FormData) {
  const ctx = await requireBusiness();
  const o = await db.offer.findFirst({ where: { id: String(fd.get("id")), businessId: ctx.business.id } });
  if (o) await db.offer.update({ where: { id: o.id }, data: { isActive: !o.isActive } });
  revalidatePath("/dashboard/offres");
}

export async function deleteOffer(fd: FormData) {
  const ctx = await requireBusiness();
  await db.offer.deleteMany({ where: { id: String(fd.get("id")), businessId: ctx.business.id } });
  revalidatePath("/dashboard/offres");
}
