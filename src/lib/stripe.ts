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

/** Première version de l'API Stripe qui accepte « branding_settings » sur une page de paiement. Utilisée pour cet appel seulement. */
const API_MARQUE = "2025-09-30.clover";
type Seance = Stripe.Checkout.SessionCreateParams;

/**
 * Ouvre une page de paiement au nom de SHW3D : le compte Stripe porte un autre nom commercial et sert aussi à une autre activité,
 * on ne change donc rien au compte. La marque n'est qu'un habillage : si Stripe la refuse, on recommence sans elle,
 * car une erreur ici ferait passer la commande en « paiement à la remise ». Une demande refusée n'a rien créé : pas de doublon.
 */
export async function creerPaiement(params: Seance, options?: Stripe.RequestOptions): Promise<Stripe.Checkout.Session> {
  // le prix reste en euros : sans ce réglage, Stripe le convertit d'après l'adresse Internet (un client derrière un VPN voyait des hryvnias et des frais de change)
  const base = (params.mode === "payment" ? { ...params, adaptive_pricing: { enabled: false } } : params) as Seance;
  const marque = {
    ...base,
    branding_settings: { display_name: "SHW3D", button_color: "#ff6410", border_style: "rounded", icon: { type: "url", url: "https://shw3d.pro/brand/apple-touch-icon.png" } },
    // relevé bancaire (cartes) : « <préfixe du compte>* SHW3D »
    ...(params.mode === "payment" ? { payment_intent_data: { ...params.payment_intent_data, statement_descriptor_suffix: "SHW3D" } } : {}),
    // cette version facture les nouveaux abonnements autrement par défaut : on garde le fonctionnement actuel
    ...(params.mode === "subscription" ? { subscription_data: { ...params.subscription_data, billing_mode: { type: "classic" } } } : {}),
  } as Seance;
  try {
    return await stripe.checkout.sessions.create(marque, { ...options, apiVersion: API_MARQUE });
  } catch (e) {
    if ((e as { type?: string }).type !== "StripeInvalidRequestError") throw e;
    console.error("[stripe] habillage SHW3D refusé, page de paiement ordinaire :", (e as Error).message);
    return stripe.checkout.sessions.create(base, options);
  }
}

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
