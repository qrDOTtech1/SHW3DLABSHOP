import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { posteAutorise } from "@/lib/nfc-render";
import { serializeOrder, shopBusiness } from "@/lib/atelier-api";

export const dynamic = "force-dynamic";

const ETATS: Record<string, string> = {
  recue: "pending", en_fabrication: "confirmed", prete: "completed", annulee: "cancelled", retournee: "no_show",
};

const schema = z.object({
  etats: z.array(z.enum(["recue", "en_fabrication", "prete", "annulee", "retournee"])).default(["recue", "en_fabrication"]),
  limite: z.number().int().min(1).max(200).default(100),
});

/** 3DLAB (poste de Steven ou de Hugo) : commandes de la boutique à fabriquer. */
export async function POST(request: Request) {
  if (!(await posteAutorise(request))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const shop = await shopBusiness();
  if (!shop) return NextResponse.json({ commandes: [] });
  const ids = await db.booking.findMany({
    where: { businessId: shop.id, status: { in: parsed.data.etats.map((e) => ETATS[e]) as never } },
    orderBy: { createdAt: "asc" }, take: parsed.data.limite, select: { id: true },
  });
  const commandes = (await Promise.all(ids.map((x) => serializeOrder(x.id)))).filter(Boolean);
  return NextResponse.json({ commandes });
}
