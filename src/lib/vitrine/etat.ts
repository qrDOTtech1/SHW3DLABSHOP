import "server-only";
import { existsSync } from "node:fs";
import path from "node:path";
import { db } from "@/lib/db";
import { SHOP_SLUG } from "@/lib/seo";
import { cleCreer, estCleCreer, estPage, frein, PAGES_VITRINE, type EtatVitrine, type PageVitrine } from "@/lib/vitrine/routes";

const ID = "vitrine";

/** Tous les interrupteurs allumés : pages, et « creer:<code> » pour le nouveau configurateur. Base injoignable : l'erreur remonte, le middleware garde le dernier état connu. */
export async function interrupteurs(): Promise<string[]> {
  if (frein()) return [];
  const r = await db.vitrineReglages.findUnique({ where: { id: ID } });
  return (r?.pages ?? []).filter((x) => estPage(x) || estCleCreer(x));
}
/** Pages passées à la nouvelle vitrine. */
export async function pagesActives(): Promise<PageVitrine[]> { return (await interrupteurs()).filter(estPage); }

/** La page « creer » est-elle construite ? Sinon l'ancien parcours garde la main, quels que soient les interrupteurs. */
export const creerConstruit = () => existsSync(path.join(process.cwd(), "vitrine", "pages", "creer.html"));
/** Produits en vente qui ont un code, dans l'ordre du catalogue. */
export const produitsCreer = () => db.service.findMany({ where: { isActive: true, code: { not: null }, business: { slug: SHOP_SLUG } }, orderBy: { createdAt: "asc" }, select: { id: true, code: true, name: true } });
export async function etatVitrine(): Promise<EtatVitrine> {
  const [pages, ps] = await Promise.all([interrupteurs(), produitsCreer()]);
  return { pages, produits: Object.fromEntries(ps.map((p) => [p.id, p.code!])), pret: creerConstruit() && !frein() };
}
/** Ce produit s'ouvre-t-il dans le nouveau configurateur ? Pour écrire les liens ; en cas de panne, l'ancien lien, que le middleware sait renvoyer. */
export async function allumes(essai = false): Promise<(code: string | null | undefined) => boolean> {
  if (frein() || !creerConstruit()) return () => false;
  if (essai) return (c) => Boolean(c);
  const l = await interrupteurs().catch((): string[] => []);
  return (c) => Boolean(c) && l.includes(cleCreer(c!));
}

export async function choisirPages(pages: string[], par: string) {
  const p = [...PAGES_VITRINE.filter((x) => pages.includes(x)), ...new Set(pages.filter(estCleCreer))];
  await db.vitrineReglages.upsert({ where: { id: ID }, create: { id: ID, pages: p, modifiePar: par }, update: { pages: p, modifiePar: par } });
  return p;
}
