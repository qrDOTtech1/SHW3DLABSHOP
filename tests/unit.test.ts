import { describe, it, expect, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { computeDeposit, slugify } from "@/lib/utils";
import { serviceSchema, promotionSchema, publicOrderSchema } from "@/lib/validators";
import { MODELES, QR_TROP_PETIT, applyModele, defaultConfig, legibilite, libraryPhotos, summarize, supplement, toEngineSettings, nfcConfigSchema } from "@/lib/nfc-catalog";
import { applyOffers } from "@/lib/offers";


describe("computeDeposit", () => {
  it("returns 0 when deposit not required", () => {
    expect(computeDeposit({ deposit_required: false, deposit_type: "fixed", deposit_value: 2000, price_cents: 8900 })).toBe(0);
  });
  it("fixed deposit returns the value", () => {
    expect(computeDeposit({ deposit_required: true, deposit_type: "fixed", deposit_value: 2000, price_cents: 8900 })).toBe(2000);
  });
  it("percent deposit rounds correctly", () => {
    expect(computeDeposit({ deposit_required: true, deposit_type: "percent", deposit_value: 30, price_cents: 49900 })).toBe(14970);
    expect(computeDeposit({ deposit_required: true, deposit_type: "percent", deposit_value: 33, price_cents: 100 })).toBe(33);
  });
});

describe("slugify", () => {
  it("normalizes accents and spaces", () => {
    expect(slugify("Shine Détailing Pro !")).toBe("shine-detailing-pro");
  });
});

describe("validators", () => {
  it("serviceSchema converts euros and rejects >100% deposits", () => {
    const ok = serviceSchema.safeParse({
      name: "Carte NFC", category: "nfc", price_euros: "29",
      lead_days: "3", deposit_required: true,
      deposit_type: "percent", deposit_value: "30", rebook_after_days: "60", is_active: true,
    });
    expect(ok.success).toBe(true);
    const bad = serviceSchema.safeParse({
      name: "X2", category: "other", price_euros: "10", lead_days: "3",
      deposit_required: true, deposit_type: "percent", deposit_value: "150",
      rebook_after_days: "0", is_active: true,
    });
    expect(bad.success).toBe(false);
  });

  it("promotionSchema enforces code format", () => {
    expect(promotionSchema.safeParse({
      code: "BIENVENUE10", discount_type: "percent", discount_value: "10", usage_limit: "0",
    }).success).toBe(true);
    expect(promotionSchema.safeParse({
      code: "hé hé!", discount_type: "percent", discount_value: "10", usage_limit: "0",
    }).success).toBe(false);
  });

  it("publicOrderSchema rejects forged payloads and requires an address for shipping", () => {
    expect(publicOrderSchema.safeParse({
      service_id: "not-a-uuid", quantity: 1, delivery_method: "pickup",
      customer_name: "K", customer_email: "bad",
    }).success).toBe(false);
    const base = {
      service_id: "3f1f6c1e-8a53-4c9e-9a38-5a1c6d4e2b10", quantity: "2",
      customer_name: "Karim", customer_email: "k@example.com",
    };
    expect(publicOrderSchema.safeParse({ ...base, delivery_method: "pickup" }).success).toBe(true);
    expect(publicOrderSchema.safeParse({ ...base, delivery_method: "ship" }).success).toBe(false);
    expect(publicOrderSchema.safeParse({
      ...base, delivery_method: "ship", shipping_address: "12 rue de la Paix, 06000 Nice",
    }).success).toBe(true);
    expect(publicOrderSchema.safeParse({ ...base, quantity: "0", delivery_method: "pickup" }).success).toBe(false);
  });
});

describe("configurateur NFC (catalogue exporté du moteur 3DLAB)", () => {
  it("chaque modèle donne une config valide et lisible par défaut, pour les 3 objets, NFC et QR", () => {
    for (const k of Object.keys(MODELES).filter((x) => x !== "essai")) {   // la carte d'essai (atelier) n'est pas vendue
      for (const objet of ["carte", "porte_cle", "support"] as const) {
        for (const sansNfc of [false, true]) {
          const cfg = defaultConfig(objet, k, sansNfc);
          expect(nfcConfigSchema.safeParse(cfg).success, `${objet}/${k}`).toBe(true);
          // QR seul sur un porte-clé / support trop petit : refusé exprès (QR_TROP_PETIT), jamais commandable
          const attendu = sansNfc && objet !== "carte" && MODELES[k][objet].qr_tient === false ? [QR_TROP_PETIT] : [];
          expect(legibilite(cfg), `${objet}/${k}`).toEqual(attendu);
        }
      }
    }
  });
  it("refuse un nom trop long (capitales sous le minimum du moteur)", () => {
    const cfg = { ...defaultConfig("porte_cle", "mecanique"), nom: "Garage Lefèvre Mécanique Automobile Nice" };
    expect(legibilite(cfg).length).toBeGreaterThan(0);
  });
  it("applyModele garde l'identité saisie et prend le design du modèle", () => {
    const c = applyModele({ ...defaultConfig("carte", "avocat"), nom: "Moi" }, "btp");
    expect(c.nom).toBe("Moi");
    expect(c.modele).toBe("btp");
    expect(c.police).toBe(MODELES.btp.carte.police);
  });
  it("réglages moteur : police, couleurs de la palette, version QR seul", () => {
    const base = defaultConfig("porte_cle", "coiffure");
    const e = toEngineSettings({ ...base, police: "lobster", fond: "or-soie", accent: "noir" });
    expect(e.objet).toBe("porte_cle");
    expect(e.police).toBe("lobster");
    expect((e.couleurs_filament as { fond: { finition: string } }).fond.finition).toBe("soie");
    const q = toEngineSettings(defaultConfig("carte", "tech", true));
    expect(q.sans_nfc).toBe(true);
    expect(q.qr).toBe(1);
    expect(summarize(defaultConfig("carte", "avocat"))).toContain("Avocat");
  });
  it("supplément des filaments spéciaux et photos de la bibliothèque", () => {
    const cfg = defaultConfig("carte", "avocat");
    expect(supplement({ ...cfg, fond: "noir", accent: "blanc" })).toBe(0);
    expect(supplement({ ...cfg, fond: "arc-en-ciel" })).toBe(400);
    expect(libraryPhotos(cfg)?.situation).toBe("/nfc-photos/carte-avocat-situation.jpg");
    expect(libraryPhotos({ ...cfg, fond: cfg.accent, accent: cfg.fond })?.trois_quarts).toContain("-inv-");
    expect(libraryPhotos({ ...cfg, nom: "Autre" })).toBeNull();
  });
});

describe("offres", () => {
  const O = [
    { id: "1", label: "−10 % dès 3", kind: "quantite", serviceId: null, minQuantity: 3, minTotalCents: null, discountPercent: 10, giftLabel: null },
    { id: "2", label: "−20 % dès 10", kind: "quantite", serviceId: null, minQuantity: 10, minTotalCents: null, discountPercent: 20, giftLabel: null },
    { id: "3", label: "Cadeau", kind: "cadeau", serviceId: null, minQuantity: null, minTotalCents: 4900, discountPercent: null, giftLabel: "Porte-clé offert" },
  ];
  it("meilleure remise atteinte + incitation suivante", () => {
    const r = applyOffers(O, "p", 3, 8700, 2900);
    expect(r.discountPercent).toBe(10);
    expect(r.discountCents).toBe(870);
    expect(r.gifts).toEqual(["Porte-clé offert"]);
    expect(r.next[0]).toContain("Encore 7");
  });
  it("aucune offre sous les seuils, mais l'incitation est donnée", () => {
    const r = applyOffers(O, "p", 1, 2900, 2900);
    expect(r.discountCents).toBe(0);
    expect(r.paliersCadeau).toEqual([{ label: "Porte-clé offert", minTotalCents: 4900, atteint: false }]);
  });
});

describe("gamme : paliers de prix", () => {
  it("Carte QR : 9 € l'unité, les 10 : 49 €, les 25 : 99 €", async () => {
    const { paliers, prixUnitaire, libellePalier, prochainPalier } = await import("@/lib/prix");
    const t = paliers([{ min: 10, unitCents: 490, lot: true }, { min: 25, unitCents: 396, lot: true }]);
    expect(prixUnitaire(900, t, 1)).toBe(900);
    expect(prixUnitaire(900, t, 10) * 10).toBe(4900);
    expect(prixUnitaire(900, t, 25) * 25).toBe(9900);
    expect(libellePalier(t[0])).toContain("les 10");
    expect(prochainPalier(t, 7, 900)).toContain("Encore 3");
  });
  it("Pack Équipe : 19 € la carte NFC Pro dès 4", async () => {
    const { paliers, prixUnitaire, libellePalier } = await import("@/lib/prix");
    const t = paliers([{ min: 4, unitCents: 1900 }]);
    expect(prixUnitaire(2500, t, 3)).toBe(2500);
    expect(prixUnitaire(2500, t, 4)).toBe(1900);
    expect(libellePalier(t[0])).toContain("dès 4");
  });
  it("surface, une couleur, noms d'équipe : réglages moteur", () => {
    const c = { ...defaultConfig("carte", "avocat"), surface: "carbone" as const, unicolore: true, noms: ["Léa", "Tom"] };
    const e = toEngineSettings(c);
    expect(e.finition).toBe("grave");
    expect(e.face_plateau).toBe(true);
    expect(e.unicolore).toBe(true);
    expect((e.couleurs_filament as { fond: { id: string }; accent: { id: string } }).accent.id).toBe(c.fond);
    expect(e.noms).toEqual(["Léa", "Tom"]);
    expect(supplement(c)).toBeGreaterThanOrEqual(300);
  });
});

describe("carte de contact numérique", () => {
  it("fiche contact (vCard) : nom, métier, téléphone, réseaux", async () => {
    const { vcard, profilSchema } = await import("@/lib/contact");
    const v = vcard(profilSchema.parse({ nom: "Léa Martin", metier: "Coiffeuse", telephone: "06 12 34 56 78", instagram: "@lea", site: "https://lea.fr" }));
    expect(v).toContain("BEGIN:VCARD");
    expect(v).toContain("N:Martin;Léa;;;");
    expect(v).toContain("TEL;TYPE=CELL,VOICE:0612345678");
    expect(v).toContain("https://instagram.com/lea");
    expect(v.trim().endsWith("END:VCARD")).toBe(true);
  });
  it("les champs vides reprennent les textes et la couleur de la carte", async () => {
    const { profilEffectif } = await import("@/lib/nfc-catalog");
    const cfg = { ...defaultConfig("carte", "avocat"), ligne3: "04 78 00 00 00" };
    const p = profilEffectif(cfg);
    expect(p.nom).toBe(cfg.nom);
    expect(p.metier).toBe(cfg.ligne2);
    expect(p.telephone).toBe("04 78 00 00 00");
    expect(p.couleur).toMatch(/^#[0-9a-f]{6}$/i);
  });
});

describe("logo patriot", () => {
  it("bleu blanc rouge le 14 juillet, pas un jour ordinaire", async () => {
    const { logoPatriot } = await import("@/lib/patriot");
    expect(logoPatriot(new Date("2027-07-14T12:00:00+02:00"))).toBe(true);
    expect(logoPatriot(new Date("2027-11-11T09:00:00+01:00"))).toBe(true);
    expect(logoPatriot(new Date("2027-03-03T12:00:00+01:00"))).toBe(false);
  });
});

describe("prospection : import CSV du commercial", () => {
  it("lit le format partagé, guillemets compris, et repère les doublons", async () => {
    const { lireCsv, cleDoublon, ecrireCsv } = await import("@/lib/prospection");
    const csv = "\uFEFFnom;entreprise;metier;ville;code_postal;telephone;email;site;source;notes\r\n"
      + 'Léa Martin;Atelier Léa;coiffure;Créteil;94000;06 12 34 56 78;;;OpenStreetMap;"ouvert ; le lundi"\r\n'
      + ";;;;;;;;;\r\n"
      + "Paul;Garage Paul;garage;Vannes;56000;+33 6 12 34 56 78;;;OSM;\r\n";
    const { lignes, erreurs } = lireCsv(csv);
    expect(lignes).toHaveLength(2);
    expect(erreurs).toHaveLength(1);
    expect(lignes[0].notes).toBe("ouvert ; le lundi");
    expect(cleDoublon(lignes[0])).toContain("t:612345678");
    expect(cleDoublon(lignes[1])).toContain("t:612345678");          // même numéro écrit autrement = doublon
    expect(lireCsv(ecrireCsv(lignes)).lignes[0].entreprise).toBe("Atelier Léa");
  });
});

describe("campagnes email", () => {
  it("remplit les balises, garde un lien de désinscription unique", async () => {
    const { remplir } = await import("@/lib/campagne");
    const p = { entreprise: "Atelier Léa", nom: "", ville: "Vannes", metier: "coiffure", jeton: "abc123" };
    const t = remplir("Bonjour {{nom}},\n{{entreprise}} à {{ville}}\nStop : {{lien_desinscription}} {{inconnue}}", p);
    expect(t).toContain("Bonjour,");
    expect(t).toContain("Atelier Léa à Vannes");
    expect(t).toContain("/desinscription/abc123");
    expect(t).toContain("{{inconnue}}");      // balise inconnue laissée visible : l'erreur se voit au test d'envoi
  });
});
