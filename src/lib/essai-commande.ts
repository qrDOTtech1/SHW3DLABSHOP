import "server-only";
import { createHash } from "node:crypto";
import type { BookingStatus, Prisma } from "@prisma/client";
import type Stripe from "stripe";
import { db } from "@/lib/db";
import { lignesImprimees, MODELES, nomExemple, type NfcConfig } from "@/lib/nfc-catalog";
import { appUrl, compteConnecte, creerPaiement, optionsCompte, stripe } from "@/lib/stripe";

/**
 * Une seule commande par dessin, tant qu'elle n'est pas payée. Le configurateur joint une clé d'essai, gardée avec le dessin :
 * un retour depuis Stripe, un double clic ou une connexion coupée retrouvent la commande déjà créée au lieu d'en ajouter une.
 * Rangée dans configJson._essai (pas de migration) : l'atelier et l'admin ignorent les clés qui commencent par « _ ».
 */
export type Essai = { cle: string; empreinte: string };
export const essaiDe = (configJson: unknown): Essai | null => {
  const e = (configJson as { _essai?: Essai } | null)?._essai;
  return typeof e?.cle === "string" ? e : null;
};
/** Empreinte de ce que le client a choisi et du prix, liens courts exclus (ils changent à chaque commande). */
export const empreinte = (x: object) => createHash("sha256").update(JSON.stringify(x)).digest("hex");

const AVEC = { customer: true, service: true, parrainage: { include: { parrain: { select: { codeParrain: true } } } }, payments: { orderBy: { createdAt: "desc" } } } satisfies Prisma.BookingInclude;
export type CommandeEssai = Prisma.BookingGetPayload<{ include: typeof AVEC }>;
type Boutique = { id: string; name: string; stripeConnected?: boolean | null; stripeAccountId?: string | null };

export const commandeDeLEssai = (businessId: string, cle: string) => db.booking.findFirst({
  where: { businessId, status: { not: "cancelled" }, configJson: { path: ["_essai", "cle"], equals: cle } }, orderBy: { createdAt: "desc" }, include: AVEC });
/** Séances de ce verrou : la clé d'essai, sinon la commande elle-même. La même partout (payer, reprendre, annuler). */
export const cleVerrou = (b: { id: string; configJson: unknown }) => essaiDe(b.configJson)?.cle ?? b.id;
/** Verrou d'une personne : son avoir et ses codes se comptent une commande à la fois. */
export const cleClient = (email: string) => `client:${email.toLowerCase()}`;
export const commandeEntiere = (id: string, businessId: string) => db.booking.findFirst({ where: { id, businessId }, include: AVEC });

/** Plus rien à payer en ligne ni à remplacer : payée, ou prise en main par l'atelier. */
export const definitive = (b: { depositPaid: boolean; status: string }) => b.depositPaid || b.status !== "pending";
export const attendPaiement = (b: { depositPaid: boolean; status: string; depositAmountCents: number }) => !definitive(b) && b.depositAmountCents > 0;

export class PaiementInjoignable extends Error {}
export const REESSAYEZ = "Le paiement en ligne ne répond pas pour le moment. Rien n'a été débité et votre dessin est gardé. Réessayez dans un instant.";
/** La commande vient d'être payée pendant qu'on s'apprêtait à la remplacer : on n'y touche plus. */
export class DejaPayee extends Error { constructor(public id: string) { super("commande déjà payée"); } }

/* ───────────── une demande à la fois pour une même clé ───────────── */

const files = new Map<string, Promise<unknown>>(), PLACES = 2, attente: (() => void)[] = [];
let prises = 0;
/** Dans ce serveur, chacun son tour pour ces clés. Toutes les files sont prises d'un coup : pas d'attente croisée, et aucune connexion à la base. */
export async function chacunSonTour<T>(cles: string[], travail: () => Promise<T>): Promise<T> {
  const avant = cles.map((c) => files.get(c)), tour = Promise.allSettled(avant).then(travail);
  cles.forEach((c) => files.set(c, tour));
  try { return await tour; } finally { for (const c of cles) if (files.get(c) === tour) files.delete(c); }
}
/** Verrou Postgres (vaut aussi entre deux serveurs pendant un déploiement), pour une ou plusieurs clés. Jamais l'un dans l'autre. Il garde une connexion ouverte le temps de parler à Stripe :
 *  deux au plus par serveur, sinon les verrous prendraient toutes les connexions et le travail qu'ils protègent n'en aurait plus. */
