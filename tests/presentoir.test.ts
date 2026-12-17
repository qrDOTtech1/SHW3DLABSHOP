import { describe, expect, it } from "vitest";
import { applyModele, applyVariante, defaultConfig, legibilite, libraryPhotos, nfcConfigSchema, objetOf, toEngineSettings } from "@/lib/nfc-catalog";
import { amsRequis, contrasteCouleurs, LIEN_MANQUANT, MODELES, QR_TROP_PETIT, qrPossible } from "@/lib/nfc-catalog";
import { FAQ_PRESENTOIR, METIERS_PRESENTOIR } from "@/lib/presentoir";

describe("présentoir avis Google", () => {
  it("a sa propre catégorie et un objet du moteur", () => {
    expect(objetOf("presentoir")).toBe("presentoir");
    expect(objetOf("card_holder")).toBe("support");
  });
  it("config par défaut : établissement, phrase d'avis, QR, lien à saisir", () => {
    const c = defaultConfig("presentoir", "restaurant");
    expect(c.nom).toBe("Le Bistrot du Port");
    expect(c.ligne2).toBe("Laissez-nous un avis");
    expect(c.qr).toBe(true);
    expect(c.contact.mode).toBe("lien");
    expect(nfcConfigSchema.parse(c).objet).toBe("presentoir");
    expect(legibilite(c).some((x) => x.includes("lien"))).toBe(true);           // lien d'avis obligatoire
    expect(legibilite({ ...c, lien: "https://g.page/r/abc/review" })).toEqual([]);
  });
  it("variante : phrase et étoiles suivent, sauf phrase réécrite", () => {
    const c = defaultConfig("presentoir", "restaurant");
    const w = applyVariante(c, "wifi");
    expect(w.ligne2).toBe("Wi-Fi gratuit");
    expect(w.etoiles).toBe(false);
    expect(applyVariante({ ...c, ligne2: "Votre avis compte" }, "instagram").ligne2).toBe("Votre avis compte");
  });
  it("réglages moteur : plaque, variante, étoiles, sans format de carte", () => {
    const e = toEngineSettings({ ...defaultConfig("presentoir", "coiffure"), lien: "https://g.page/r/x/review", plaque: "carre" });
    expect(e).toMatchObject({ objet: "presentoir", plaque: "carre", variante: "avis", etoiles: 1, qr: 1, largeur: 120 });
    expect(e.format).toBeUndefined();
  });
  it("photos de bibliothèque seulement pour le design du modèle", () => {
    const c = defaultConfig("presentoir", "restaurant");
    expect(libraryPhotos(c)?.trois_quarts).toBe("/nfc-photos/presentoir-restaurant-trois_quarts.jpg");
    expect(libraryPhotos({ ...c, plaque: "carre" })).toBeNull();
    const w = applyVariante(c, "wifi");
    expect(libraryPhotos(w)?.trois_quarts).toBe("/nfc-photos/presentoir-restaurant-vwifi-trois_quarts.jpg");
    expect(libraryPhotos({ ...w, ligne2: "Autre phrase" })).toBeNull();
  });
  it("changer de modèle garde le nom saisi", () => {
    const c = { ...defaultConfig("presentoir", "restaurant"), nom: "Chez Léa" };
    expect(applyModele(c, "coiffure").nom).toBe("Chez Léa");
  });
  it("QR : contraste des deux couleurs", () => {
    expect(contrasteCouleurs("#1d1d1f", "#f4f2ee")).toBeGreaterThan(15);
    expect(contrasteCouleurs("#3a3d42", "#3a3d42")).toBeCloseTo(1);
    const c = { ...defaultConfig("presentoir", "restaurant"), lien: "https://g.page/r/x/review" };
    expect(legibilite({ ...c, fond: c.accent })).toContain("Ces deux couleurs sont trop proches pour que le QR code se lise : choisissez une couleur nettement plus claire ou plus foncée.");
  });
  it("commandes AMS : couleurs « détails séparés » -> atelier de Hugo", () => {
    const details = Object.keys(MODELES).find((k) => MODELES[k].carte.couleurs === "details")!;
    const hauteur = Object.keys(MODELES).find((k) => MODELES[k].carte.couleurs === "hauteur")!;
    expect(details).toBeTruthy();
    expect(amsRequis({ objet: "carte", modele: details })).toBe(true);
    expect(amsRequis({ objet: "carte", modele: details, unicolore: true })).toBe(false);
    expect(amsRequis({ objet: "carte", modele: hauteur })).toBe(false);
    const packDetails = Object.keys(MODELES).find((k) => MODELES[k].carte.couleurs !== "details" && ["porte_cle", "support"].some((o) => (MODELES[k] as unknown as Record<string, { couleurs?: string }>)[o].couleurs === "details"));
    if (packDetails) expect(amsRequis({ objet: "carte", modele: packDetails, pack: [{ objet: "porte_cle" }, { objet: "support" }] })).toBe(true);
    expect(amsRequis(null)).toBe(false);
  });
  it("QR qui ne tient pas : jamais commandable (porte-clé, support)", () => {
    const petit = Object.keys(MODELES).find((k) => MODELES[k].porte_cle.qr_tient === false)!;
    expect(petit).toBeTruthy();
    const cle = defaultConfig("porte_cle", petit, true);                  // porte-clé QR seul
    expect(qrPossible(cle)).toBe(false);
    expect(legibilite(cle)).toContain(QR_TROP_PETIT);
    const nfc = { ...defaultConfig("porte_cle", petit), qr: true };       // avec la puce : QR retiré à l'export
    expect(qrPossible(nfc)).toBe(true);
    expect(legibilite(nfc)).not.toContain(QR_TROP_PETIT);
    expect(toEngineSettings(nfc).qr).toBe(0);
    expect(Object.values(MODELES).every((m) => m.presentoir.qr_tient)).toBe(true);
  });
  it("présentoir sans lien : seule la remarque du lien (la photo exacte se calcule quand même)", () => {
    const c = { ...defaultConfig("presentoir", "restaurant"), surface: "lisse" as const, fond: defaultConfig("presentoir", "restaurant").accent, accent: defaultConfig("presentoir", "restaurant").fond };
    expect(legibilite(c)).toEqual([LIEN_MANQUANT]);
    expect(libraryPhotos({ ...c, lien: "https://shw3d.pro/r/exemple" })).toBeNull();     // rendu exact demandé
    expect(toEngineSettings({ ...c, lien: "https://shw3d.pro/r/exemple" })).toMatchObject({ objet: "presentoir", finition: "grave" });
  });
  it("pages : métiers et FAQ", () => {
    expect(METIERS_PRESENTOIR.length).toBeGreaterThanOrEqual(6);
    expect(new Set(METIERS_PRESENTOIR.map((m) => m.slug)).size).toBe(METIERS_PRESENTOIR.length);
    expect(FAQ_PRESENTOIR.length).toBeGreaterThanOrEqual(6);
  });
});
