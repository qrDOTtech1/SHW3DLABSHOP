import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/mailer";
import { reviewRequestEmail, rebookingEmail, relancePanierEmail } from "@/lib/emails";
import { appUrl } from "@/lib/stripe";
import { essaiDe, etatSeance } from "@/lib/essai-commande";
import { annulerCommande } from "@/lib/orders";
import { relanceEligible, RELANCE_MAX_MS, RELANCE_MIN_MS } from "@/lib/relance-panier";
import { rappelsFinEssai } from "@/lib/abonnement-stripe";
import { resynchroniserWallet } from "@/lib/google-wallet";
import { envoyerSuivis, validerParrainages } from "@/lib/parrainage";
import { collecteCron, emailDuSite } from "@/lib/collecte-serveur";
import { campagneAuto } from "@/lib/campagne";
import { demosCron } from "@/lib/demo-site/serveur";
import { geocoderProspects } from "@/lib/postal-serveur";
import { recupererEnAttente } from "@/lib/courriels-serveur";
import { publierPostsDus } from "@/lib/posts-google-serveur";

export const dynamic = "force-dynamic";

/**
 * Boutique cron — call hourly:
 *   GET /api/cron/reminders  with header  Authorization: Bearer <CRON_SECRET>
 * Expire les paiements en ligne abandonnés, envoie les demandes d'avis
 * (commande livrée) et les relances de réachat.
 */
