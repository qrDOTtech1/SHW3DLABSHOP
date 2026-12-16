import { NextResponse } from "next/server";
import Stripe from "stripe";
import { stripe } from "@/lib/stripe";
import { traiterEvenementPaiement } from "@/lib/stripe-webhook";

export const dynamic = "force-dynamic";

/**
 * Webhook du compte Stripe de la plateforme (mode direct, sans Connect).
 * À déclarer dans Stripe : Développeurs > Webhooks > endpoint « Votre compte »,
 * URL https://shw3d.pro/api/webhooks/stripe, secret dans STRIPE_WEBHOOK_SECRET.
 */
export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET || process.env.STRIPE_CONNECT_WEBHOOK_SECRET;   // Steven a pose le secret du webhook « Votre compte » dans l'ancienne variable
  if (!secret) return NextResponse.json({ error: "webhook not configured" }, { status: 500 });
  const body = await request.text();
  const sig = request.headers.get("stripe-signature");
  if (!sig) return NextResponse.json({ error: "missing signature" }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, sig, secret);
  } catch {
    return NextResponse.json({ error: "invalid signature" }, { status: 400 });
  }

  await traiterEvenementPaiement(event);
  return NextResponse.json({ received: true });
}
