import "server-only";
import { db } from "@/lib/db";
import { appUrl } from "@/lib/stripe";
import { sendEmail } from "@/lib/mailer";
import { bookingCancelledEmail, orderStatusEmail } from "@/lib/emails";
import { annulerEssai, avecVerrou, cleClient, cleVerrou, commandeEntiere, DejaPayee, fermerPaiements, PaiementInjoignable, type CommandeEssai } from "@/lib/essai-commande";
import { confirmerPaiement } from "@/lib/stripe-webhook";

/** Statuts internes (table bookings) : pending = reçue, confirmed = en fabrication, completed = prête/livrée. */
export type OrderStatus = "pending" | "confirmed" | "completed" | "cancelled" | "no_show";

export const ALLOWED_TRANSITIONS: Record<string, OrderStatus[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["completed", "no_show", "cancelled"],
  completed: [], cancelled: [], no_show: [],
};

export type Annulation = "annulee" | "payee" | "injoignable" | "impossible";
/**
 * Annule une commande (client, admin, atelier, ménage) sans qu'on puisse encore la payer : sa page Stripe est fermée d'abord, puis avoir, code et parrainage sont rendus.
 * « payee » : elle vient d'être réglée, elle n'est pas annulée mais enregistrée comme payée. « injoignable » : Stripe ne répond pas, rien n'a changé.
 * Une commande déjà notée payée s'annule (le remboursement se fait ensuite). `si` : dernière vérification, une fois seul sur la commande.
 */
export async function annulerCommande(id: string, businessId: string, o: { de?: OrderStatus[]; par?: string | null; si?: (b: CommandeEssai) => boolean } = {}): Promise<Annulation> {
  const vue = await commandeEntiere(id, businessId), business = vue && await db.business.findUnique({ where: { id: businessId }, select: { id: true, name: true, stripeConnected: true, stripeAccountId: true } });
  if (!vue || !business) return "impossible";
  try {
    // mêmes verrous que « Payer » et « Reprendre le paiement » : aucune page ne s'ouvre pendant ce temps
    const r = await avecVerrou([cleVerrou(vue), ...(vue.customer.email ? [cleClient(vue.customer.email)] : [])], async () => {
      const b = await commandeEntiere(id, businessId);
      if (b?.depositPaid && !vue.depositPaid) return "payee" as const;        // réglée pendant qu'on attendait son tour
      if (!b || !(o.de ?? ["pending", "confirmed"]).includes(b.status) || (o.si && !o.si(b))) return "impossible" as const;
      const payee = b.depositPaid ? null : await fermerPaiements(b, business);
      if (payee) return payee;
      await db.$transaction((tx) => annulerEssai(tx, b, { liens: false, par: o.par }));
      return "annulee" as const;
    });
    if (typeof r === "string") return r;
    await confirmerPaiement(r);
    return "payee";
  } catch (e) {
    if (e instanceof PaiementInjoignable) return "injoignable";
    if (e instanceof DejaPayee) return (await commandeEntiere(id, businessId))?.depositPaid ? "payee" : "impossible";
    throw e;
  }
}

/** Ce que l'équipe lit quand une annulation n'a pas eu lieu. */
export const REFUS: Partial<Record<Annulation, string>> = {
  payee: "Le client vient de payer cette commande : elle n'a pas été annulée et elle est maintenant notée payée. Pour l'annuler quand même, annulez-la de nouveau, puis remboursez le client.",
  injoignable: "Stripe ne répond pas : la commande n'a pas été annulée, car le client pourrait encore la payer. Réessayez dans un instant.",
};

/**
 * Change le statut d'une commande (back-office OU atelier 3DLAB) : historique + email au client.
 * `ok: false` : aucun changement (transition non permise, ou annulation refusée avec la raison dans `erreur`).
 */
export async function changeOrderStatus(opts: {
  orderId: string; businessId: string; status: OrderStatus; actorProfileId?: string | null; tracking?: string | null;
}): Promise<{ ok: boolean; erreur?: string }> {
  const order = await db.booking.findFirst({
    where: { id: opts.orderId, businessId: opts.businessId },
    include: { service: true, customer: true, business: true },
  });
  if (!order) return { ok: false };
  if (!ALLOWED_TRANSITIONS[order.status]?.includes(opts.status)) return { ok: false };

  const tracking = opts.tracking?.trim().slice(0, 120) || order.trackingNumber;
  if (opts.status === "cancelled") {
    const r = await annulerCommande(order.id, order.businessId, { par: opts.actorProfileId });
    if (r !== "annulee") return { ok: false, erreur: REFUS[r] };
    if (tracking !== order.trackingNumber) await db.booking.update({ where: { id: order.id }, data: { trackingNumber: tracking } });
  } else await db.$transaction([
    db.booking.update({ where: { id: order.id }, data: { status: opts.status, trackingNumber: tracking ?? null } }),
    db.bookingStatusHistory.create({
      data: {
        businessId: order.businessId, bookingId: order.id,
        oldStatus: order.status, newStatus: opts.status, changedByProfileId: opts.actorProfileId ?? null,
      },
    }),
  ]);

  if (!order.customer.email) return { ok: true };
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
  return { ok: true };
}
