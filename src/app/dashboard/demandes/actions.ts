"use server";
import { revalidatePath } from "next/cache";
import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";

export async function basculerTraitee(fd: FormData) {
  await requireBusiness();
  const d = await db.demande.findUnique({ where: { id: String(fd.get("id")) }, select: { id: true, traiteeLe: true } });
  if (d) await db.demande.update({ where: { id: d.id }, data: { traiteeLe: d.traiteeLe ? null : new Date() } });
  revalidatePath("/dashboard/demandes");
}
