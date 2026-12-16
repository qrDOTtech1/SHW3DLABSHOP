import { afterEach, describe, expect, it, vi } from "vitest";
import { modeStripe, paiementEnLigne, optionsCompte, compteConnecte, configDirectManquante, EVENEMENTS_WEBHOOK } from "@/lib/stripe";

const connecte = { stripeConnected: true, stripeAccountId: "acct_123" };
const vide = { stripeConnected: false, stripeAccountId: null };

afterEach(() => vi.unstubAllEnvs());

describe("mode Stripe", () => {
  it("direct par défaut", () => {
    vi.stubEnv("STRIPE_MODE", "");
    expect(modeStripe()).toBe("direct");
    vi.stubEnv("STRIPE_MODE", "CONNECT");
    expect(modeStripe()).toBe("connect");
    vi.stubEnv("STRIPE_MODE", "autre");
    expect(modeStripe()).toBe("direct");
  });

  it("direct : paiement si clé présente, sans compte connecté", () => {
    vi.stubEnv("STRIPE_MODE", "direct");
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_x");
    expect(paiementEnLigne(vide)).toBe(true);
    expect(optionsCompte(connecte)).toBeUndefined();
    expect(compteConnecte(connecte)).toBeNull();
    vi.stubEnv("STRIPE_SECRET_KEY", "");
    expect(paiementEnLigne(connecte)).toBe(false);
  });

  it("connect : comportement historique", () => {
    vi.stubEnv("STRIPE_MODE", "connect");
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_x");
    expect(paiementEnLigne(connecte)).toBe(true);
    expect(paiementEnLigne(vide)).toBe(false);
    expect(paiementEnLigne({ stripeConnected: true, stripeAccountId: null })).toBe(false);
    expect(optionsCompte(connecte)).toEqual({ stripeAccount: "acct_123" });
    expect(compteConnecte(connecte)).toBe("acct_123");
  });

  it("configuration manquante listée par nom", () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_x");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "");
    expect(configDirectManquante()).toEqual(["STRIPE_WEBHOOK_SECRET"]);
    expect(EVENEMENTS_WEBHOOK).toContain("checkout.session.completed");
  });
});
