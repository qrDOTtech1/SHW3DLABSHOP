/** Toute commande acceptée par la boutique doit pouvoir se fabriquer : chaque produit en vente, chaque modèle, chaque option passe dans la vraie
 *  action de commande, puis dans le vrai moteur 3DLAB (PARITE_SORTIE=<dossier>, puis tools/verifier_commandes_moteur.py). */
import { mkdirSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GAMME, LOGO, depart, commander, produit } from "./parite/commande";
import { MODELES, modelesDe, type NfcConfig } from "@/lib/nfc-catalog";
import { COULEUR, MODELE, carteVersCommande } from "@/lib/vitrine/carte";

/** Choix d'un client, dits avec les mots du nouveau configurateur (état « shw-commande »). */
type Choix = { metier: string; nom: string; l2: string; l3: string; picto: string; police: string; fond: string; deco: string; nb: number;
  carbone?: boolean; grattoir?: boolean; braille?: boolean };
/** Les mêmes choix faits à la main dans l'ancien tunnel. */
function ancien(code: string, c: Choix): { config: NfcConfig; quantite: number } {
  const d = depart(produit(code), MODELE[c.metier]);
  return { quantite: c.nb, config: { ...d, nom: c.nom, ligne2: c.l2, ligne3: c.l3, picto: c.picto, police: c.police, fond: COULEUR[c.fond], accent: COULEUR[c.deco],
    surface: c.carbone ? "carbone" : "originale", grattoir: Boolean(c.grattoir), braille: Boolean(c.braille) } };
}
const base: Choix = { metier: "coiffure", nom: "Léa Martin", l2: "Coiffure", l3: "06 12 34 56 78", picto: "ciseaux", police: "pacifico", fond: "noir", deco: "or", nb: 1 };
const CAS: Record<string, Choix> = {
  simple: base,
  "quatre cartes, tarif équipe": { ...base, nb: 4 }, "toutes les options": { ...base, nb: 3, carbone: true, grattoir: true, braille: true },
  "couleurs sans supplément": { ...base, fond: "blanc", deco: "bleu" }, "cadeau dès 99 €": { ...base, nb: 6 },
  ...Object.fromEntries(Object.keys(MODELE).map((m) => [`métier ${m}`, { ...base, metier: m, police: "bebas", picto: "maison" }])),
};
const exportes: Record<string, unknown> = {};
async function garder(nom: string, r: Awaited<ReturnType<typeof commander>>) { if ("reglages" in r) exportes[nom] = r.reglages; return r; }

describe("banc d'essai", () => {
  it("chaque produit en vente se commande avec l'ancien tunnel, au prix de base", async () => {
    for (const p of GAMME.produits) {
      const d = depart(p);
      const r = await garder(`defaut ${p.code}`, await commander(p, { ...d, lien: "https://example.com/lien", lienVerso: p.biTag ? "https://example.com/avis" : "", contact: { ...d.contact, mode: "lien" } }));
      expect(r, p.code).not.toHaveProperty("erreur");
      const c = d.unicolore ? 0 : Math.max(...[d.fond, d.accent].map((x) => (/-soie$/.test(x) ? 300 : 0)));
      if ("total" in r) expect(r.total, p.code).toBe(p.priceCents + c);
    }
  });
});

const METIERS = modelesDe("carte").map(([k]) => k);
/** Tout ce qu'un client peut choisir, produit par produit, modèle par modèle : relu ensuite par le vrai moteur. */
describe("QR de secours : promis = présent", () => {
  it("présentoir : coché au départ, transmis à l'atelier", async () => {
    const p = produit("presentoir-avis"), c = depart(p);
    expect(c.qr).toBe(true);
    expect(await commander(p, { ...c, lien: "https://g.page/r/essai/review" })).toMatchObject({ reglages: { qr: 1 } });
  });
  it("jauge et pied à coulisse : jamais de QR, même demandé", async () => {
    for (const code of ["carte-jauge", "carte-pied"]) {
      const p = produit(code), c = depart(p);
      expect(c.qr, code).toBe(false);
      const r = await commander(p, { ...c, qr: true, lien: "https://example.com/lien", contact: { ...c.contact, mode: "lien" } });
      expect(r, code).toMatchObject({ reglages: { qr: 0 } }); expect((r as { resume: string }).resume, code).not.toContain("QR code");
    }
  });
  it("toutes les autres cartes : QR au dos au départ", () => {
    for (const p of GAMME.produits.filter((x) => (x.category === "nfc" || x.category === "pack") && !["jauge", "pied"].includes(x.outil ?? ""))) expect(depart(p).qr, p.code).toBe(true);
  });
});

