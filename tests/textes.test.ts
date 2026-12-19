/** Textes du client : la règle du site ne doit jamais accepter ce que le moteur refuse. Tirage reproductible autour de la limite, sur toute la gamme ;
 *  TEXTES_SORTIE=<fichier> l'écrit pour tools/verifier_textes_moteur.py, qui le passe dans le vrai moteur. */
import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GAMME, depart, produit } from "./parite/commande";
import { FORMATS, FORMES, PASTILLES, POLICES, VARIANTES, applyVariante, layoutFor, legibilite, lettresEnTrop, modelesDe, toEngineSettings, type NfcConfig } from "@/lib/nfc-catalog";
import { largeurTexte, lettreInconnue } from "@/lib/nfc-texte";

const LIENS = { lien: "https://shw3d.pro/r/ab12cde", lienVerso: "https://shw3d.pro/r/fg34hjk" };
const NOMS = ["Léa", "Jean-Christophe", "Durand Rénovation", "WILLIAM MAMMOUTH", "Maison Beauchamp & Fils", "Éléonore Lefèvre", "GARAGE DU MARCHÉ", "Illico Livraison", "Me Anne-Sophie Vandenberghe",
  "L'Atelier des 4 Saisons", "SARL WAGNER & MEYER", "Bistrot 1900", "François-Xavier Œuvrard", "Ô Délices", "MMMMMMMM", "illimitée", "Coiffure Emma", "ÉLECTRICITÉ GÉNÉRALE"];
const LIGNES = ["", "Artisan", "Couverture, zinguerie", "Conseiller en immobilier", "Maçonnerie et rénovation", "Coiffeuse à domicile, Vannes", "ILLUMINATION MAXIMALE", "contact@durand-toiture.fr", "www.durand-renovation.fr",
  "06 12 34 56 78", "+33 6 12 34 56 78", "N° 1000 · 88 888", "Plombier chauffagiste", "MWMWMWMWMWMW", "Photographe de mariage en Bretagne", "Avocate · Lyon", "Tél. 02 97 00 00 00"];
