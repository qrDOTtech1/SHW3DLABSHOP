import { describe, it, expect } from "vitest";
import { DETOUR, haversineKm, MODES } from "@/lib/postal";
import { aFaire, arretPlusProche, compterResultats, estResultat, lienGoogle, lienWaze, majProspect, progression, resteAParcourir, resumeAction, suivant, type Arret, type EtatProspect } from "@/lib/tournee";

const A: Arret = { id: "a", lat: 48.85, lon: 2.35, resultat: null };
const B: Arret = { id: "b", lat: 48.86, lon: 2.36, resultat: "remis" };
const C: Arret = { id: "c", lat: 48.87, lon: 2.37, resultat: null };
const D: Arret = { id: "d", lat: null, lon: null, resultat: null };
const E: Arret = { id: "e", lat: 48.80, lon: 2.30, resultat: null, stop: true };

describe("tournée : progression", () => {
  it("compte les arrêts faits, refus préalables compris", () => {
    expect(progression([A, B, C, D, E])).toEqual({ faits: 2, total: 5, restants: 3, pourcent: 40 });
    expect(progression([])).toEqual({ faits: 0, total: 0, restants: 0, pourcent: 100 });
  });
  it("à faire = sans résultat et pas « ne plus contacter »", () => {
    expect([A, B, D, E].map(aFaire)).toEqual([true, false, true, false]);
  });
  it("suivant : saute les arrêts faits et boucle", () => {
    expect(suivant([A, B, C], 0)).toBe(2);
    expect(suivant([A, B, C], 2)).toBe(0);
    expect(suivant([B, { ...A, resultat: "bal" }], 0)).toBe(-1);
  });
  it("compterResultats ignore les valeurs inconnues", () => {
    expect(compterResultats(["remis", "bal", "bal", "absent", null, "x", "refus", "introuvable"])).toEqual({ remis: 1, bal: 2, absent: 1, refus: 1, introuvable: 1 });
    expect(estResultat("bal")).toBe(true);
    expect(estResultat("toString")).toBe(false);
  });
});

describe("tournée : distances", () => {
  it("arrêt le plus proche parmi les arrêts à faire localisés", () => {
    const pos = { lat: 48.861, lon: 2.361 };   // tout près de B, mais B est fait
    const r = arretPlusProche(pos, [A, B, C, D, E]);
    expect(r?.arret.id).toBe("c");
    expect(r!.km).toBeCloseTo(haversineKm(pos, C as { lat: number; lon: number }), 6);
    expect(arretPlusProche(pos, [B, D, E])).toBeNull();
  });
  it("reste à parcourir : position puis arrêts à faire dans l'ordre, détour et vitesse du mode", () => {
    const pos = { lat: 48.84, lon: 2.34 };
    const r = resteAParcourir(pos, [A, B, C, D], "pied");
    const km = (haversineKm(pos, A as never) + haversineKm(A as never, C as never)) * DETOUR;
    expect(r.km).toBeCloseTo(km, 6);
    expect(r.minutes).toBeCloseTo((km / MODES.pied.kmh) * 60, 6);
    expect(resteAParcourir(null, [A], "velo").km).toBe(0);
    expect(resteAParcourir(null, [B], "voiture")).toEqual({ km: 0, minutes: 0 });
  });
  it("liens de navigation", () => {
    expect(lienGoogle({ lat: 48.85, lon: 2.35 }, "velo")).toBe("https://www.google.com/maps/dir/?api=1&destination=48.850000,2.350000&travelmode=bicycling");
    expect(lienWaze({ lat: 48.85, lon: 2.35 })).toBe("https://waze.com/ul?ll=48.850000,2.350000&navigate=yes");
  });
});

describe("tournée : résultat -> prospect", () => {
  const now = new Date("2026-12-17T10:00:00Z");
  const avant: EtatProspect = { statut: "a_contacter", prochaineAction: null, distribueLe: null, geoEchec: false, notes: "" };
  it("remis et BAL : distribué, contacté, relance J+14", () => {
    for (const r of ["remis", "bal"] as const) {
      const m = majProspect(r, avant, now);
      expect(m).toMatchObject({ tourneeResultat: r, tourneeLe: now, distribueLe: now, statut: "contacte" });
      expect((m as { prochaineAction: Date }).prochaineAction.toISOString()).toBe("2026-12-31T10:00:00.000Z");
    }
    const deja = new Date("2026-12-01");
    expect(majProspect("bal", { ...avant, distribueLe: deja }, now)).toMatchObject({ distribueLe: deja });
  });
  it("absent : statut inchangé, à repasser", () => {
    expect(majProspect("absent", avant, now)).toEqual({ tourneeResultat: "absent", tourneeLe: now });
  });
  it("refus : ne plus contacter", () => {
    expect(majProspect("refus", avant, now)).toEqual({ tourneeResultat: "refus", tourneeLe: now, statut: "stop", prochaineAction: null });
  });
  it("introuvable : géocodage en échec et note ajoutée", () => {
    const m = majProspect("introuvable", { ...avant, notes: "Ancienne note" }, now, "numéro 12 inexistant") as { geoEchec: boolean; notes: string };
    expect(m.geoEchec).toBe(true);
    expect(m.notes).toMatch(/^Ancienne note\nTournée .* : adresse introuvable \(numéro 12 inexistant\)$/);
  });
  it("résumé de l'échange", () => {
    expect(resumeAction("Lot A", "bal", "")).toBe("Tournée Lot A : Déposé dans la boîte aux lettres");
    expect(resumeAction("Lot A", "absent", "rideau baissé", "/p/1")).toBe("Tournée Lot A : Fermé / absent (repasser) [rideau baissé] Photo de preuve : /p/1");
  });
});
