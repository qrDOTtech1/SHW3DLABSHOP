import { describe, it, expect } from "vitest";
import { COLONNES_RAPPORT, csvPostal, decouper, etapes, geocoder, gpx, haversineKm, liensGoogleMaps, lireBan, longueurTrajet, ordreTournee, texteMot } from "@/lib/postal";

const D = { lat: 48.84, lon: 2.5 };

describe("postal : distances et tournée", () => {
  it("haversine : Paris - Lyon ~ 392 km", () => {
    expect(haversineKm({ lat: 48.8566, lon: 2.3522 }, { lat: 45.764, lon: 4.8357 })).toBeGreaterThan(385);
    expect(haversineKm(D, D)).toBe(0);
  });
  it("ordre : points alignés visités du plus proche au plus loin", () => {
    const pts = [0.05, 0.01, 0.03, 0.02, 0.04].map((d) => ({ lat: D.lat, lon: D.lon + d }));
    expect(ordreTournee(D, pts)).toEqual([1, 3, 2, 4, 0]);
    expect(ordreTournee(D, [])).toEqual([]);
  });
  it("2-opt ne rallonge jamais le plus proche voisin et visite chaque point une fois", () => {
    let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const pts = Array.from({ length: 40 }, () => ({ lat: D.lat + rnd() * 0.05, lon: D.lon + rnd() * 0.05 }));
    const o = ordreTournee(D, pts);
    expect([...o].sort((a, b) => a - b)).toEqual(pts.map((_, i) => i));
    // borne grossière : pas pire que l'ordre d'origine
    expect(longueurTrajet(D, pts, o)).toBeLessThanOrEqual(longueurTrajet(D, pts, pts.map((_, i) => i)));
  });
  it("étapes : cumul avec détour x1,3 et vitesse du mode", () => {
    const p = { lat: D.lat, lon: D.lon + 0.01 };
    const [e] = etapes(D, [p], "pied");
    expect(e.cumulKm).toBeCloseTo(haversineKm(D, p) * 1.3, 6);
    expect(e.cumulMin).toBeCloseTo((e.cumulKm / 4.5) * 60, 6);
  });
});

describe("postal : exports", () => {
  it("Google Maps : tranches de 10, chaque tranche repart du dernier arrêt", () => {
    const pts = Array.from({ length: 23 }, (_, i) => ({ lat: 48 + i / 100, lon: 2 }));
    const l = liensGoogleMaps(D, pts, "velo");
    expect(l).toHaveLength(3);
    const u = new URL(l[1]);
    expect(u.searchParams.get("origin")).toBe("48.090000,2.000000");
    expect(u.searchParams.get("destination")).toBe("48.190000,2.000000");
    expect(u.searchParams.get("waypoints")!.split("|")).toHaveLength(9);
    expect(u.searchParams.get("travelmode")).toBe("bicycling");
    expect(new URL(l[2]).searchParams.get("waypoints")!.split("|")).toHaveLength(2);
    expect(decouper([1, 2, 3], 2)).toEqual([[1, 2], [3]]);
  });
  it("GPX : points de passage + route, XML échappé", () => {
    const g = gpx("Lot <1>", D, [{ lat: 48.85, lon: 2.51, nom: "A & B" }]);
    expect(g).toContain("<wpt lat=\"48.85\" lon=\"2.51\"><name>1. A &amp; B</name>");
    expect(g).toContain("<rtept lat=\"48.84\" lon=\"2.5\"><name>Départ</name>");
    expect(g).toContain("Lot &lt;1&gt;");
  });
  it("CSV rapport : BOM, `;`, entête exacte, guillemets si besoin", () => {
    const c = csvPostal(COLONNES_RAPPORT, [["a;b", "2026-12-16", "Steven", 3, 1, 0, "0.00", "imprime"]]);
    expect(c.startsWith("﻿lot;date;responsable;prospects;cartes_revendiquees;commandes;ca_attribue;statut\r\n")).toBe(true);
    expect(c).toContain('"a;b";2026-12-16');
  });
});

describe("postal : géocodage BAN", () => {
  const rep = (score: number) => ({ features: [{ geometry: { coordinates: [2.5, 48.84] }, properties: { score } }] });
  it("accepte un score >= 0,5, refuse en dessous", () => {
    expect(lireBan(rep(0.8))).toEqual({ lat: 48.84, lon: 2.5 });
    expect(lireBan(rep(0.3))).toBeNull();
    expect(lireBan({ features: [] })).toBeNull();
  });
  it("ne lève jamais d'erreur si l'API tombe", async () => {
    expect(await geocoder("1 rue x", (async () => { throw new Error("réseau"); }) as unknown as typeof fetch)).toBeNull();
    expect(await geocoder("1 rue x", (async () => new Response(JSON.stringify(rep(0.9)))) as unknown as typeof fetch)).toEqual({ lat: 48.84, lon: 2.5 });
  });
});

describe("postal : texte du mot", () => {
  it("code, métier, ville, désinscription et email du responsable", () => {
    const t = texteMot({ responsable: "Hugo", metier: "coiffeurs", ville: "Vannes", code: "ABC123", jeton: "j-1" });
    expect(t.code).toBe("Votre code : ABC123");
    expect(t.apres.join(" ")).toContain("Vous faites partie des professionnels de Vannes que nous avons choisis");
    expect(t.apres.join(" ")).not.toMatch(/10 premiers/);
    expect(t.ton).toBe("mix");
    expect(t.avant.join(" ")).toContain("de Vannes");
    expect(t.apres.join(" ")).toContain("hugo@shw3d.pro");
    expect(t.rgpd).toContain("shw3d.pro/desinscription/j-1");
  });
});

import { tonMot, metierPluriel } from "@/lib/postal";
describe("ton du mot selon le métier", () => {
  it("May pour les métiers techniques, Clarkson pour la restauration, mélange sinon", () => {
    expect(tonMot("garage automobile")).toBe("may");
    expect(tonMot("artisan batiment")).toBe("may");
    expect(tonMot("restaurant")).toBe("clarkson");
    expect(tonMot("coiffeur / barbier")).toBe("mix");
    expect(metierPluriel("coiffeur / barbier")).toBe("salons");
    expect(metierPluriel("inconnu")).toBe("professionnels");
  });
});

import { lirePhoton, lireNominatim } from "@/lib/postal";
describe("géocodeurs de secours", () => {
  it("lit Photon et Nominatim", () => {
    expect(lirePhoton({ features: [{ geometry: { coordinates: [2.45, 48.79] } }] })).toEqual({ lon: 2.45, lat: 48.79 });
    expect(lireNominatim([{ lat: "48.79", lon: "2.45" }])).toEqual({ lat: 48.79, lon: 2.45 });
    expect(lireNominatim([])).toBeNull();
  });
  it("passe à Photon quand la BAN ne trouve rien", async () => {
    const f = (async (u: string) => ({ ok: true, json: async () => u.includes("data.gouv") ? { features: [] } : { features: [{ geometry: { coordinates: [2.4, 48.8] } }] } })) as unknown as typeof fetch;
    expect(await geocoder("1 rue X 94000 Créteil", f)).toEqual({ lon: 2.4, lat: 48.8 });
  });
});
