// La carte du client, composée en direct. Même composition pour la version 2D (SVG) et la version 3D.
import { parse } from "opentype.js";
import pictos from "modele:pictos";
import lobster from "@fontsource/lobster/files/lobster-latin-400-normal.woff"; import bebas from "@fontsource/bebas-neue/files/bebas-neue-latin-400-normal.woff";
import righteous from "@fontsource/righteous/files/righteous-latin-400-normal.woff"; import pacifico from "@fontsource/pacifico/files/pacifico-latin-400-normal.woff";
import gras from "@fontsource/figtree/files/figtree-latin-800-normal.woff";

const P = {}; for (const [k, b] of Object.entries({ lobster, bebas, righteous, pacifico, gras })) {
  P[k] = parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
  const f = new FontFace("Carte " + k, b); f.load().then((x) => document.fonts.add(x)).catch(() => {});
}
const CAP = { lobster: 4.5, bebas: 5, righteous: 5.5, pacifico: 6, gras: 4 };
export const METIERS = {
  avocat: { nom: "Juridique", picto: "balance", police: "righteous", fond: "noir", deco: "or", l: ["Maître Claire", "Avocate", "04 00 00 00 00"] },
  immobilier: { nom: "Immobilier", picto: "maison", police: "righteous", fond: "blanc", deco: "nuit", l: ["Agence du Port", "Conseil immobilier", "06 00 00 00 00"] },
  tech: { nom: "Tech et conseil", picto: "puce", police: "righteous", fond: "blanc", deco: "bleu", l: ["Studio Thomas", "Développeur freelance", "06 00 00 00 00"] },
  architecte: { nom: "Architecte", picto: "equerre", police: "bebas", fond: "beton", deco: "noir", l: ["Atelier Camille", "Architecture intérieure", "06 00 00 00 00"] },
  restaurant: { nom: "Restaurant", picto: "toque", police: "lobster", fond: "creme", deco: "bordeaux", l: ["Chez Marius", "Cuisine de saison", "04 00 00 00 00"] },
  coiffure: { nom: "Coiffure", picto: "ciseaux", police: "pacifico", fond: "noir", deco: "or", l: ["Atelier Léa", "Coiffure · Barbier", "06 00 00 00 00"] },
  garage: { nom: "Garage", picto: "garage", police: "bebas", fond: "anthracite", deco: "orange", l: ["Garage Ouest", "Mécanique auto", "05 00 00 00 00"] },
  batiment: { nom: "Bâtiment", picto: "casque", police: "bebas", fond: "noir", deco: "jaune", l: ["Rénovation Plus", "Électricité", "06 00 00 00 00"] },
  fleuriste: { nom: "Fleuriste", picto: "fleur", police: "lobster", fond: "blanc", deco: "sauge", l: ["Rose & Sauge", "Artisan fleuriste", "06 00 00 00 00"] },
  boutique: { nom: "Boutique", picto: "sac", police: "righteous", fond: "blanc", deco: "corail", l: ["Petite Boutique", "Mode · Cadeaux", "06 00 00 00 00"] },
  photo: { nom: "Photo", picto: "appareil_photo", police: "bebas", fond: "noir", deco: "blanc", l: ["Studio Inès", "Photographe", "06 00 00 00 00"] },
  sante: { nom: "Santé", picto: "coeur_pouls", police: "righteous", fond: "blanc", deco: "eau", l: ["Cabinet Sophie", "Kinésithérapie", "06 00 00 00 00"] },
  sport: { nom: "Sport", picto: "haltere", police: "bebas", fond: "noir", deco: "rouge", l: ["Coach Karim", "Coach sportif", "06 00 00 00 00"] },
};
export const POLICES = { lobster: "Lobster", pacifico: "Pacifico", righteous: "Righteous", bebas: "Bebas" };
const c = (nom, hex, fin = "unie", plus = 0) => ({ nom, hex, fin, plus });
export const COULEURS = {
  bleu: c("Bleu", "#1f6feb"), beton: c("Gris béton", "#b8b5ae"),
  blanc: c("Blanc", "#f4f2ee"), creme: c("Crème", "#efe6d2"), noir: c("Noir", "#1d1d1f"), anthracite: c("Gris anthracite", "#3a3d42"), nuit: c("Bleu nuit", "#1f2a44"), sapin: c("Vert sapin", "#1f5f3f"), terracotta: c("Terracotta mat", "#c0603a", "mate"), bordeaux: c("Bordeaux", "#6d1f2c"),
  or: c("Or soie", "#c9a227", "soie", 3), cuivre: c("Cuivre soie", "#b87333", "soie", 3), orange: c("Orange", "#f26b1d"), jaune: c("Jaune chantier", "#f5c400"), corail: c("Corail", "#ff6f61"), sauge: c("Vert sauge", "#7d9a6f"), eau: c("Vert d'eau", "#4fa89a"), rouge: c("Rouge", "#d7263d"),
};
export const FONDS = ["blanc", "creme", "beton", "noir", "anthracite", "nuit", "sapin", "terracotta", "bordeaux"], DECOS = ["or", "cuivre", "orange", "jaune", "corail", "rouge", "bordeaux", "bleu", "nuit", "sauge", "eau", "blanc", "noir"];
export function contraste(a, b) {
  const l = (h) => { const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
  const [x, y] = [l(a), l(b)].sort((p, q) => q - p); return (x + .05) / (y + .05);
}

/** Ligne de texte centrée : capitales de « cap » mm au plus, réduites pour tenir dans « large » mm. -> contours (mm, Y vers le haut). */
function ligne(texte, police, cap, large, y) {
  const f = P[police]; texte = texte.trim(); if (!texte) return { contours: [], cap: 0 };
  const boiteH = f.charToGlyph("H").getBoundingBox(), hCap = boiteH.y2 - boiteH.y1, em = f.unitsPerEm;
  const essai = f.getPath(texte, 0, 0, em), b = essai.getBoundingBox(), l = (b.x2 - b.x1) * cap / hCap, k = cap / hCap * Math.min(1, large / l), dx = -(b.x1 + b.x2) / 2;
  const contours = []; let pt = null;
  for (const q of essai.commands) {
    const X = (v) => (v + dx) * k, Y = (v) => -v * k + y;
    if (q.type === "M") { pt = []; contours.push(pt); pt.push(["M", X(q.x), Y(q.y)]); } else if (q.type === "L") pt.push(["L", X(q.x), Y(q.y)]);
    else if (q.type === "Q") pt.push(["Q", X(q.x1), Y(q.y1), X(q.x), Y(q.y)]); else if (q.type === "C") pt.push(["C", X(q.x1), Y(q.y1), X(q.x2), Y(q.y2), X(q.x), Y(q.y)]);
  }
  return { contours, cap: cap * Math.min(1, large / l) };
}
/** Le verso : l'appel, en deux lignes. */
export const verso = () => [ligne("Approchez", "gras", 4.6, 60, -10).contours, ligne("votre téléphone", "gras", 4.6, 60, -17.4).contours];
/** Toute la carte : contours de texte, polygones du pictogramme, mesures de lisibilité. */
export function composer(e) {
  const t = [ligne(e.nom, e.police, 8, 73, -1.2), ligne(e.l2, "gras", 4.6, 72, -10.6), ligne(e.l3, "gras", 4.6, 72, -18.6)], alertes = []; let faute = "";
  for (const [champ, txt, pol] of [["nom", e.nom, e.police], ["l2", e.l2, "gras"], ["l3", e.l3, "gras"]]) { const m = [...txt].find((ch) => ch.trim() && P[pol].charToGlyph(ch).index === 0); if (m && !alertes.length) { alertes.push(`Le caractère « ${m} » ne peut pas être imprimé dans cette police. Remplacez-le.`); faute = champ; } }
  const dire = (m, f) => { if (!alertes.length) faute = f; alertes.push(m); };
  if (!e.nom.trim()) dire("Écrivez un nom pour votre carte.", "nom"); else if (t[0].cap < CAP[e.police]) dire("Ce nom est trop long pour rester net. Raccourcissez-le ou changez de police.", "nom");
  if ((t[1].cap && t[1].cap < CAP.gras) || (t[2].cap && t[2].cap < CAP.gras)) dire("Une ligne est trop longue pour rester nette. Raccourcissez-la.", t[1].cap && t[1].cap < CAP.gras ? "l2" : "l3");
  if (contraste(COULEURS[e.fond].hex, COULEURS[e.deco].hex) < 2) dire("Ces deux couleurs sont trop proches. Choisissez un relief plus clair ou plus foncé.", "deco");
  return { textes: t.map((x) => x.contours), picto: pictos[e.picto].map((g) => g.map((a) => a.map(([x, y]) => [x, y + 15.6]))), alertes, faute };
}
export function svg(e) {
  const k = composer(e), n = (v) => v.toFixed(2), F = COULEURS[e.fond].hex, A = COULEURS[e.deco].hex;
  const d = k.textes.flat().map((ct) => ct.map((q) => q[0] + q.slice(1).map((v, i) => n(i % 2 ? -v : v)).join(" ")).join("") + "Z").join("") + k.picto.flat().map((a) => "M" + a.map(([x, y]) => n(x) + " " + n(-y)).join("L") + "Z").join("");
  return `<svg viewBox="-46 -31 92 64" role="img" aria-label="Aperçu de la carte"><rect x="-42.5" y="-26.3" width="85" height="55" rx="3" fill="#000" opacity=".16"/><rect x="-42.5" y="-27.5" width="85" height="55" rx="3" fill="${F}"/><rect x="-39.6" y="-24.6" width="79.2" height="49.2" rx="1.6" fill="none" stroke="${A}" stroke-width=".9"/><path d="${d}" fill="${A}"/></svg>`;
}
