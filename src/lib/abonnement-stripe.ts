import "server-only";
import type Stripe from "stripe";
import { db } from "@/lib/db";
import { stripe, appUrl, paiementEnLigne, optionsCompte, modeStripe } from "@/lib/stripe";
import { echeanceApresPaiement, finEssai, rappelFinEssaiDu } from "@/lib/abonnement";
import { sendEmail } from "@/lib/mailer";
import { carteFinEssaiEmail } from "@/lib/emails";
import { formatEuros } from "@/lib/utils";

/** Carte d'un client du portail, avec ce qu'il faut pour l'abonnement (produit, atelier). null si elle n'est pas à lui. */
export async function carteDuClient(id: string, s: { customerId: string; businessId: string }) {
  const l = await db.shortLink.findUnique({ where: { id } });
  if (!l) return null;
  const b = l.bookingId ? await db.booking.findFirst({
    where: { id: l.bookingId, customerId: s.customerId, businessId: s.businessId },
    select: { id: true, service: { select: { contactAbonnementCents: true } }, customer: { select: { email: true } },
      business: { select: { stripeAccountId: true, stripeConnected: true } } },
  }) : null;
  if (b) return { l, b };
  // carte offerte réclamée : rattachée directement au client, sans commande (pas d'abonnement payant pour l'instant)
  if (!l.bookingId && l.customerId === s.customerId && l.businessId === s.businessId) {
    const c = await db.customer.findUnique({ where: { id: s.customerId }, select: { email: true } });
    return { l, b: { id: null, service: { contactAbonnementCents: null as number | null }, customer: { email: c?.email ?? null },
      business: { stripeAccountId: null as string | null, stripeConnected: false } } };
  }
  return null;
}

/** Lien de paiement Stripe (abonnement mensuel, compte plateforme en mode direct ou compte de l'atelier en connect) ; premier prélèvement à la fin des mois offerts. */
export async function lienAbonnement(id: string, s: { customerId: string; businessId: string }): Promise<{ url?: string; error?: string }> {
  const c = await carteDuClient(id, s);
  if (!c) return { error: "Carte introuvable." };
  const prix = c.b.service.contactAbonnementCents;
  if (!prix) return { error: "Cette carte est réglée à la commande : pas d'abonnement." };
  if (c.l.abonnement === "actif" || c.l.abonnement === "resilie") return { error: "L'abonnement est déjà en place." };
  if (!paiementEnLigne(c.b.business)) return { error: "Paiement en ligne indisponible pour le moment : écrivez-nous." };
  const essai = finEssai(c.l.modifiableJusquau);
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer_email: c.b.customer.email ?? undefined,
    line_items: [{ quantity: 1, price_data: { currency: "eur", unit_amount: prix, recurring: { interval: "month" },
      product_data: { name: `Carte de contact modifiable (shw3d.pro/r/${c.l.code})` } } }],
    subscription_data: { ...(essai ? { trial_end: essai } : {}), metadata: { short_link_id: c.l.id } },
    metadata: { type: "abonnement_carte", short_link_id: c.l.id },
    success_url: appUrl("/portal?abonnement=ok"), cancel_url: appUrl("/portal?abonnement=annule"),
  }, optionsCompte(c.b.business));
  return session.url ? { url: session.url } : { error: "Paiement indisponible, réessayez." };
}

/** Résilier (fin à l'échéance déjà payée) ou reprendre un abonnement résilié. */
export async function changerResiliation(id: string, s: { customerId: string; businessId: string }, resilier: boolean) {
  const c = await carteDuClient(id, s);
  if (!c?.l.stripeSubscriptionId || (modeStripe() === "connect" && !c.b.business.stripeAccountId)) return { error: "Aucun abonnement sur cette carte." };
  await stripe.subscriptions.update(c.l.stripeSubscriptionId, { cancel_at_period_end: resilier }, optionsCompte(c.b.business));
  await db.shortLink.update({ where: { id }, data: { abonnement: resilier ? "resilie" : "actif" } });
  return { success: resilier ? "Abonnement résilié : votre carte reste modifiable jusqu'à la fin du mois payé, puis reste en ligne telle quelle." : "Abonnement repris." };
}

