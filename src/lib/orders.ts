import "server-only";
import { db } from "@/lib/db";
import { appUrl } from "@/lib/stripe";
import { sendEmail } from "@/lib/mailer";
import { bookingCancelledEmail, orderStatusEmail } from "@/lib/emails";

/** Statuts internes (table bookings) : pending = reçue, confirmed = en fabrication, completed = prête/livrée. */
export type OrderStatus = "pending" | "confirmed" | "completed" | "cancelled" | "no_show";

export const ALLOWED_TRANSITIONS: Record<string, OrderStatus[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["completed", "no_show", "cancelled"],
  completed: [], cancelled: [], no_show: [],
};

/**
 * Change le statut d'une commande (back-office OU atelier 3DLAB) : historique + email au client.
 * Renvoie false si la transition n'est pas permise (aucun effet).
 */
export async function changeOrderStatus(opts: {
  orderId: string; businessId: string; status: OrderStatus; actorProfileId?: string | null; tracking?: string | null;
}): Promise<boolean> {
  const order = await db.booking.findFirst({
    where: { id: opts.orderId, businessId: opts.businessId },
    include: { service: true, customer: true, business: true },
  });
  if (!order) return false;
  if (!ALLOWED_TRANSITIONS[order.status]?.includes(opts.status)) return false;

  const tracking = opts.tracking?.trim().slice(0, 120) || order.trackingNumber;
  await db.$transaction([
    db.booking.update({ where: { id: order.id }, data: { status: opts.status, trackingNumber: tracking ?? null } }),
    db.bookingStatusHistory.create({
      data: {
        businessId: order.businessId, bookingId: order.id,
        oldStatus: order.status, newStatus: opts.status, changedByProfileId: opts.actorProfileId ?? null,
      },
    }),
  ]);

  if (!order.customer.email) return true;
  const trackUrl = appUrl(`/cancel/${order.publicCancelToken}`);
  if (opts.status === "cancelled") {
    const settings = await db.businessSettings.findUnique({ where: { businessId: order.businessId } });
    await sendEmail({
      type: "booking_cancelled", to: order.customer.email,
      ...bookingCancelledEmail({
        businessName: order.business.name, customerName: order.customer.fullName, serviceName: order.service.name,
        startsAt: order.startsAt.toISOString(), timezone: settings?.timezone ?? "Europe/Paris",
        totalCents: order.totalPriceCents, depositCents: order.depositAmountCents,
      }),
      businessId: order.businessId, bookingId: order.id,
    });
  } else if (opts.status === "confirmed" || opts.status === "completed") {
    await sendEmail({
      type: "booking_confirmation", to: order.customer.email,
      ...orderStatusEmail({
        businessName: order.business.name, customerName: order.customer.fullName, serviceName: order.service.name,
        status: opts.status, trackUrl, tracking, delivery: order.deliveryMethod,
      }),
      businessId: order.businessId, bookingId: order.id,
    });
  }
  return true;
}