let graine = Number(process.env.TEXTES_GRAINE ?? 20261219);
/** Générateur mulberry32 : reproductible, sans cycle court. */
const alea = () => { graine = (graine + 0x6d2b79f5) | 0; let t = Math.imul(graine ^ (graine >>> 15), 1 | graine); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const parmi = <T,>(l: readonly T[]): T => l[Math.floor(alea() * l.length)];
const coupe = (t: string) => (alea() < 0.35 ? t.slice(0, 2 + Math.floor(alea() * t.length)).trim() : t);

function tirage(): { cas: string; c: NfcConfig; logo?: string } {
  const p = parmi(GAMME.produits.filter((x) => x.category !== "pack")), modeles = modelesDe(depart(p).objet).map(([k]) => k);
  let c: NfcConfig = { ...depart(p, p.outil ? undefined : parmi(modeles)), ...LIENS, nom: coupe(parmi(NOMS)), ligne2: coupe(parmi(LIGNES)), ligne3: coupe(parmi(LIGNES)) };
  if (c.objet === "souvenir") c = { ...depart(p, parmi(modeles)), ...LIENS, nom: c.nom, ligne2: c.ligne2, ligne3: c.ligne3 };
  if (alea() < 0.4) c.police = parmi(Object.keys(POLICES));
  if (c.objet === "carte" || c.objet === "support") { if (alea() < 0.25) c.format = parmi(Object.keys(FORMATS)); }
  if (c.objet === "porte_cle") c.forme = parmi(Object.keys(FORMES));
  if (c.objet === "presentoir") { const l2 = c.ligne2; c = { ...applyVariante(c, parmi(Object.keys(VARIANTES))), plaque: parmi(["a6", "carre"]) }; if (alea() < 0.5) c.ligne2 = l2; }
  if (p.withNfc && alea() < 0.2) c.pastille = parmi(Object.keys(PASTILLES).filter((k) => k !== "led"));
  if (p.optionGrattoir && alea() < 0.2) c.grattoir = true;
  if (p.optionBraille && alea() < 0.2) { c.braille = true; c.brailleTexte = "Durand"; }
  if (p.optionLed && alea() < 0.2) c.lumiere = "ajouree";
  if (!p.surfaceImposee && c.objet !== "souvenir" && alea() < 0.2) c.surface = "lisse";
  const logo = p.logoClient && alea() < 0.35 ? parmi(["0123456789c1", "0123456789c5"]) : undefined;
  if (logo) c.logoId = "00000000-0000-4000-8000-000000000001";
  return { cas: `${p.code} ${c.modele} ${c.format !== "eu" ? c.format : ""} ${c.objet === "porte_cle" ? c.forme : ""} ${c.objet === "presentoir" ? `${c.plaque} ${c.variante}` : ""} ${[c.grattoir && "grattoir", c.braille && "braille", c.lumiere !== "aucune" && "led", c.surface === "lisse" && "lisse", c.pastille !== "rond25" && c.pastille, logo && `logo ${logo.slice(-1)}`].filter(Boolean).join(" ")}`.replace(/ +/g, " ").trim(), c, logo };
}

describe("textes du client", () => {
  it("largeur réelle : un W n'est pas un i", () => {
    expect(largeurTexte("WWWW", "verdana_gras", 5)!).toBeGreaterThan(2.5 * largeurTexte("iiii", "verdana_gras", 5)!);
    expect(lettreInconnue("Léa Œuvrard 😀", "lobster")).toBe("😀"); expect(largeurTexte("😀", "bebas", 5)).toBeNull();
  });
  it("noms trop larges refusés, textes courants acceptés", () => {
    const c = (m: string, x: object) => ({ ...depart(produit("carte-nfc-pro"), m), ...LIENS, ...x });
    expect(legibilite(c("btp", { nom: "Durand", ligne2: "Couverture, zinguerie", ligne3: "06 12 34 56 78" }))).toEqual([]);
    for (const m of ["architecte", "immobilier", "tech", "btp", "mecanique"]) for (const nom of ["Durand Rénovation", "Jean-Christophe"]) expect(legibilite(c(m, { nom, ligne2: "Couverture", ligne3: "06 12 34 56 78" })), `${m} ${nom}`).toEqual([]);
    for (const m of ["architecte", "immobilier", "tech", "sante", "commerce"]) expect(legibilite(c(m, { nom: "WILLIAM MAMMOUTH MARTIN" }))[0], m).toMatch(/^Le nom est trop long/);
  });
  it("un caractère que l'écriture ne connaît pas est refusé avant l'achat", () => {
    expect(legibilite({ ...depart(produit("carte-nfc-pro")), nom: "Léa 😀" })[0]).toMatch(/^Le caractère « 😀 »/);
  });
  it("nombre de lettres à retirer : juste ce qu'il faut", () => {
    const c = { ...depart(produit("carte-nfc-pro"), "tech"), nom: "WILLIAM MAMMOUTH MARTIN" }, n = lettresEnTrop(c, "nom");
    expect(n).toBeGreaterThan(0); expect(layoutFor({ ...c, nom: c.nom.slice(0, c.nom.length - n).trim() }).nom.ok).toBe(true); expect(layoutFor({ ...c, nom: c.nom.slice(0, c.nom.length - n + 1).trim() }).nom.ok).toBe(false);
    expect(lettresEnTrop({ ...c, nom: "Léa" }, "nom")).toBe(0);
  });
  it("tirage pour le vrai moteur", () => {
    const n = Number(process.env.TEXTES_NOMBRE ?? 300), out = Array.from({ length: n }, () => { const { cas, c, logo } = tirage(); const reglages = toEngineSettings(c);
      return { cas, config: c, refus: legibilite(c), reglages: logo ? { ...reglages, logo_image_local: logo } : reglages }; });
    expect(out.filter((x) => !x.refus.length).length).toBeGreaterThan(n / 5);
    if (process.env.TEXTES_SORTIE) writeFileSync(process.env.TEXTES_SORTIE, JSON.stringify(out));
  });
});
