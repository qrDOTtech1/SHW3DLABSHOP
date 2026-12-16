import { describe, it, expect } from "vitest";
import { serialiserLots } from "@/lib/atelier-postal";

describe("API atelier : tournées postales", () => {
  it("cartes du lot dans l'ordre, code secret et lien court", () => {
    const lot = { id: "L1", nom: "Tournée 1", creeLe: new Date("2026-12-15T10:00:00Z"), statut: "preparation", responsable: "Steven", imprimeLe: null };
    const p = (o: number, code: string | null, lotId = "L1") => ({ lotCourrierId: lotId, lotOrdre: o, entreprise: `E${o}`, nom: "", metier: "coiffure", ville: "Fontenay", carteCode: code });
    const [l] = serialiserLots([lot], [p(2, "bbb"), p(1, "aaa"), p(3, null), p(4, "zzz", "L2")], new Map([["aaa", "SECRET1"]]), "https://shw3d.pro/");
    expect(l.cartes.map((c) => c.code)).toEqual(["aaa", "bbb"]);
    expect(l.cartes[0]).toMatchObject({ entreprise: "E1", code_secret: "SECRET1", lien: "https://shw3d.pro/r/aaa" });
    expect(l.cartes[1].code_secret).toBeNull();
    expect(l.cree).toBe("2026-12-15T10:00:00.000Z");
  });
});
