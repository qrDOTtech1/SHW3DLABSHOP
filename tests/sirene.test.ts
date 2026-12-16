import { describe, it, expect } from "vitest";
import fixture from "./fixtures/sirene-near-point.json";
import { adressePersonnelle, casseTitre, clesSirene, nafDuMetier, rueSeule, selectionner, trierParDistance, urlSirene, versProspectsSirene, type ReponseSirene } from "@/lib/sirene";

const DATE = new Date("2026-12-17T10:00:00Z");
const DEPART = { lat: 48.8546, lon: 2.4832 };
const tous = () => ((fixture as ReponseSirene).results ?? []).flatMap((r) => versProspectsSirene(r, { metier: "coiffeur / barbier", date: DATE }));

describe("sirene : NAF et URL", () => {
  it("métiers -> NAF", () => {
    expect(nafDuMetier("coiffeur / barbier")).toEqual(["96.02A"]);
    expect(nafDuMetier("artisan batiment")).toEqual(["43.22A", "43.21A", "43.32A", "43.34Z"]);
    expect(nafDuMetier("inconnu")).toEqual([]);
  });
  it("URL : rayon borné à 50 km", () => {
    expect(urlSirene(DEPART, 80, "96.02A", 2)).toBe("https://recherche-entreprises.api.gouv.fr/near_point?lat=48.8546&long=2.4832&radius=50&activite_principale=96.02A&per_page=25&page=2");
  });
});

describe("sirene : mapping", () => {
  it("enseigne en priorité, sinon nom en casse titre ; rue seule ; source avec siret et date", () => {
    const ps = tous();
    const fp = ps.find((p) => p.siret === "40226275201799")!;
    expect(fp).toMatchObject({ entreprise: "Franck Provost", adresse: "Centre Commercial Auchan 1 Avenue du Marechal Joffre", codePostal: "94120", ville: "Fontenay-sous-Bois", metier: "coiffeur / barbier", lat: 48.853963707475, lon: 2.47032891171705 });
    expect(fp.source).toBe("SIRENE (Licence Ouverte) - recherche-entreprises.api.gouv.fr - siret 40226275201799 - 2026-12-17");
    expect(ps.find((p) => p.siret === "91333965100022")!.entreprise).toBe("Kaiss Coiffure");
  });
  it("établissements fermés exclus", () => {
    expect(tous().some((p) => p.siret === "40226275209999")).toBe(false);
    expect(tous()).toHaveLength(4);   // « SARL F.G. » (sans enseigne) est écarté : nom illisible
  });
  it("helpers de texte", () => {
    expect(casseTitre("BOULANGERIE DE L'ÉGLISE")).toBe("Boulangerie de L'Église");
    expect(rueSeule("23 AVENUE DES OLYMPIADES 94120 FONTENAY-SOUS-BOIS", "94120", "FONTENAY-SOUS-BOIS")).toBe("23 Avenue des Olympiades");
  });
});

describe("sirene : filtre entrepreneurs individuels", () => {
  it("EI sans enseigne écarté, EI avec enseigne gardé (commerce), EI du bâtiment écarté", () => {
    expect(adressePersonnelle({ ei: true, enseigne: false, naf: "96.02A" })).toBe(true);
    expect(adressePersonnelle({ ei: true, enseigne: true, naf: "96.02A" })).toBe(false);
    expect(adressePersonnelle({ ei: true, enseigne: true, naf: "43.22A" })).toBe(true);
    expect(adressePersonnelle({ ei: false, enseigne: false, naf: "43.22A" })).toBe(false);
  });
  it("option décochée : Jean Dupont exclu ; cochée : inclus", () => {
    const a = selectionner(tous(), { depart: DEPART, clesExistantes: new Set(), inclureEI: false });
    expect(a.exclusEI).toBe(1);
    expect(a.gardes.map((p) => p.siret)).not.toContain("90000000100011");
    const b = selectionner(tous(), { depart: DEPART, clesExistantes: new Set(), inclureEI: true });
    expect(b.gardes.map((p) => p.siret)).toContain("90000000100011");
  });
});

describe("sirene : doublons et distance", () => {
  it("déjà en base par siret ou par entreprise + ville", () => {
    const cles = new Set([...clesSirene({ siret: "81231013400067" }), ...clesSirene({ entreprise: "Kaiss Coiffure", ville: "Fontenay-sous-Bois" })]);
    const r = selectionner(tous(), { depart: DEPART, clesExistantes: cles, inclureEI: false });
    expect(r.deja).toBe(1);
    expect(r.gardes.map((p) => p.siret).sort()).toEqual(["40226275201799", "90000000200011"]);
  });
  it("doublon interne (même siret deux fois) compté une seule fois", () => {
    const ps = tous();
    const r = selectionner([...ps, ...ps], { depart: DEPART, clesExistantes: new Set(), inclureEI: true });
    expect(r.gardes).toHaveLength(4);
  });
  it("tri du plus proche au plus loin", () => {
    const r = selectionner(tous(), { depart: DEPART, clesExistantes: new Set(), inclureEI: true });
    expect(r.gardes[0].siret).toBe("90000000100011");
    const d = r.gardes.map((p) => p.distanceKm);
    expect([...d].sort((a, b) => a - b)).toEqual(d);
    expect(trierParDistance([{ lat: 49, lon: 2.48 }, { lat: 48.855, lon: 2.483 }], DEPART)[0].lat).toBe(48.855);
  });
});

import { nomIllisible, selectionner as selectionner2 } from "@/lib/sirene";
describe("qualité des résultats SIRENE", () => {
  it("écarte les noms juridiques illisibles", () => {
    expect(nomIllisible("SARL F.G.")).toBe(true);
    expect(nomIllisible("SAS Les Délices du Val")).toBe(false);
    expect(nomIllisible("Joy's Hair")).toBe(false);
  });
  it("une seule boutique par adresse et métier, celle avec enseigne d'abord", () => {
    const base = { codePostal: "94120", ville: "Fontenay-sous-Bois", lat: 48.85, lon: 2.48, metier: "boulangerie", source: "s", naf: "10.71C", ei: false };
    const ps = [
      { ...base, siret: "1", entreprise: "Fournil", adresse: "122 avenue du Marechal Joffre", enseigne: false, dateCreation: "2010-01-01" },
      { ...base, siret: "2", entreprise: "Maison Doree", adresse: "122 Avenue du Marechal Joffre", enseigne: true, dateCreation: "2020-01-01" },
    ];
    const r = selectionner2(ps, { depart: { lat: 48.85, lon: 2.48 }, clesExistantes: new Set(), inclureEI: false });
    expect(r.gardes.map((g) => g.entreprise)).toEqual(["Maison Doree"]);
  });
});