function idAbonnement(v: string | Stripe.Subscription | null | undefined) {
  return typeof v === "string" ? v : v?.id ?? null;
}

/** Événements Stripe de l'abonnement des cartes. Renvoie true si l'événement a été traité ici. */
export async function evenementAbonnement(event: Stripe.Event): Promise<boolean> {
  switch (event.type) {
    case "checkout.session.completed": {
      const s = event.data.object as Stripe.Checkout.Session;
      if (s.metadata?.type !== "abonnement_carte" || !s.metadata.short_link_id) return false;
      await db.shortLink.updateMany({ where: { id: s.metadata.short_link_id },
        data: { abonnement: "actif", stripeSubscriptionId: idAbonnement(s.subscription as string | Stripe.Subscription | null) } });
      return true;
    }
    case "invoice.paid": {
      const inv = event.data.object as Stripe.Invoice;
      const sub = idAbonnement(inv.subscription);
      const fin = Math.max(0, ...inv.lines.data.map((x) => x.period?.end ?? 0));
      if (!sub || !fin) return false;
      const l = await db.shortLink.findUnique({ where: { stripeSubscriptionId: sub } })
        ?? await db.shortLink.findFirst({ where: { id: inv.subscription_details?.metadata?.short_link_id ?? "-" } });
      if (!l) return false;
      await db.shortLink.update({ where: { id: l.id }, data: {
        stripeSubscriptionId: sub, abonnement: l.abonnement === "resilie" ? "resilie" : "actif",
        modifiableJusquau: echeanceApresPaiement(l.modifiableJusquau, new Date(fin * 1000)),
      } });
      return true;
    }
    case "invoice.payment_failed": {
      const sub = idAbonnement((event.data.object as Stripe.Invoice).subscription);
      if (!sub) return false;
      await db.shortLink.updateMany({ where: { stripeSubscriptionId: sub }, data: { abonnement: "impaye" } });
      return true;
    }
    case "customer.subscription.updated":
    case "customer.subscription.deleted": {
      const sub = event.data.object as Stripe.Subscription;
      const statut = event.type === "customer.subscription.deleted" || sub.status === "canceled" ? "termine"
        : sub.cancel_at_period_end ? "resilie" : sub.status === "past_due" || sub.status === "unpaid" ? "impaye" : "actif";
      const r = await db.shortLink.updateMany({ where: { stripeSubscriptionId: sub.id }, data: { abonnement: statut } });
      return r.count > 0;
    }
  }
  return false;
}

/** Rappel 7 jours avant la fin des mois offerts (appelé par le cron horaire ; un seul email par carte). */
export async function rappelsFinEssai(maintenant = new Date()) {
  const cartes = await db.shortLink.findMany({
    where: { mode: "carte", bookingId: { not: null }, modifiableJusquau: { gt: maintenant, lte: new Date(maintenant.getTime() + 7 * 86400_000) },
      OR: [{ abonnement: null }, { abonnement: { not: "actif" } }] },
    take: 300,
  });
  let n = 0;
  for (const l of cartes) {
    if (!rappelFinEssaiDu(l, maintenant)) continue;
    const b = await db.booking.findUnique({ where: { id: l.bookingId! },
      select: { id: true, businessId: true, service: { select: { contactAbonnementCents: true } }, customer: { select: { email: true, fullName: true } } } });
    if (!b?.customer.email || !b.service.contactAbonnementCents) continue;
    const deja = await db.emailLog.count({ where: { bookingId: b.id, type: "carte_fin_essai", status: { not: { startsWith: "failed" } } } });
    if (deja) continue;
    await sendEmail({ type: "carte_fin_essai", to: b.customer.email, businessId: b.businessId, bookingId: b.id,
      ...carteFinEssaiEmail({ nom: b.customer.fullName, fin: l.modifiableJusquau!, prix: formatEuros(b.service.contactAbonnementCents), portailUrl: appUrl("/portal") }) });
    n++;
  }
  return n;
}
