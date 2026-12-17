import { describe, expect, it } from "vitest";
import {
  cartesDuLot, chercher, codeDepuisLien, deciderAction, libelleCarte, libelleStatut, LOT_COMMANDES, LOT_TOUTES,
  prenomProfil, progression, TEXTES, type CarteAtelier,
} from "@/lib/nfc-atelier";

const carte = (p: Partial<CarteAtelier>): CarteAtelier => ({
  code: "abcd2345", nom: null, metier: null, ville: null, lot: null, commande: null, aFabriquer: false, produit: null,
  suspendu: false, puceEcriteLe: null, puceEcritePar: null, puceVerifieeLe: null, ...p,
});

describe("codeDepuisLien", () => {
  it("accepte http/https, www, barre finale, majuscules, paramètres", () => {
    expect(codeDepuisLien("https://shw3d.pro/r/abcd2345")).toBe("abcd2345");
    expect(codeDepuisLien("http://www.shw3d.pro/r/abcd2345/")).toBe("abcd2345");
    expect(codeDepuisLien("HTTPS://SHW3D.PRO/R/ABCD2345")).toBe("abcd2345");
    expect(codeDepuisLien("  shw3d.pro/r/abcd2345?src=qr  ")).toBe("abcd2345");
  });
  it("refuse le reste", () => {
    expect(codeDepuisLien("https://shw3d.pro/r/abcd2345/qr")).toBeNull();
    expect(codeDepuisLien("https://shw3d.pro/boutique")).toBeNull();
    expect(codeDepuisLien("bonjour")).toBeNull();
    expect(codeDepuisLien("")).toBeNull();
    expect(codeDepuisLien(null)).toBeNull();
  });
});

describe("deciderAction", () => {
  it("puce vide → écrire", () => {
    expect(deciderAction(null, "abcd2345")).toEqual({ action: "ecrire", raison: "vide" });
    expect(deciderAction({ liens: [""] }, "abcd2345")).toEqual({ action: "ecrire", raison: "vide" });
  });
  it("contenu étranger → écrire", () => {
    expect(deciderAction({ liens: ["https://exemple.fr"] }, "abcd2345")).toEqual({ action: "ecrire", raison: "etranger" });
  });
  it("même carte → déjà ok (casse ignorée)", () => {
    expect(deciderAction({ liens: ["https://shw3d.pro/r/ABCD2345/"] }, "abcd2345")).toEqual({ action: "deja-ok" });
  });
  it("autre carte → conflit", () => {
    expect(deciderAction({ liens: ["https://shw3d.pro/r/zzzz9999"] }, "abcd2345")).toEqual({ action: "conflit", codeActuel: "zzzz9999" });
    expect(deciderAction({ liens: ["https://shw3d.pro/r/abcd2345", "https://shw3d.pro/r/zzzz9999"] }, "abcd2345").action).toBe("conflit");
  });
  it("hôte de la boutique imposé : /r/ d'un autre site = étranger", () => {
    expect(deciderAction({ liens: ["https://autre.fr/r/zzzz9999"] }, "abcd2345", "shw3d.pro").action).toBe("ecrire");
  });
});

describe("libellés", () => {
  it("le commerce d'abord, puis métier · ville, le code à part", () => {
    expect(libelleCarte(carte({ nom: "Au Petit Duc", metier: "Boulangerie", ville: "Fontenay", lot: "Tournée 1" })))
      .toEqual({ titre: "Au Petit Duc", detail: "Boulangerie · Fontenay", code: "abcd2345" });
  });
  it("carte anonyme : produit puis lot", () => {
    expect(libelleCarte(carte({ produit: "Carte offerte", lot: "Lot 2026-12-16" })))
      .toEqual({ titre: "Carte offerte", detail: "Lot 2026-12-16", code: "abcd2345" });
  });
  it("statut", () => {
    expect(libelleStatut(carte({}))).toBe("puce à écrire");
    expect(libelleStatut(carte({ puceEcriteLe: "2026-12-17T10:00:00Z", puceEcritePar: "Hugo" }))).toBe("écrite ✓ le 17/12 par Hugo");
    expect(libelleStatut(carte({ puceEcriteLe: "2026-12-17T10:00:00Z", puceEcritePar: "Steven", puceVerifieeLe: "2026-12-17T10:00:00Z" })))
      .toBe("vérifiée ✓ le 17/12 par Steven");
  });
  it("textes : nom repris dans succès et conflit", () => {
    expect(TEXTES.ecrire.succes("Car Clean Bio")).toContain("Puce OK : Car Clean Bio");
    expect(TEXTES.ecrire.conflit("Au Petit Duc")).toContain("Au Petit Duc");
    expect(TEXTES.fini(10)).toContain("10 sur 10");
  });
  it("prénom du profil", () => {
    expect(prenomProfil("Steven Franco", "s@x.fr")).toBe("Steven");
    expect(prenomProfil(null, "hugo.bourgain@x.fr")).toBe("Hugo");
  });
});

describe("lots et progression", () => {
  const liste = [
    carte({ code: "aaaa1111", lot: "L1", puceEcriteLe: "2026-12-17T10:00:00Z" }),
    carte({ code: "bbbb2222", lot: "L1", puceVerifieeLe: "2026-12-17T10:00:00Z", puceEcriteLe: "2026-12-17T10:00:00Z" }),
    carte({ code: "cccc3333", lot: "L1", nom: "Garage Élan", ville: "Vincennes" }),
    carte({ code: "dddd4444", lot: "L1", suspendu: true }),
    carte({ code: "eeee5555", aFabriquer: true }),
  ];
  it("progression ignore les cartes désactivées", () => {
    const p = progression(cartesDuLot(liste, "L1"));
    expect(p).toMatchObject({ faites: 2, verifiees: 1, total: 3, restantes: 1, texte: "2 / 3 puces écrites" });
  });
  it("filtres de lot", () => {
    expect(cartesDuLot(liste, LOT_TOUTES)).toHaveLength(5);
    expect(cartesDuLot(liste, LOT_COMMANDES).map((c) => c.code)).toEqual(["eeee5555"]);
  });
  it("recherche sans accents", () => {
    expect(chercher(liste, "elan").map((c) => c.code)).toEqual(["cccc3333"]);
    expect(chercher(liste, "BBBB").map((c) => c.code)).toEqual(["bbbb2222"]);
  });
});

import { diagnosticNfc } from "@/lib/nfc-atelier";
describe("diagnostic NFC", () => {
  it("repère les navigateurs intégrés, Samsung et iPhone", () => {
    expect(diagnosticNfc("Mozilla/5.0 (Linux; Android 14; SM-S911B; wv) AppleWebKit Chrome/120 Mobile", true)).toContain("DANS une autre appli");
    expect(diagnosticNfc("Mozilla/5.0 (Linux; Android 14) SamsungBrowser/24.0 Chrome/117", true)).toContain("Samsung Internet");
    expect(diagnosticNfc("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)", true)).toContain("Apple");
    expect(diagnosticNfc("Mozilla/5.0 (Linux; Android 10) Chrome/80.0 Mobile", true)).toContain("trop ancien");
  });
});