describe("toute la gamme, tous les modèles", () => {
  for (const p of GAMME.produits) it(`${p.code} : logo du client ${p.logoClient ? "transmis à l'atelier" : "ignoré"}`, async () => {
    const d = depart(p), c: NfcConfig = { ...d, lien: "https://example.com/lien", lienVerso: p.biTag ? "https://example.com/avis" : "", contact: { ...d.contact, mode: "lien" }, logoMethode: "transparence", logoInverse: true };
    for (const logoId of Object.values(LOGO)) {
      const r = await commander(p, { ...c, logoId });
      if (p.logoClient) expect(r).toMatchObject({ reglages: { logo: "image", logo_upload: logoId, logo_methode: "transparence", logo_inverser: 1 } });
      else expect((r as { reglages: object }).reglages).not.toHaveProperty("logo_upload");
    }
  });
  for (const p of GAMME.produits) it(p.code, async () => {
    const modeles = p.outil ? [undefined] : p.category === "souvenir" ? modelesDe("souvenir").map(([k]) => k) : METIERS;
    for (const m of modeles) {
      const d = depart(p, m), pret: NfcConfig = { ...d, lien: "https://example.com/lien", lienVerso: p.biTag ? "https://example.com/avis" : "", contact: { ...d.contact, mode: "lien" } };
      const variantes: Record<string, Partial<NfcConfig>> = { base: {},
        ...(p.optionBraille ? { braille: { braille: true } } : {}), ...(p.optionGrattoir && !p.outil ? { grattoir: { grattoir: true } } : {}),
        ...(p.optionLed ? { led: { lumiere: "ajouree" } } : {}), ...(!p.surfaceImposee && p.category !== "souvenir" ? { gravee: { surface: "lisse" } } : {}),
        ...(p.category === "nfc" && !p.surfaceImposee && !p.outil && !p.biTag ? { carbone: { surface: "carbone" } } : {}) };
      for (const [v, plus] of Object.entries(variantes)) {
        const r = await garder(`${p.code} ${m ?? p.outil} ${v}`, await commander(p, { ...pret, ...plus }));
        const impossible = (p.outil === "denudeur" && v === "led");
        if (p.biTag && v === "grattoir" && "erreur" in r) { expect(r.erreur).toMatch(/^La ligne [23] est trop longue/); continue; }      // place réduite : refusé avant l'achat
        if (impossible) expect(r, `${p.code} ${m} ${v}`).toHaveProperty("erreur"); else expect(r, `${p.code} ${m} ${v}`).not.toHaveProperty("erreur");
      }
    }
  });
});

describe("carte NFC Pro : ancien tunnel = nouveau configurateur", () => {
  for (const [nom, c] of Object.entries(CAS)) it(nom, async () => {
    const a = ancien("carte-nfc-pro", c), n = carteVersCommande(c)!;
    expect(n.quantite).toBe(a.quantite);
    const ra = await commander(produit("carte-nfc-pro"), a.config, a.quantite), rn = await garder(`nfc-pro ${nom}`, await commander(produit("carte-nfc-pro"), n.cfg, n.quantite));
    expect(ra).not.toHaveProperty("erreur");
    expect(rn).toEqual(ra);
  });
});

it("les réglages des commandes d'essai sont écrits pour le moteur (tools/verifier_commandes_moteur.py)", () => {
  expect(Object.keys(MODELES).length).toBeGreaterThan(0);
  if (!process.env.PARITE_SORTIE) return;
  mkdirSync(process.env.PARITE_SORTIE, { recursive: true });
  writeFileSync(`${process.env.PARITE_SORTIE}/commandes.json`, JSON.stringify(exportes, null, 1));
});
