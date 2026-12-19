import { beforeEach, describe, expect, it, vi } from "vitest";
const create = vi.fn();
vi.mock("stripe", () => ({ default: class { checkout = { sessions: { create } }; } }));
import { creerPaiement } from "@/lib/stripe";

const P = { mode: "payment" as const, success_url: "https://x", payment_intent_data: { metadata: { booking_id: "1" } } };
describe("page de paiement au nom de SHW3D", () => {
  beforeEach(() => { create.mockReset(); process.env.STRIPE_SECRET_KEY = "cle-de-test"; });
  it("envoie le nom, garde la commande et le compte", async () => {
    create.mockResolvedValue({ id: "cs", url: "u" });
    await creerPaiement(P, { stripeAccount: "acct" });
    const [p, o] = create.mock.calls[0];
    expect(p.branding_settings.display_name).toBe("SHW3D"); expect(p.adaptive_pricing).toEqual({ enabled: false }); expect(p.payment_intent_data).toEqual({ metadata: { booking_id: "1" }, statement_descriptor_suffix: "SHW3D" });
    expect(o).toEqual({ stripeAccount: "acct", apiVersion: "2025-09-30.clover" });
  });
  it("habillage refusé : recommence sans lui, toujours en euros", async () => {
    create.mockRejectedValueOnce(Object.assign(new Error("unknown parameter"), { type: "StripeInvalidRequestError" })).mockResolvedValueOnce({ id: "cs2" });
    expect((await creerPaiement(P)).id).toBe("cs2"); expect(create.mock.calls[1]).toEqual([{ ...P, adaptive_pricing: { enabled: false } }, undefined]);
  });
  it("panne réseau : pas de deuxième demande, elle pourrait créer un doublon", async () => {
    create.mockRejectedValue(Object.assign(new Error("réseau"), { type: "StripeConnectionError" }));
    await expect(creerPaiement(P)).rejects.toThrow("réseau"); expect(create).toHaveBeenCalledTimes(1);
  });
  it("abonnement : facturation inchangée, pas de suffixe bancaire interdit", async () => {
    create.mockResolvedValue({ id: "cs" }); await creerPaiement({ mode: "subscription", subscription_data: { trial_end: 5 } });
    expect(create.mock.calls[0][0].subscription_data).toEqual({ trial_end: 5, billing_mode: { type: "classic" } }); expect(create.mock.calls[0][0].payment_intent_data).toBeUndefined();
  });
});
