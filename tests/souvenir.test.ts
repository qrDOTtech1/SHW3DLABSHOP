import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LIEN_SOUVENIR, MODELES, SOUVENIRS, amsRequis, applyModele, defaultConfig, legibilite, libraryPhotos, modelesDe, nfcConfigSchema,
  objetOf, productImage, summarize, supplement, toEngineSettings, vignetteModele } from "@/lib/nfc-catalog";

const lire = (f: string) => readFileSync(f, "utf8").replace(/\r\n/g, "\n");
const LIEN = "https://exemple.fr/playlist";

describe("carte souvenir", () => {
  it("quatre modèles complets, lisibles, fabriqués avec un changement de bobine à la main", () => {
    expect(modelesDe("souvenir").map(([k]) => k)).toEqual(["souvenir_chanson", "souvenir_mariage", "souvenir_naissance", "souvenir_voyage"]);
    for (const [k] of modelesDe("souvenir")) {
      const c = { ...defaultConfig("souvenir", k), lien: LIEN };
      expect(nfcConfigSchema.safeParse(c).success, k).toBe(true);
      expect(legibilite(c), k).toEqual([]);
      const e = toEngineSettings(c);
      expect(e).toMatchObject({ objet: "souvenir", souvenir: k.replace("souvenir_", ""), qr: 1, logo: "aucun" });
      expect(amsRequis(e)).toBe(false);
      expect(existsSync("public" + libraryPhotos(c)!.dessus!), k).toBe(true);
      expect(summarize(c)).toContain("Carte souvenir");
    }
  });
  it("le lien est obligatoire, un texte trop long est refusé", () => {
    const c = defaultConfig("souvenir");
    expect(legibilite(c)).toContain(LIEN_SOUVENIR);
    expect(legibilite({ ...c, lien: LIEN, nom: "La plus belle chanson du monde entier" }).length).toBe(1);
  });
  it("mariage : deux prénoms longs tiennent sur deux lignes", () => {
    expect(legibilite({ ...defaultConfig("souvenir", "souvenir_mariage"), lien: LIEN, nom: "Alexandra & Maximilien" })).toEqual([]);
  });
  it("19 €, catégorie « souvenir » connue partout, modèles métier jamais mélangés", () => {
    expect(Object.keys(MODELES).some((k) => k.startsWith("souvenir"))).toBe(false);
    expect(objetOf("souvenir")).toBe("souvenir");
    const b = lire("src/lib/bootstrap.ts");
    expect(b).toMatch(/code: "carte-souvenir"[^}]*priceCents: 1900/);
    for (const f of ["prisma/schema.prisma", "src/lib/validators.ts", "src/app/dashboard/services/page.tsx", "src/app/dashboard/services/service-form.tsx",
      "src/app/configurateur/page.tsx", "src/app/page.tsx", "src/app/b/[slug]/page.tsx", "src/app/b/[slug]/order-wizard.tsx"]) expect(lire(f), f).toContain("souvenir");
    expect(productImage("souvenir", null, "carte-souvenir")).toBe("/nfc-photos/souvenir-chanson-situation.jpg");
    for (const [k] of modelesDe("souvenir")) expect(existsSync("public" + vignetteModele("souvenir", k)), k).toBe(true);
  });
  it("la fiche reste modifiable dans l'admin (1200 mois de modification du lien)", () => {
    expect(lire("src/lib/validators.ts")).toMatch(/contact_mois: [^\n]*max\(1200\)/);
    expect(lire("src/app/dashboard/services/service-form.tsx")).toMatch(/name="contact_mois"[^\n]*max=\{1200\}/);
  });
  it("migration seule dans son fichier (aucune utilisation de la valeur dans la même transaction)", () => {
    const sql = lire("prisma/migrations/20261219150000_carte_souvenir/migration.sql").replace(/--.*$/gm, "").trim();
    expect(sql).toBe(`ALTER TYPE "ServiceCategory" ADD VALUE IF NOT EXISTS 'souvenir';`);
  });
  it("un produit inactif n'apparaît nulle part et ne se commande pas", () => {
    const publics = ["src/app/page.tsx", "src/app/sitemap.ts", "src/app/feed-google.xml/route.ts", "src/app/configurateur/page.tsx",
      "src/app/produits/[code]/page.tsx", "src/app/b/[slug]/page.tsx", "src/app/b/[slug]/actions.ts", "src/app/bi-tag/page.tsx",
      "src/app/pro/[metier]/page.tsx", "src/lib/presentoir.ts", "src/lib/seo.ts"];
    for (const f of publics) {
      const appels = lire(f).split(/db\.service\.find(?:Many|First|Unique)\(/).slice(1);
      expect(appels.length, f).toBeGreaterThan(0);
      for (const a of appels) expect(a.slice(0, 260), f).toContain("isActive: true");
    }
  });
  it("prénoms longs, accentués ou composés acceptés ; texte trop long refusé proprement", () => {
    const noms = ["Jean-Christophe", "Éléonore", "Marie-Amélie", "Anaïs", "Zoë", "François-Xavier"];
    for (const [k] of modelesDe("souvenir")) {
      const d = { ...defaultConfig("souvenir", k), lien: LIEN };
      for (const nom of noms) expect(legibilite({ ...d, nom }), `${k} ${nom}`).toEqual([]);
      expect(legibilite({ ...d, nom: "Jean-Christophe et Marie-Éléonore pour toujours".slice(0, 40).replace(" et ", " avec ") })[0], k).toMatch(/trop long/);
    }
    expect(legibilite({ ...defaultConfig("souvenir", "souvenir_mariage"), lien: LIEN, nom: "Jean-Christophe & Éléonore" })).toEqual([]);
  });
  it("jamais facturée pour une option qui n'existe pas, toujours un lien", () => {
    const c = defaultConfig("souvenir");
    expect(supplement({ ...c, surface: "carbone", lumiere: "fine", grattoir: true })).toBe(supplement(c));
    expect(legibilite({ ...c, contact: { ...c.contact, mode: "carte" } })).toContain(LIEN_SOUVENIR);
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
