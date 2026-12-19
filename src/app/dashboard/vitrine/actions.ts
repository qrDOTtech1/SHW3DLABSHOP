"use server";
import { revalidatePath } from "next/cache";
import { requireBusiness } from "@/lib/auth";
import { choisirPages, interrupteurs, produitsCreer } from "@/lib/vitrine/etat";
import { cleCreer, estCleCreer, PAGES_VITRINE } from "@/lib/vitrine/routes";

/** « page » = une page ou un produit (creer:<code>) à basculer, tout / rien, creer:tous / creer:aucun. */
export async function basculer(fd: FormData) {
  const ctx = await requireBusiness(), page = String(fd.get("page")), avant = await interrupteurs();
  const apres = page === "tout" ? [...PAGES_VITRINE, ...avant.filter(estCleCreer)]                        // les produits gardent leur propre interrupteur
    : page === "rien" ? []                                                                                // tout l'ancien site, configurateur compris
    : page === "creer:tous" ? [...avant, ...(await produitsCreer()).map((p) => cleCreer(p.code!))]
    : page === "creer:aucun" ? avant.filter((p) => !estCleCreer(p))
    : avant.includes(page) ? avant.filter((p) => p !== page) : [...avant, page];
  await choisirPages(apres, ctx.profile.full_name || ctx.user.email);
  revalidatePath("/dashboard/vitrine");
}
