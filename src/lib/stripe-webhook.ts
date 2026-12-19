import "server-only";
import { blocWalletEmail } from "@/lib/google-wallet";
import Stripe from "stripe";
import { assurerCode } from "@/lib/parrainage";
import { appUrl } from "@/lib/stripe";
import { db } from "@/lib/db";
import { chacunSonTour } from "@/lib/essai-commande";
import { sendEmail } from "@/lib/mailer";
import { paymentConfirmationEmail } from "@/lib/emails";
import { evenementAbonnement } from "@/lib/abonnement-stripe";

/**
 * Page de paiement réglée : la commande est payée, l'avoir débité, l'email envoyé. Un seul chemin pour le webhook et pour qui l'apprend de Stripe avant lui
 * (ménage, annulation) ; repasser par ici ne débite ni n'écrit deux fois.
 */
export const confirmerPaiement = (session: Stripe.Checkout.Session): Promise<void> => chacunSonTour([`paiement:${session.metadata?.booking_id}`], async () => {
  const bookingId = session.metadata?.booking_id;
  const businessId = session.metadata?.business_id;
  if (!bookingId || !businessId) return;

  await db.payment.updateMany({
    where: { stripeCheckoutSessionId: session.id, businessId, status: { not: "refunded" } },
    data: {
      status: "succeeded",
      stripePaymentIntentId: typeof session.payment_intent === "string" ? session.payment_intent : null,
    },
  });

  const booking = await db.booking.findFirst({
    where: { id: bookingId, businessId },
    include: { service: true, customer: true, business: true },
  });
  if (!booking) return;

  await db.$transaction(async (tx) => {
    const impayee = { id: bookingId, businessId, depositPaid: false };        // une seule demande gagne : celle qui passe « payée » débite l'avoir
    const { count } = await tx.booking.updateMany({ where: { ...impayee, status: "pending" }, data: { depositPaid: true, status: "confirmed" } });
    if (!count && !(await tx.booking.updateMany({ where: impayee, data: { depositPaid: true } })).count) return;
    const b = await tx.booking.findFirst({ where: { id: bookingId }, select: { status: true, customerId: true, avoirUtiliseCents: true } });
    if (!b || b.avoirUtiliseCents <= 0 || b.status === "cancelled") return;   // annulée puis payée quand même : à rembourser, l'avoir reste au client
    const ok = await tx.customer.updateMany({ where: { id: b.customerId, avoirCents: { gte: b.avoirUtiliseCents } }, data: { avoirCents: { decrement: b.avoirUtiliseCents } } });
    if (!ok.count) { console.error("[stripe] avoir insuffisant au paiement", bookingId); await tx.customer.update({ where: { id: b.customerId }, data: { avoirCents: 0 } }); }
  });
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
});

/**
 * Traitement commun des événements de paiement Stripe (commandes + abonnements des cartes),
 * partagé par le webhook direct (/api/webhooks/stripe) et le webhook Connect.
 */
export async function traiterEvenementPaiement(event: Stripe.Event): Promise<void> {
  // abonnement mensuel des cartes de contact (checkout en mode abonnement, factures, résiliation)
  if (await evenementAbonnement(event)) return;

  switch (event.type) {
    case "checkout.session.completed": {
      await confirmerPaiement(event.data.object as Stripe.Checkout.Session);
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
