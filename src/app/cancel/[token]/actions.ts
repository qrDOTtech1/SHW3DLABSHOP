"use server";

import { db } from "@/lib/db";
import { sendEmail } from "@/lib/mailer";
import { bookingCancelledEmail } from "@/lib/emails";
import { annulerCommande } from "@/lib/orders";

/** Secure public cancellation via the booking's unique token. */
export async function cancelBookingByToken(token: string) {
  if (!/^[0-9a-f-]{36}$/.test(token)) return { error: "Lien invalide." };

  const booking = await db.booking.findUnique({
    where: { publicCancelToken: token },
    include: { service: true, customer: true, business: true },
  });
  if (!booking) return { error: "Commande introuvable." };
  if (booking.status !== "pending") return { error: "La fabrication a commencé : contactez l'atelier pour annuler." };

  const r = await annulerCommande(booking.id, booking.businessId, { de: ["pending"] });
  if (r === "payee") return { error: "Votre paiement vient d'être reçu : la commande n'a pas été annulée. Pour l'annuler et demander un remboursement, contactez l'atelier." };
  if (r === "injoignable") return { error: "Le paiement en ligne ne répond pas pour le moment : la commande n'a pas été annulée. Réessayez dans un instant." };
  if (r === "impossible") return { error: "Cette commande a changé entre-temps. Rechargez la page." };

  const settings = await db.businessSettings.findUnique({
    where: { businessId: booking.businessId }, select: { timezone: true },
  });
  if (booking.customer.email) {
    const email = bookingCancelledEmail({
      businessName: booking.business.name,
      customerName: booking.customer.fullName,
      serviceName: booking.service.name,
      startsAt: booking.startsAt.toISOString(),
      timezone: settings?.timezone ?? "Europe/Paris",
      totalCents: booking.totalPriceCents,
      depositCents: booking.depositAmountCents,
    });
    await sendEmail({
      type: "booking_cancelled", to: booking.customer.email, ...email,
      businessId: booking.businessId, bookingId: booking.id,
    });
  }
  return { success: true };
}
