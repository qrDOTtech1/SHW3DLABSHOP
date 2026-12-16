import { NextResponse } from "next/server";
import Stripe from "stripe";
import { stripe } from "@/lib/stripe";
import { db } from "@/lib/db";
import { traiterEvenementPaiement } from "@/lib/stripe-webhook";

export const dynamic = "force-dynamic";

/**
 * Connect webhook — events from connected accounts (checkout, payments)
 * and account.updated for onboarding status.
 * Configure in Stripe Dashboard with "Listen to events on connected accounts".
 */
export async function POST(request: Request) {
  const body = await request.text();
  const sig = request.headers.get("stripe-signature");
  if (!sig) return NextResponse.json({ error: "missing signature" }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, sig, process.env.STRIPE_CONNECT_WEBHOOK_SECRET!);
  } catch {
    return NextResponse.json({ error: "invalid signature" }, { status: 400 });
  }

  if (event.type === "account.updated") {
    const account = event.data.object as Stripe.Account;
    await db.business.updateMany({
      where: { stripeAccountId: account.id },
      data: { stripeConnected: Boolean(account.charges_enabled) },
    });
  } else {
    await traiterEvenementPaiement(event);
  }

  return NextResponse.json({ received: true });
}
