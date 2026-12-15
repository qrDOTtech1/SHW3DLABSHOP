"use server";
import { revalidatePath } from "next/cache";
import { requireBusiness } from "@/lib/auth";
import { creerLot } from "@/lib/cartes-admin";

/** Crée un lot de cartes offertes (1 à 200). */
export async function creerLotAction(_prev: unknown, fd: FormData) {
  const ctx = await requireBusiness();
  const n = Math.round(Number(fd.get("nombre")));
  if (!(n >= 1 && n <= 200)) return { error: "Entre 1 et 200 cartes par lot." };
  const r = await creerLot(ctx.business.id, n, String(fd.get("nom") ?? ""));
  revalidatePath("/dashboard/cartes");
  return { success: `${r.crees} carte(s) créée(s) dans le lot « ${r.lot} ».`, lot: r.lot };
}
