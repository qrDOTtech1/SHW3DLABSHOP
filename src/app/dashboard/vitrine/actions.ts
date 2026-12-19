"use server";
import { revalidatePath } from "next/cache";
import { requireBusiness } from "@/lib/auth";
import { choisirPages, pagesActives } from "@/lib/vitrine/etat";
import { PAGES_VITRINE } from "@/lib/vitrine/routes";

/** « page » = une page à basculer, ou tout / rien. */
export async function basculer(fd: FormData) {
  const ctx = await requireBusiness(), page = String(fd.get("page")), avant: string[] = await pagesActives();
  const apres = page === "tout" ? [...PAGES_VITRINE] : page === "rien" ? [] : avant.includes(page) ? avant.filter((p) => p !== page) : [...avant, page];
  await choisirPages(apres, ctx.profile.full_name || ctx.user.email);
  revalidatePath("/dashboard/vitrine");
}
