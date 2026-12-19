import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { posteAutorise } from "@/lib/nfc-render";
import { ATELIERS, serializeOrder, shopBusiness } from "@/lib/atelier-api";
import { ATELIER_AMS, amsRequis } from "@/lib/nfc-catalog";
import { changeOrderStatus, type OrderStatus } from "@/lib/orders";

export const dynamic = "force-dynamic";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("attribuer"), atelier: z.enum(ATELIERS) }),
  z.object({ action: z.literal("projet"), projet: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/) }),
  z.object({
    action: z.literal("statut"),
    statut: z.enum(["en_fabrication", "prete", "annulee", "retournee"]),
    suivi: z.string().max(120).optional(),
  }),
  z.object({ action: z.literal("photo"), image: z.string().max(3_000_000), legende: z.string().max(120).optional() }),
]);

const INTERNE: Record<string, OrderStatus> = {
  en_fabrication: "confirmed", prete: "completed", annulee: "cancelled", retournee: "no_show",
};

/** 3DLAB agit sur une commande : attribution à un atelier, projet Création 3D, statut (emails client), photo de fin. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await posteAutorise(request))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "invalid" }, { status: 400 });
  const shop = await shopBusiness();
  const order = shop ? await db.booking.findFirst({ where: { id, businessId: shop.id } }) : null;
  if (!shop || !order) return NextResponse.json({ error: "not found" }, { status: 404 });
  const d = parsed.data;

  if (d.action === "attribuer") {
    // une commande à couleurs « détails séparés » exige l'AMS : elle reste à l'atelier de Hugo, quel que soit le choix
    const cfg = (order.configJson ?? null) as Record<string, unknown> | null;
    const atelier = amsRequis(cfg) ? ATELIER_AMS : d.atelier;
    await db.booking.update({ where: { id }, data: { atelier, atelierSyncedAt: new Date() } });
  } else if (d.action === "projet") {
    await db.booking.update({ where: { id }, data: { atelierProjet: d.projet, atelierSyncedAt: new Date() } });
  } else if (d.action === "statut") {
    // « prête » depuis « reçue » : on passe d'abord en fabrication (le client reçoit les deux étapes)
    if (d.statut === "prete" && order.status === "pending") {
      await changeOrderStatus({ orderId: id, businessId: shop.id, status: "confirmed" });
    }
    const { ok, erreur } = await changeOrderStatus({ orderId: id, businessId: shop.id, status: INTERNE[d.statut], tracking: d.suivi });
    if (erreur) return NextResponse.json({ error: erreur }, { status: 409 });       // annulation refusée : payée à l'instant, ou Stripe injoignable
    if (!ok && d.suivi) await db.booking.update({ where: { id }, data: { trackingNumber: d.suivi } });
    if (!ok && !d.suivi) return NextResponse.json({ error: "transition impossible" }, { status: 409 });
  } else if (d.action === "photo") {
    const b = Buffer.from(d.image, "base64");
    const mime = b[0] === 0xff && b[1] === 0xd8 ? "image/jpeg" : b[0] === 0x89 && b[1] === 0x50 ? "image/png" : null;
    if (!mime) return NextResponse.json({ error: "JPEG ou PNG attendu" }, { status: 400 });
    const n = await db.bookingPhoto.count({ where: { bookingId: id } });
    if (n >= 12) return NextResponse.json({ error: "12 photos maximum" }, { status: 409 });
    await db.bookingPhoto.create({
      data: { businessId: shop.id, bookingId: id, customerId: order.customerId, kind: "after",
        caption: d.legende ?? "Photo de fin d'impression", mime, data: b },
    });
  }
  return NextResponse.json({ ok: true, commande: await serializeOrder(id) });
}
