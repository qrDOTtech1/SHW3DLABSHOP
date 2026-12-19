import "server-only";
import { db } from "@/lib/db";
import { estPage, frein, PAGES_VITRINE, type PageVitrine } from "@/lib/vitrine/routes";

const ID = "vitrine";

/** Pages passées à la nouvelle vitrine. Base injoignable : l'erreur remonte, le middleware garde le dernier état connu. */
export async function pagesActives(): Promise<PageVitrine[]> {
  if (frein()) return [];
  const r = await db.vitrineReglages.findUnique({ where: { id: ID } });
  return (r?.pages ?? []).filter(estPage);
}

export async function choisirPages(pages: string[], par: string) {
  const p = PAGES_VITRINE.filter((x) => pages.includes(x));
  await db.vitrineReglages.upsert({ where: { id: ID }, create: { id: ID, pages: p, modifiePar: par }, update: { pages: p, modifiePar: par } });
  return p;
}
