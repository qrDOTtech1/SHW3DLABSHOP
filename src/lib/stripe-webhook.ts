import "server-only";
import { blocWalletEmail } from "@/lib/google-wallet";
import Stripe from "stripe";
import { assurerCode } from "@/lib/parrainage";
import { appUrl } from "@/lib/stripe";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/mailer";
import { paymentConfirmationEmail } from "@/lib/emails";
import { evenementAbonnement } from "@/lib/abonnement-stripe";

/**
 * Traitement commun des événements de paiement Stripe (commandes + abonnements des cartes),
 * partagé par le webhook direct (/api/webhooks/stripe) et le webhook Connect.
 */
export async function traiterEvenementPaiement(event: Stripe.Event): Promise<void> {
  // abonnement mensuel des cartes de contact (checkout en mode abonnement, factures, résiliation)
  if (await evenementAbonnement(event)) return;

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      const bookingId = session.metadata?.booking_id;
      const businessId = session.metadata?.business_id;
      if (!bookingId || !businessId) break;

      await db.payment.updateMany({
        where: { stripeCheckoutSessionId: session.id, businessId },
        data: {
          status: "succeeded",
          stripePaymentIntentId: typeof session.payment_intent === "string" ? session.payment_intent : null,
        },
      });

      const booking = await db.booking.findFirst({
        where: { id: bookingId, businessId },
        include: { service: true, customer: true, business: true },
      });
      if (!booking) break;

      const premierPaiement = !booking.depositPaid;
      await db.booking.update({
        where: { id: bookingId },
        data: { depositPaid: true, status: booking.status === "pending" ? "confirmed" : booking.status },
      });
      // parrainage : avoir utilise debite (une seule fois), code personnel du client cree
      if (premierPaiement && booking.avoirUtiliseCents > 0) {
        await db.customer.update({ where: { id: booking.customerId },
          data: { avoirCents: Math.max(0, booking.customer.avoirCents - booking.avoirUtiliseCents) } });
      }
      const codeParrain = await assurerCode(booking.customerId).catch(() => null);

      // Stripe retries webhooks — don't send duplicate emails for the same booking
      const alreadySent = await db.emailLog.count({
        where: { bookingId, type: "payment_confirmation", status: { not: { startsWith: "failed" } } },
      });
      if (booking.customer.email && alreadySent === 0) {
        const settings = await db.businessSettings.findUnique({ where: { businessId }, select: { timezone: true } });
        const info = {
          businessName: booking.business.name,
          customerName: booking.customer.fullName,
          serviceName: booking.service.name,
          startsAt: booking.startsAt.toISOString(),
          timezone: settings?.timezone ?? "Europe/Paris",
          totalCents: booking.totalPriceCents,
          depositCents: booking.depositAmountCents,
          cancelUrl: appUrl(`/cancel/${booking.publicCancelToken}`),
        };
        await sendEmail({ type: "payment_confirmation", to: booking.customer.email, ...paymentConfirmationEmail(info, codeParrain, await blocWalletEmail(bookingId).catch(() => "")), businessId, bookingId });
      }
      break;
    }

    case "checkout.session.expired": {
      const session = event.data.object as Stripe.Checkout.Session;
      await db.payment.updateMany({
        where: { stripeCheckoutSessionId: session.id }, data: { status: "cancelled" },
      });
      break;
    }

    case "payment_intent.payment_failed": {
      const pi = event.data.object as Stripe.PaymentIntent;
      await db.payment.updateMany({
        where: { stripePaymentIntentId: pi.id }, data: { status: "failed" },
      });
      break;
    }
  }
}
