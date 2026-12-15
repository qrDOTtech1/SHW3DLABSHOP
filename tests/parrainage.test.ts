import { describe, it, expect, vi, beforeEach } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/mailer", () => ({ sendEmail: vi.fn(async () => null) }));

const etat = { parrain: null as null | object, dejaClient: 0, adresses: [] as { shippingAddress: string }[], annee: 0 };
vi.mock("@/lib/db", () => ({
  db: {
    customer: { findFirst: vi.fn(async () => etat.parrain) },
    booking: { count: vi.fn(async () => etat.dejaClient), findMany: vi.fn(async () => etat.adresses) },
    parrainage: { count: vi.fn(async () => etat.annee) },
  },
}));

const PARRAIN = { id: "p1", email: "lea@salon.fr", phone: "06 12 34 56 78", bookings: [{ shippingAddress: "12 rue de la Paix, 56000 Vannes" }] };

describe("parrainage : garde-fous", () => {
  beforeEach(() => { etat.parrain = PARRAIN; etat.dejaClient = 0; etat.adresses = []; etat.annee = 0; });

  it("accepte un nouveau client au-dessus du minimum", async () => {
    const { verifierCode } = await import("@/lib/parrainage");
    expect(await verifierCode("b", "LEA-A4K9", { email: "paul@garage.fr", telephone: "0699999999", adresse: "3 av. Foch, Lorient" }, 2500)).toEqual({ parrainId: "p1" });
  });
  it("refuse sous 20 €, l'auto-parrainage (email, téléphone, adresse), un ancien client et au-delà du plafond", async () => {
    const { verifierCode } = await import("@/lib/parrainage");
    const f = { email: "paul@garage.fr", telephone: "0699999999", adresse: "3 av. Foch, Lorient" };
    expect(await verifierCode("b", "LEA-A4K9", f, 900)).toHaveProperty("error");
    expect(await verifierCode("b", "LEA-A4K9", { ...f, email: "LEA@salon.fr" }, 2500)).toHaveProperty("error");
    expect(await verifierCode("b", "LEA-A4K9", { ...f, telephone: "+33 6 12 34 56 78" }, 2500)).toHaveProperty("error");
    expect(await verifierCode("b", "LEA-A4K9", { ...f, adresse: "12 Rue de la Paix 56000 VANNES" }, 2500)).toHaveProperty("error");
    etat.dejaClient = 1;
    expect(await verifierCode("b", "LEA-A4K9", f, 2500)).toHaveProperty("error");
    etat.dejaClient = 0; etat.annee = 10;
    expect(await verifierCode("b", "LEA-A4K9", f, 2500)).toHaveProperty("error");
    etat.parrain = null;
    expect(await verifierCode("b", "XX-0000", f, 2500)).toHaveProperty("error");
  });
});
