"use server";
import { revalidatePath } from "next/cache";
import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";

const recent = () => new Date(Date.now() - 15 * 60_000);

export async function autoriserPoste(fd: FormData) {
  await requireBusiness();
  await db.atelierPoste.updateMany({ where: { id: String(fd.get("id")), autoriseLe: null, creeLe: { gte: recent() } }, data: { autoriseLe: new Date() } });
  revalidatePath("/dashboard/ateliers");
}

export async function retirerPoste(fd: FormData) {
  await requireBusiness();
  await db.atelierPoste.deleteMany({ where: { id: String(fd.get("id")) } });
  revalidatePath("/dashboard/ateliers");
}
