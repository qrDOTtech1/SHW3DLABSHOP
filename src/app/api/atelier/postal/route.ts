import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { posteAutorise } from "@/lib/nfc-render";
import { shopBusiness } from "@/lib/atelier-api";
import { serialiserLots } from "@/lib/atelier-postal";
import { appUrl } from "@/lib/stripe";

export const dynamic = "force-dynamic";

const schema = z.object({
  statuts: z.array(z.enum(["preparation", "imprime", "distribue", "relance", "clos"])).default(["preparation", "imprime"]),
});

/** 3DLAB : tournées postales (lots de courrier) et leurs cartes offertes à imprimer, une par commerce. */
export async function POST(request: Request) {
  if (!(await posteAutorise(request))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const shop = await shopBusiness();
  if (!shop) return NextResponse.json({ lots: [] });
  const lots = await db.lotCourrier.findMany({
    where: { businessId: shop.id, statut: { in: parsed.data.statuts } }, orderBy: { creeLe: "desc" }, take: 50,
  });
  const prospects = lots.length ? await db.prospect.findMany({
    where: { lotCourrierId: { in: lots.map((l) => l.id) }, carteCode: { not: null } },
    select: { lotCourrierId: true, lotOrdre: true, entreprise: true, nom: true, metier: true, ville: true, carteCode: true },
  }) : [];
  const liens = await db.shortLink.findMany({
    where: { code: { in: prospects.map((p) => p.carteCode!) } }, select: { code: true, codeReclamation: true },
  });
  return NextResponse.json({ lots: serialiserLots(lots, prospects, new Map(liens.map((x) => [x.code, x.codeReclamation])), appUrl("")) });
}
