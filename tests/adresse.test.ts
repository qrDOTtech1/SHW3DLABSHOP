import { describe, it, expect } from "vitest";
import { banConfirme, depuisBan, formaterAdresse, urlRechercheBan, validerManuelle } from "@/lib/adresse";

const F = {
  geometry: { coordinates: [2.347, 48.859] },
  properties: { id: "75101_0001_00008", label: "8 Rue de Rivoli 75001 Paris", name: "8 Rue de Rivoli",
    housenumber: "8", street: "Rue de Rivoli", postcode: "75001", city: "Paris", citycode: "75101" },
};

describe("adresse", () => {
  it("convertit une feature BAN", () => {
    const a = depuisBan(F)!;
    expect(a).toMatchObject({ mode: "ban", rue: "8 Rue de Rivoli", cp: "75001", ville: "Paris", pays: "France", lat: 48.859, lon: 2.347, banId: "75101_0001_00008" });
  });
  it("reconstruit la rue sans name, refuse une feature incomplète", () => {
    expect(depuisBan({ properties: { housenumber: "3", street: "Rue X", postcode: "13001", city: "Marseille" } })!.rue).toBe("3 Rue X");
    expect(depuisBan({ properties: { name: "Rue X" } })).toBeNull();
    expect(depuisBan({})).toBeNull();
  });
  it("formate avec et sans complément", () => {
    const a = { rue: "8 Rue de Rivoli", complement: "Bât. B, 3e étage", cp: "75001", ville: "Paris", pays: "France" };
    expect(formaterAdresse(a)).toBe("8 Rue de Rivoli\nBât. B, 3e étage\n75001 Paris\nFrance");
    expect(formaterAdresse({ ...a, complement: " " })).toBe("8 Rue de Rivoli\n75001 Paris\nFrance");
  });
  it("valide la saisie manuelle", () => {
    const ok = { rue: "12 rue des Lilas", cp: "97400", ville: "Saint-Denis", pays: "France" };
    expect(validerManuelle(ok)).toBeNull();
    expect(validerManuelle({ ...ok, cp: "974" })).toMatch(/5 chiffres/);
    expect(validerManuelle({ ...ok, cp: "1000", pays: "Belgique" })).toBeNull();
    expect(validerManuelle({ ...ok, rue: "" })).toMatch(/rue/);
    expect(validerManuelle({ ...ok, ville: "" })).toMatch(/ville/);
    expect(validerManuelle({ ...ok, pays: "" })).toMatch(/pays/);
  });
  it("confirme par id ou par CP + ville", () => {
    expect(banConfirme({ banId: "75101_0001_00008", cp: "x", ville: "y" }, F)).toBe(true);
    expect(banConfirme({ banId: "autre", cp: "75001", ville: "PARIS" }, F)).toBe(true);
    expect(banConfirme({ banId: "autre", cp: "69001", ville: "Lyon" }, F)).toBe(false);
    expect(banConfirme({ cp: "75001", ville: "Paris" }, undefined)).toBe(false);
  });
  it("construit l'URL", () => {
    expect(urlRechercheBan("8 rue de rivoli")).toBe("https://api-adresse.data.gouv.fr/search/?q=8%20rue%20de%20rivoli&limit=5&autocomplete=1");
  });
});
