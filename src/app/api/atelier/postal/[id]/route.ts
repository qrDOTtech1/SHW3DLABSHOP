import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { posteAutorise } from "@/lib/nfc-render";
import { shopBusiness } from "@/lib/atelier-api";
import { marquerLotImprime } from "@/lib/postal-imprime";

export const dynamic = "force-dynamic";

const schema = z.object({ action: z.literal("imprime") });

/** 3DLAB : « imprimé » (même effet que le bouton « Marquer imprimé » de la page du lot). */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await posteAutorise(request))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  if (!schema.safeParse(await request.json().catch(() => null)).success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const shop = await shopBusiness();
  const lot = shop ? await db.lotCourrier.findFirst({ where: { id, businessId: shop.id } }) : null;
  if (!lot) return NextResponse.json({ error: "not found" }, { status: 404 });
  const maj = await marquerLotImprime(lot.id);
  return NextResponse.json({ lot: { id: maj.id, statut: maj.statut, imprime_le: maj.imprimeLe?.toISOString() ?? null } });
}
