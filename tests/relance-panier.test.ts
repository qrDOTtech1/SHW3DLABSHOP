import { describe, expect, it } from "vitest";
import { relanceEligible } from "@/lib/relance-panier";

const now = new Date("2026-12-16T12:00:00Z");
const ilYa = (h: number) => new Date(now.getTime() - h * 3600_000);
const base = { createdAt: ilYa(3), email: "client@exemple.fr", refusEmails: false, dejaEnvoyee: false };

describe("relanceEligible", () => {
  it("accepte une commande de 3 h", () => expect(relanceEligible(base, now)).toBe(true));
  it("fenêtre 1 h à 23 h", () => {
    expect(relanceEligible({ ...base, createdAt: ilYa(0.5) }, now)).toBe(false);
    expect(relanceEligible({ ...base, createdAt: ilYa(1) }, now)).toBe(true);
    expect(relanceEligible({ ...base, createdAt: ilYa(23) }, now)).toBe(true);
    expect(relanceEligible({ ...base, createdAt: ilYa(23.5) }, now)).toBe(false);
  });
  it("jamais deux fois", () => expect(relanceEligible({ ...base, dejaEnvoyee: true }, now)).toBe(false));
  it("respecte la désinscription", () => expect(relanceEligible({ ...base, refusEmails: true }, now)).toBe(false));
  it("exige un email", () => {
    expect(relanceEligible({ ...base, email: null }, now)).toBe(false);
    expect(relanceEligible({ ...base, email: "" }, now)).toBe(false);
  });
});