export async function GET(request: Request) {
  const auth = request.headers.get("authorization");
  if (!process.env.CRON_SECRET || auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const now = new Date();

  // ── Relance unique des paiements en ligne non finalisés (créés il y a 1 h à 23 h).
  let relancesPanier = 0;
  const aRelancer = await db.booking.findMany({
    where: {
      status: "pending", depositPaid: false, depositAmountCents: { gt: 0 },
      createdAt: { lte: new Date(now.getTime() - RELANCE_MIN_MS), gte: new Date(now.getTime() - RELANCE_MAX_MS) },
    },
    orderBy: { createdAt: "desc" },
    include: {
      customer: true, service: true, business: true,
      payments: { where: { status: "pending", stripeCheckoutSessionId: { not: null } }, orderBy: { createdAt: "desc" }, take: 1 },
    },
    take: 200,
  });
  for (const b of aRelancer) {
    // même dessin modifié entre deux essais : plusieurs commandes annulées pour une seule clé, une seule relance en tout
    const cle = essaiDe(b.configJson)?.cle, email0 = b.customer.email ?? "", memePersonne = { businessId: b.businessId, customer: { email: email0 } };
    const memesEssais = cle ? (await db.booking.findMany({ where: { businessId: b.businessId, configJson: { path: ["_essai", "cle"], equals: cle } }, select: { id: true } })).map((x) => x.id) : [b.id];
    const dejaEnvoyee = (await db.emailLog.count({ where: { bookingId: { in: memesEssais }, type: "relance_panier" } })) > 0;
    // commande plus récente (payée, à payer à la remise, ou nouvel essai qui aura sa propre relance), ou paiement reçu depuis pour une autre
    const repriseDepuis = email0 !== "" && ((await db.booking.count({ where: { ...memePersonne, id: { not: b.id }, status: { not: "cancelled" }, createdAt: { gt: b.createdAt } } })) > 0
      || (await db.emailLog.count({ where: { businessId: b.businessId, type: "payment_confirmation", recipient: email0, createdAt: { gt: b.createdAt } } })) > 0);
    if (!relanceEligible({ createdAt: b.createdAt, email: b.customer.email, refusEmails: b.customer.refusEmails, dejaEnvoyee, repriseDepuis }, now)) continue;
    let lien = appUrl(`/b/${b.business.slug}/confirmed/${b.id}?paid=0`);      // « Reprendre le paiement » : la même commande, jamais une deuxième
    const sessionId = b.payments[0]?.stripeCheckoutSessionId;
    if (sessionId) {
      try {
        const s = await etatSeance(sessionId, b.business);
        if (s.etat === "payee") continue;                                      // réglée, la confirmation de Stripe est en route
        if (s.etat === "ouverte") lien = s.url;
      } catch (e) { console.error("[cron] relance panier session", e); }
    }
    const email = relancePanierEmail({
      customerName: b.customer.fullName, produit: b.service.name, montantCents: b.depositAmountCents,
      lien, lienDesinscription: appUrl(`/desinscription/c/${b.customer.jetonEmail}`),
    });
    await sendEmail({ type: "relance_panier", to: b.customer.email!, ...email, businessId: b.businessId, bookingId: b.id });
    relancesPanier++;
  }

  // Expire abandoned online checkouts: pending + unpaid + older than 25h → cancel
  // (la session Stripe expire à 24 h ; le webhook checkout.session.expired annule le paiement).
  // « Reprendre le paiement » ouvre une page plus récente : on attend 25 h après la dernière, sinon on annulerait une commande que le client est en train de payer.
  // Stripe est interrogé d'abord : payée sans que sa confirmation nous soit parvenue, elle est enregistrée comme payée ; Stripe injoignable, on n'annule rien et on réessaie à l'heure suivante.
  const limite = new Date(now.getTime() - 25 * 3600_000), fin = Date.now() + 60_000, menage = { annulee: 0, payee: 0, injoignable: 0, impossible: 0 };
  const stale = await db.booking.findMany({
    where: {
      status: "pending", depositPaid: false, depositAmountCents: { gt: 0 },
      createdAt: { lt: limite }, payments: { none: { createdAt: { gte: limite } } },
    },
    select: { id: true, businessId: true },
  });
  for (const b of stale) {
    if (Date.now() > fin) break;                                                // Stripe très lent : la suite au prochain passage
    const r = await annulerCommande(b.id, b.businessId, { de: ["pending"], si: (x) => !x.depositPaid && x.payments.every((p) => p.createdAt < limite) }).catch((e) => { console.error("[cron] commande non annulée", b.id, e); return "impossible" as const; });
    menage[r]++;
    if (r === "payee" || r === "injoignable") console.error(`[cron] commande ${b.id} : ${r === "payee" ? "payée, confirmation de Stripe jamais reçue (vérifier le webhook)" : "Stripe injoignable, non annulée"}`);
  }

  // ── Google review requests: completed in the last 7 days, business has a
  // review URL configured, not already requested for this booking.
  let reviews = 0;
  const reviewCandidates = await db.booking.findMany({
    where: {
      status: "completed", reviewRequestSentAt: null,
      endsAt: { lte: now, gte: new Date(now.getTime() - 7 * 24 * 3600_000) },
    },
    include: { service: true, customer: true, business: { include: { settings: true } } },
    take: 200,
  });
  for (const b of reviewCandidates) {
    const url = b.business.settings?.googleReviewUrl;
    if (!url || !b.customer.email) continue;
    const email = reviewRequestEmail({
      businessName: b.business.name, customerName: b.customer.fullName,
      serviceName: b.service.name, reviewUrl: url,
    });
    await sendEmail({ type: "review_request", to: b.customer.email, ...email, businessId: b.businessId, bookingId: b.id });
    await db.booking.update({ where: { id: b.id }, data: { reviewRequestSentAt: now } });
    reviews++;
  }

  // ── Rebooking reminders: service has rebook_after_days, completed booking
  // older than that, not already reminded, within a 45-day catch-up window.
  let rebookings = 0;
  const rebookCandidates = await db.booking.findMany({
    where: {
      status: "completed", rebookingReminderSentAt: null,
      service: { rebookAfterDays: { not: null } },
    },
    include: { service: true, customer: true, business: true },
    take: 500,
  });
  for (const b of rebookCandidates) {
    const days = b.service.rebookAfterDays!;
    const dueAt = new Date(b.endsAt.getTime() + days * 24 * 3600_000);
    const windowEnd = new Date(dueAt.getTime() + 45 * 24 * 3600_000);
    if (now < dueAt || now > windowEnd || !b.customer.email) continue;
    // skip if the customer already has an order in progress with this workshop
    const upcoming = await db.booking.count({
      where: {
        businessId: b.businessId, customerId: b.customerId,
        status: { in: ["pending", "confirmed"] },
      },
    });
    if (upcoming > 0) {
      await db.booking.update({ where: { id: b.id }, data: { rebookingReminderSentAt: now } });
      continue;
    }
    const email = rebookingEmail({
      businessName: b.business.name, customerName: b.customer.fullName,
      serviceName: b.service.name, days,
      bookingUrl: appUrl(`/b/${b.business.slug}`),
    });
    await sendEmail({ type: "rebooking_reminder", to: b.customer.email, ...email, businessId: b.businessId, bookingId: b.id });
    await db.booking.update({ where: { id: b.id }, data: { rebookingReminderSentAt: now } });
    rebookings++;
  }

  // ── Cartes de contact : rappel 7 jours avant la fin des mois offerts
  // ── Google Wallet : rattrape les cartes modifiées par un traitement groupé (désactivation, archivage…)
  const walletSynchro = await resynchroniserWallet().catch((e) => { console.error("[cron] wallet", e); return 0; });
  const rappelsCartes = await rappelsFinEssai(now).catch((e) => { console.error("[cron] cartes", e); return 0; });

  const parrainages = await validerParrainages(now).catch((e) => { console.error("[cron] parrainages", e); return null; });
  const suivis = await envoyerSuivis(now).catch((e) => { console.error("[cron] suivis", e); return 0; });

  // ── Prospection : une seule règle de collecte OpenStreetMap due par passage (passage court)
  const aLocaliser = await db.prospect.findMany({ where: { lat: null, geoEchec: false, archive: false, adresse: { not: "" } }, select: { id: true }, take: 100 });
  const localises = aLocaliser.length ? (await geocoderProspects(aLocaliser.map((p) => p.id)).catch(() => ({ ok: 0 }))).ok : 0;
  // Emails : recherche sur le site des prospects qui n'en ont pas (15 par passage, une seule tentative chacun)
  const sansEmail = await db.prospect.findMany({ where: { email: "", site: { not: "" }, archive: false, statut: { not: "stop" },
    actions: { none: { type: "recherche_email" } } }, select: { id: true, site: true }, take: 15 });
  let emailsTrouves = 0;
  for (const p of sansEmail) {
    const r = await emailDuSite(p.site).catch(() => null);
    if (r) { await db.prospect.update({ where: { id: p.id }, data: { email: r.email } }); emailsTrouves++; }
    await db.prospectAction.create({ data: { prospectId: p.id, type: "recherche_email", resume: r ? `Email trouvé sur ${r.page}` : "Aucun email trouvé sur le site" } });
  }
  const campagne = await campagneAuto(now).catch((e) => { console.error("[cron] campagne", e); return null; });
  // Sites de démonstration : envois et recherche coupés par défaut (voir /dashboard/demos)
  const demos = await demosCron(now).catch((e) => { console.error("[cron] démos", e); return null; });
  const collecte = await collecteCron(now).catch((e) => { console.error("[cron] collecte", e); return null; });

  // ── Demandes du formulaire : effacées avec leurs fichiers après 12 mois
  await db.demande.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - 365 * 86_400_000) } } }).catch((e) => console.error("[cron] demandes", e));

  // ── Emails reçus dont le contenu n'a pas pu être récupéré (50 max par passage)
  const emailsRecuperes = await recupererEnAttente().catch((e) => { console.error("[cron] emails", e); return 0; });

  // ── Posts Google Business dus (4 max par passage, via Buffer ; repli par email)
  const postsGoogle = await publierPostsDus(now).catch((e) => { console.error("[cron] posts google", e); return null; });

  return NextResponse.json({
    ok: true, relancesPanier, postsGoogle, expired: menage.annulee, payeesRattrapees: menage.payee, stripeInjoignable: menage.injoignable, reviews, rebookings, rappelsCartes, walletSynchro, parrainages, suivis, collecte, emailsRecuperes, localises, emailsTrouves, campagne, demos,
  });
}