export function avecVerrou<T>(cle: string | string[], travail: () => Promise<T>): Promise<T> {
  const cles = [...new Set([cle].flat())].sort();                            // toujours dans le même ordre : deux serveurs ne s'attendent jamais l'un l'autre
  return chacunSonTour(cles, () => verrouiller(cles, travail));
}
async function verrouiller<T>(cles: string[], travail: () => Promise<T>): Promise<T> {
  if (prises >= PLACES) await new Promise<void>((ok) => attente.push(ok)); else prises++;
  let fait: { r: T } | null = null;
  try {
    return await db.$transaction(async (tx) => {
      for (const cle of cles) await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${"essai:" + cle}, 0))`;
      fait = { r: await travail() };
      return fait.r;
    }, { maxWait: 15_000, timeout: 120_000 });
  } catch (e) {
    if (fait) return (fait as { r: T }).r;       // seul le verrou a expiré : le travail, lui, est enregistré
    throw e;
  } finally { const suivant = attente.shift(); if (suivant) suivant(); else prises--; }
}

/* ───────────── pages de paiement ───────────── */

/** Aucune attente sans fin : le verrou est tenu pendant ces appels. */
export const PATIENCE = { timeout: 10_000, maxNetworkRetries: 1 };
export type EtatSeance = { etat: "ouverte"; url: string } | { etat: "payee"; seance: Stripe.Checkout.Session } | { etat: "fermee" };
type ErreurStripe = { type?: string; code?: string };

/** Ce que Stripe dit de cette page de paiement. Le webhook peut être en retard : « complete » vaut payée. */
export async function etatSeance(id: string, business: Boutique): Promise<EtatSeance> {
  try {
    const s = await stripe.checkout.sessions.retrieve(id, undefined, { ...optionsCompte(business), ...PATIENCE });
    if (s.status === "complete" || s.payment_status === "paid") return { etat: "payee", seance: s };
    return s.status === "open" && s.url ? { etat: "ouverte", url: s.url } : { etat: "fermee" };
  } catch (e) {
    if ((e as ErreurStripe).code === "resource_missing") return { etat: "fermee" };
    throw new PaiementInjoignable(String(e));
  }
}

const enCours = (b: CommandeEssai) => b.payments.filter((p) => p.stripeCheckoutSessionId && (p.status === "pending" || p.status === "succeeded"));

/** La page déjà réglée de cette commande, s'il y en a une. Ne ferme rien. */
export async function seancePayee(b: CommandeEssai, business: Boutique): Promise<Stripe.Checkout.Session | null> {
  for (const p of enCours(b)) { const e = await etatSeance(p.stripeCheckoutSessionId!, business); if (e.etat === "payee") return e.seance; }
  return null;
}

/** Ferme les pages de paiement encore ouvertes : après cela, l'ancien contenu et l'ancien prix ne peuvent plus être payés.
 *  Rend la page réglée s'il y en a une (la commande est alors payée, on n'y touche plus), sinon null : tout est fermé. */
export async function fermerPaiements(b: CommandeEssai, business: Boutique): Promise<Stripe.Checkout.Session | null> {
  for (const p of enCours(b)) {
    const id = p.stripeCheckoutSessionId!, e = await etatSeance(id, business);
    if (e.etat === "payee") return e.seance;
    if (e.etat === "ouverte") {
      try { await stripe.checkout.sessions.expire(id, undefined, { ...optionsCompte(business), ...PATIENCE }); }
      catch (err) {
        const apres = await etatSeance(id, business);                         // refusé : payée à l'instant, ou déjà fermée
        if (apres.etat === "payee") return apres.seance;
        if (apres.etat === "ouverte") throw new PaiementInjoignable(String(err));
      }
    }
    await db.payment.updateMany({ where: { id: p.id, status: "pending" }, data: { status: "cancelled" } });
  }
  return null;
}

/** Ouvre une page de paiement Stripe pour cette commande et la mémorise. Les erreurs de Stripe remontent telles quelles. */
export async function ouvrirPaiement(c: { id: string; totalPriceCents: number; quantity: number; produit: string; email: string }, business: Boutique, slug: string, options: object = {}): Promise<string> {
  const meta = { booking_id: c.id, business_id: business.id };
  const session = await creerPaiement({
    mode: "payment", customer_email: c.email,
    line_items: [{ price_data: { currency: "eur", product_data: { name: `${c.quantity > 1 ? `${c.quantity} × ` : ""}${c.produit} (${business.name})` }, unit_amount: c.totalPriceCents }, quantity: 1 }],
    payment_intent_data: { metadata: meta }, metadata: meta,
    success_url: appUrl(`/b/${slug}/confirmed/${c.id}?paid=1`), cancel_url: appUrl(`/b/${slug}/confirmed/${c.id}?paid=0`),
    expires_at: Math.floor(Date.now() / 1000) + 24 * 3600 - 60,      // maximum de Stripe : 24 h
  }, Object.keys(options).length ? { ...optionsCompte(business), ...options } : optionsCompte(business));
  try {
    await db.payment.create({ data: { businessId: business.id, bookingId: c.id, stripeCheckoutSessionId: session.id,
      stripeConnectedAccountId: compteConnecte(business), amountCents: c.totalPriceCents, currency: "eur", status: "pending" } });
  } catch (e) {                                                              // page inconnue de la base : personne ne doit pouvoir y payer
    await stripe.checkout.sessions.expire(session.id, undefined, optionsCompte(business)).catch(() => null);
    throw e;
  }
  return session.url!;
}

/** Page de paiement d'une commande déjà enregistrée : celle qui est ouverte, sinon une nouvelle pour LA MÊME commande. À appeler sous verrou. */
export async function paiementPour(b: CommandeEssai, business: Boutique, slug: string): Promise<{ url: string } | { payee: true }> {
  for (const p of enCours(b)) {
    const e = await etatSeance(p.stripeCheckoutSessionId!, business);
    if (e.etat === "payee") return { payee: true };
    if (e.etat === "ouverte") return { url: e.url };
    await db.payment.updateMany({ where: { id: p.id, status: "pending" }, data: { status: "cancelled" } });
  }
  try { return { url: await ouvrirPaiement({ id: b.id, totalPriceCents: b.depositAmountCents, quantity: b.quantity, produit: b.service.name, email: b.customer.email! }, business, slug, PATIENCE) }; }
  catch (e) { console.error("[stripe] page de paiement impossible", e); throw new PaiementInjoignable(String(e)); }
}

/* ───────────── annuler proprement une commande ───────────── */

/** Rend tout ce qu'elle retenait : code promo, avoir, parrainage, et liens courts jamais imprimés. Ses pages de paiement doivent déjà être fermées.
 *  Rien n'est fait si la commande a changé depuis sa lecture (payée entre-temps, ou déjà annulée). */
export async function annulerEssai(tx: Prisma.TransactionClient, b: { id: string; businessId: string; customerId: string; status: BookingStatus; depositPaid: boolean; depositAmountCents: number; avoirUtiliseCents: number }, { liens = true, par = null as string | null } = {}) {
  const r = await tx.booking.updateMany({ where: { id: b.id, status: b.status, depositPaid: b.depositPaid }, data: { status: "cancelled" } });
  if (!r.count) throw new DejaPayee(b.id);
  await tx.bookingStatusHistory.create({ data: { businessId: b.businessId, bookingId: b.id, oldStatus: b.status, newStatus: "cancelled", ...(par ? { changedByProfileId: par } : {}) } });
  await tx.payment.updateMany({ where: { bookingId: b.id, status: "pending" }, data: { status: "cancelled" } });
  await tx.promotionRedemption.deleteMany({ where: { bookingId: b.id } });
  await tx.parrainage.updateMany({ where: { bookingId: b.id, statut: "en_attente" }, data: { statut: "annule" } });
  if ((b.depositPaid || !b.depositAmountCents) && b.avoirUtiliseCents > 0) await tx.customer.update({ where: { id: b.customerId }, data: { avoirCents: { increment: b.avoirUtiliseCents } } });   // débité au paiement, ou d'avance sans paiement en ligne ; sinon il n'était que retenu
  if (!liens) return;
  await tx.shortLink.deleteMany({ where: { bookingId: b.id, clics: 0, puceEcriteLe: null, walletObjetId: null, stripeSubscriptionId: null } });
  await tx.shortLink.updateMany({ where: { bookingId: b.id }, data: { suspendu: true } });                                                      // déjà servi : on le garde, éteint
}

/* ───────────── aucun exemple à l'impression ───────────── */

const chiffres = (t: string) => t.replace(/[ .\-()]/g, ""), NUMEROS = new Set(Object.values(MODELES).map((m) => chiffres(m.exemple.ligne3)).filter((t) => /^\d{10}$/.test(t)));
/** Numéro d'exemple : celui d'un modèle, ou rien que des zéros après l'indicatif (« 06 00 00 00 00 »). */
const fauxNumero = (t: string) => NUMEROS.has(chiffres(t)) || /^(?:(?:\+|00)33|0)?\d?0{8}$/.test(chiffres(t));
/** Phrase à montrer si un texte d'exemple partirait à l'impression, sinon null. `ecrits` : lignes écrites ou confirmées par la personne, dites par la page ;
 *  sans cette liste on ne juge que les numéros, car quelqu'un peut vraiment porter le nom de l'exemple. */
export function texteNonConfirme(c: NfcConfig, ecrits?: string[]): string | null {
  const n = lignesImprimees(c), lignes = { nom: c.nom, ligne2: n >= 2 ? c.ligne2 : "", ligne3: n >= 3 ? c.ligne3 : "" }, ex = { ...MODELES[c.modele].exemple, nom: nomExemple(c.objet, c.modele) };
  if ([lignes.nom, lignes.ligne2, lignes.ligne3, c.contact.mode === "carte" ? c.contact.profil.telephone : ""].some((t) => t && fauxNumero(t))) return "Écrivez votre numéro, ou laissez la ligne vide.";
  if (!ecrits) return null;
  const reste = (["nom", "ligne2", "ligne3"] as const).find((k) => lignes[k] && lignes[k] === ex[k] && !ecrits.includes(k));
  return reste === "nom" ? "Écrivez votre nom : celui de l'exemple ne peut pas être imprimé." : reste ? `« ${lignes[reste]} » est un exemple. Écrivez votre texte, ou laissez la ligne vide.` : null;
}

/* ───────────── avoir, codes promo à usage limité ───────────── */

/** Commandes de cette personne qui ont déduit son avoir sans l'avoir encore débité (il l'est au paiement). Tant qu'elles vivent, cet avoir n'est plus libre.
 *  À lire AVANT le solde : un paiement reçu entre les deux lectures ne peut alors que réduire l'avoir, jamais le faire servir deux fois. */
export const retiennentAvoir = (businessId: string, email: string) => db.booking.findMany({ where: { businessId, customer: { email }, status: { in: ["pending", "confirmed", "completed"] },
  depositPaid: false, depositAmountCents: { gt: 0 }, avoirUtiliseCents: { gt: 0 } }, include: AVEC });

/** Utilisations qui comptent : pas celles des commandes annulées sans paiement, ni celles des essais non payés de la même personne. */
export async function usagesCode(promotionId: string, email: string) {
  const ids = (await db.promotionRedemption.findMany({ where: { promotionId }, select: { bookingId: true } })).map((x) => x.bookingId);
  const libres = await db.booking.findMany({ where: { id: { in: ids }, depositPaid: false,
    OR: [{ status: "cancelled" }, { status: "pending", depositAmountCents: { gt: 0 }, customer: { email } }] }, include: AVEC });
  return { total: ids.length - libres.filter((b) => b.status === "cancelled").length, siens: libres.filter((b) => b.status !== "cancelled") };
}
