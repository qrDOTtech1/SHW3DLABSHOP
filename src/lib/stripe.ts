import Stripe from "stripe";

let _stripe: Stripe | null = null;

/**
 * Stripe client (SHW3D platform keys), created lazily on first use.
 * Next.js evaluates route modules during "Collecting page data" at build
 * time, before runtime env vars are necessarily available — instantiating
 * Stripe eagerly at module scope crashes that step. Connected-account
 * calls pass { stripeAccount }.
 */
function getStripeClient(): Stripe {
  if (!_stripe) {
    _stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
      apiVersion: "2025-02-24.acacia",
      typescript: true,
    });
  }
  return _stripe;
}

export const stripe = new Proxy({} as Stripe, {
  get(_target, prop, receiver) {
    return Reflect.get(getStripeClient(), prop, receiver);
  },
});

export function appUrl(path = "") {
  return `${process.env.NEXT_PUBLIC_APP_URL}${path}`;
}

/**
 * Mode d'encaissement : "direct" (défaut, boutique mono-vendeur : l'argent arrive
 * sur le compte Stripe de STRIPE_SECRET_KEY, sans Connect) ou "connect" (ancien
 * fonctionnement : compte Express de l'atelier).
 */
export type ModeStripe = "direct" | "connect";

export function modeStripe(): ModeStripe {
  return (process.env.STRIPE_MODE ?? "").trim().toLowerCase() === "connect" ? "connect" : "direct";
}

type CompteAtelier = { stripeConnected?: boolean | null; stripeAccountId?: string | null };

/** Le paiement en ligne est-il possible pour cet atelier ? */
export function paiementEnLigne(business: CompteAtelier | null | undefined): boolean {
  if (modeStripe() === "direct") return Boolean(process.env.STRIPE_SECRET_KEY);
  return Boolean(business?.stripeConnected && business?.stripeAccountId);
}

/** Options de requête Stripe : { stripeAccount } en mode connect, undefined en direct. */
export function optionsCompte(business: CompteAtelier | null | undefined): Stripe.RequestOptions | undefined {
  if (modeStripe() === "direct" || !business?.stripeAccountId) return undefined;
  return { stripeAccount: business.stripeAccountId };
}

/** Compte connecté à mémoriser sur un paiement (null en mode direct). */
export function compteConnecte(business: CompteAtelier | null | undefined): string | null {
  return modeStripe() === "connect" ? business?.stripeAccountId ?? null : null;
}

/** Événements à cocher sur le webhook « Votre compte » (mode direct). */
export const EVENEMENTS_WEBHOOK = [
  "checkout.session.completed",
  "checkout.session.expired",
  "payment_intent.payment_failed",
  "invoice.paid",
  "invoice.payment_failed",
  "customer.subscription.updated",
  "customer.subscription.deleted",
] as const;

/** Variables d'environnement manquantes pour le mode direct (noms seulement, jamais les valeurs). */
export function configDirectManquante(): string[] {
  return [
    ...(process.env.STRIPE_SECRET_KEY ? [] : ["STRIPE_SECRET_KEY"]),
    ...(process.env.STRIPE_WEBHOOK_SECRET || process.env.STRIPE_CONNECT_WEBHOOK_SECRET ? [] : ["STRIPE_WEBHOOK_SECRET"]),
  ];
}

export const URL_WEBHOOK_DIRECT = "https://shw3d.pro/api/webhooks/stripe";
