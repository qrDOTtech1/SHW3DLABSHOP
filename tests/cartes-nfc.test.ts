import { describe, it, expect } from "vitest";
import { aLaMinute, appareilDepuisUA, csv, etatOffre, genererCodeReclamation, limiteReclamation, normaliserCode } from "@/lib/cartes-nfc";

const J = 86400_000, t0 = new Date("2026-12-15T12:00:00Z");
const offerte = { codeReclamation: "K7M2Q9X", customerId: null, bookingId: null, premierScan: null, createdAt: new Date(t0.getTime() - 100 * J) };

describe("cartes offertes", () => {
  it("code de réclamation lisible, sans caractères ambigus", () => {
    const c = genererCodeReclamation();
    expect(c).toMatch(/^[A-HJKMNP-Z2-9]{7}$/);
    expect(new Set(Array.from({ length: 200 }, () => genererCodeReclamation())).size).toBe(200);
    expect(normaliserCode(" k7m-2q9 x ")).toBe("K7M2Q9X");
  });
  it("valable 1 an à compter de la création", () => {
    expect(etatOffre(offerte, t0)).toBe("stock");
    expect(etatOffre({ ...offerte, premierScan: new Date(t0.getTime() - 10 * J) }, t0)).toBe("en_attente");
    expect(etatOffre({ ...offerte, createdAt: new Date(t0.getTime() - 366 * J) }, t0)).toBe("expiree");
    expect(etatOffre({ ...offerte, createdAt: new Date(t0.getTime() - 364 * J), premierScan: t0 }, t0)).toBe("en_attente");
    expect(etatOffre({ ...offerte, customerId: "c1", createdAt: new Date(t0.getTime() - 400 * J) }, t0)).toBe("reclamee");
    expect(etatOffre({ ...offerte, codeReclamation: null }, t0)).toBeNull();
    expect(limiteReclamation(offerte).getTime()).toBe(offerte.createdAt.getTime() + 365 * J);
  });

});

describe("suivi des scans (RGPD)", () => {
  it("type d'appareil, robots ignorés", () => {
    expect(appareilDepuisUA("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)")).toBe("ios");
    expect(appareilDepuisUA("Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/131")).toBe("android");
    expect(appareilDepuisUA("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131")).toBe("autre");
    expect(appareilDepuisUA("WhatsApp/2.24")).toBeNull();
    expect(appareilDepuisUA("facebookexternalhit/1.1")).toBeNull();
    expect(appareilDepuisUA("Googlebot/2.1")).toBeNull();
    expect(appareilDepuisUA("")).toBeNull();
  });
  it("date arrondie à la minute", () => {
    expect(aLaMinute(new Date("2026-12-15T12:34:56.789Z")).toISOString()).toBe("2026-12-15T12:34:00.000Z");
  });
  it("CSV compatible Excel", () => {
    expect(csv(["A", "B"], [["x;y", 'il dit "oui"']])).toBe('\uFEFF"A";"B"\r\n"x;y";"il dit ""oui"""');
  });
});
