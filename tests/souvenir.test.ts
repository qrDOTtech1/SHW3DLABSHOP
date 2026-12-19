import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LIEN_MANQUANT, MODELES, SOUVENIRS, amsRequis, applyModele, defaultConfig, legibilite, libraryPhotos, modelesDe, nfcConfigSchema,
  objetOf, summarize, toEngineSettings } from "@/lib/nfc-catalog";

const LIEN = "https://exemple.fr/playlist";

describe("carte souvenir (prête, pas en vente)", () => {
  it("quatre modèles complets, lisibles, fabriqués avec un changement de bobine à la main", () => {
    expect(modelesDe("souvenir").map(([k]) => k)).toEqual(["souvenir_chanson", "souvenir_mariage", "souvenir_naissance", "souvenir_voyage"]);
    for (const [k] of modelesDe("souvenir")) {
      const c = { ...defaultConfig("souvenir", k), lien: LIEN };
      expect(nfcConfigSchema.safeParse(c).success, k).toBe(true);
      expect(legibilite(c), k).toEqual([]);
      const e = toEngineSettings(c);
      expect(e).toMatchObject({ objet: "souvenir", souvenir: k.replace("souvenir_", ""), qr: 1, logo: "aucun" });
      expect(amsRequis(e)).toBe(false);
      expect(libraryPhotos(c)).toBeNull();
      expect(summarize(c)).toContain("Carte souvenir");
    }
  });
  it("le lien est obligatoire, un texte trop long est refusé", () => {
    const c = defaultConfig("souvenir");
    expect(legibilite(c)).toContain(LIEN_MANQUANT);
    expect(legibilite({ ...c, lien: LIEN, nom: "La plus belle chanson du monde entier" }).length).toBe(1);
  });
  it("mariage : deux prénoms longs tiennent sur deux lignes", () => {
    expect(legibilite({ ...defaultConfig("souvenir", "souvenir_mariage"), lien: LIEN, nom: "Alexandra & Maximilien" })).toEqual([]);
  });
  it("jamais proposée : absente des listes de modèles et du catalogue de la boutique", () => {
    expect(Object.keys(MODELES).some((k) => k.startsWith("souvenir"))).toBe(false);
    for (const f of ["src/lib/bootstrap.ts", "src/app/sitemap.ts", "src/lib/flux-google.ts"]) expect(readFileSync(f, "utf8")).not.toContain("souvenir");
    expect(objetOf("souvenir")).toBe("souvenir");
  });
  it("un modèle ne se mélange pas avec un autre objet", () => {
    expect(defaultConfig("carte", "souvenir_chanson").modele).toBe("mecanique");
    expect(legibilite({ ...defaultConfig("carte"), modele: "souvenir_chanson" })).toHaveLength(1);
    expect(applyModele(defaultConfig("carte"), "souvenir_voyage").modele).toBe("mecanique");
  });
  it("aucune marque dans les textes", () => {
    expect(JSON.stringify(SOUVENIRS)).not.toMatch(/spotify|deezer|youtube|google/i);
  });
});
