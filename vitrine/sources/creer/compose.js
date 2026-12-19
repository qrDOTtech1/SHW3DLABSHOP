// Ce que l'imprimante va faire, compose dans le navigateur avec les regles du moteur 3DLAB (atelier/produits/cartes_nfc.py et
// boutique/shw3d.py) : memes places, memes ecarts, memes reductions, meme couleur dans chaque creux. Aucun DOM : marche dans Node.
//
//   await charger(cfg) ; const r = composer(cfg, { logo, face: "recto" | "verso" }) ; const image = svg(cfg, { logo, face })
//
// r.couches : { z0, z1, coul, polys, zone, genre }, z = 0 a la surface de la face (cote lecteur : +), mm.
//   genre "relief"   : matiere de z0 a z1 (z0 > 0 : posee sur une bande)
//         "creux"    : trou de z1 jusqu'a z0, coul = couleur du FOND du trou
//         "incruste" : creux rempli a fleur par l'autre filament (coul), surface lisse
//         "lumiere"  : fenetre des ondes au-dessus de la puce a LED
// r.dessus : couleur de la surface ; r.tranches : couleurs de l'epaisseur [{ z0, z1, coul }], z depuis le dos de la plaque.
// Au verso, tout est donne comme on le lit une fois l'objet retourne.
import { couleurs, toEngineSettings } from "@/lib/nfc-catalog";
import { aire, aires, agrandir, arc, booleen, boite, centrer, centroide, champ, decaler, deplacer, disque, imbriquer, lire, miroir, nettoyer, niveau, rect, rectArrondi, simplifier, suivre, trait, tramer, transformer, unir } from "./geometrie.js";
import { approches, chargerEcritures, ligne, manquants, regler } from "./ecritures.js";
import { motif } from "./motifs.js";
import { polysQr, qr } from "./qr.js";

/* ------------------------------------------------------------------ donnees exportees du moteur */
const G = {}, LIRE = {
  communs: () => import("../modeles/gabarits-communs.json"), carte: () => import("../modeles/gabarits-carte.json"), porte_cle: () => import("../modeles/gabarits-porte_cle.json"),
  support: () => import("../modeles/gabarits-support.json"), presentoir: () => import("../modeles/gabarits-presentoir.json"), souvenir: () => import("../modeles/gabarits-souvenir.json"),
};
const prendre = async (k) => { if (!G[k]) { const m = await LIRE[k](); G[k] = m.default || m; } };
export async function charger(cfg) {
  await Promise.all([prendre("communs"), prendre(cfg.objet)]); regler(G.communs);
  const q = reglages(cfg, null);
  await chargerEcritures([q.police, q.police2, "verdana_gras", "bebas"]);
}
export const pret = (cfg) => Boolean(G.communs && G[cfg.objet]);

const cache = new Map();
function retenir(k, f) { if (cache.has(k)) { const v = cache.get(k); cache.delete(k); cache.set(k, v); return v; } const v = f(); cache.set(k, v); if (cache.size > 60) cache.delete(cache.keys().next().value); return v; }
const arrondi = (x) => { const r = Math.round(x); return Math.abs(x % 1) === .5 && r % 2 ? r - 1 : r; };   // arrondi pair, comme Python
const LIEN = "https://shw3d.pro", TEXTE = ["nom", "ligne2", "ligne3"];
const LIBELLES = { nom: "Votre nom", ligne2: "Deuxième ligne", ligne3: "Troisième ligne", dessin: "Le dessin", logo: "Votre logo", qr: "Le QR code", onde: "Le symbole sans contact", etoiles: "Les étoiles", appel: "La phrase du scan", decor: "Le décor", fond: "La couleur du fond" };
const CHAMPS = { nom: "nom", ligne2: "ligne2", ligne3: "ligne3", dessin: "picto", logo: "logoId", qr: "lien", onde: "contact", etoiles: "etoiles", appel: "appel", decor: "modele", fond: "fond" };
class Refus extends Error {}

/* ------------------------------------------------------------------ choix du client -> reglages du moteur */
/** params_moteur + appliquer + reglages : le modele donne le dessin, le client son identite, ses choix passent par-dessus. */
function reglages(cfg, logo) {
  const C = G.communs, g = G[cfg.objet], d = toEngineSettings(cfg), obj = cfg.objet, souv = obj === "souvenir", m = g.modeles[souv ? d.souvenir : cfg.modele] || Object.values(g.modeles)[0];
  const q = { ...g.defauts, ...m.q }, impose = m.impose || []; q.logo_polys = logo;
  for (const k of [...TEXTE, "lien", "nfc_forme", "nfc_taille", "nfc_epaisseur", "nfc_mode"]) if (!impose.includes(k) && d[k] !== undefined) q[k] = d[k];
  if (d.police !== d.police_defaut) q.police = d.police;
  if (souv) { q.modele = d.souvenir; q.qr = 1; q.couleurs = "hauteur"; q.texte_lignes = 0; }
  else {
    if (d.picto !== d.picto_defaut) { q.logo = cfg.picto === "aucun" ? "aucun" : "picto"; q.logo_picto = cfg.picto; }
    if (q.logo === "monogramme") { q.logo = "picto"; q.logo_picto = "monogramme"; }
    if (q.logo === "shwork") q.logo = "aucun";
    q.qr = d.qr ? 1 : 0; if (d.unicolore) q.couleurs = "une";
    if (cfg.logoId || logo) q.logo = logo?.length ? "image" : "aucun";
    q.finition = d.finition; if (d.face_plateau && obj === "carte") q.face_plateau = 1;
    if (d.sans_nfc) Object.assign(q, { nfc_mode: "sans", icone: "aucune", appel: "", qr: 1 });
    if (d.outil && obj === "carte") q.outil = d.outil;
    if (d.grattoir) q.grattoir = 1;
    if (d.braille) { q.braille = 1; q.braille_texte = d.braille_texte || ""; }
    const image = q.logo === "image";
    if (d.lumiere && !d.sans_nfc) {
      Object.assign(q, { lumiere: d.lumiere, nfc_forme: d.nfc_forme, nfc_taille: d.nfc_taille, nfc_epaisseur: d.nfc_epaisseur, nfc_mode: "noyee" });
      if (obj === "carte") Object.assign(q, { nfc_x: 20, texte_pos: "g", texte_align: "gauche", logo_pos: "hg", cadre: "aucun", icone: "aucune", motif: "aucun" }); else q.texte_lignes = 0;
      if (!image) q.logo = "aucun";
    }
    if (d.bi_tag && (obj === "carte" || obj === "porte_cle") && !d.sans_nfc) {
      Object.assign(q, { nfc_mode: "double", icone: "les_deux", icone_pos: "pastille", icone_rendu: q.couleurs === "hauteur" ? "relief" : q.icone_rendu, appel: d.appel_recto || "Mon contact", appel_verso: d.appel_verso || "Laissez un avis" });
      if (obj === "porte_cle") Object.assign(q, { texte_lignes: 0, icone_taille: 20 });
      else Object.assign(q, { nfc_x: 20, icone_taille: 18, texte_pos: "g", texte_align: "gauche", texte_face: "recto", logo_face: "recto", logo_pos: "hg", logo_taille: Math.min(q.logo_taille || 14, 14), cadre: "aucun", bande: "aucune" });
      if (!image) q.logo = "aucun";
    }
    if (obj === "presentoir") {
      q.plaque = d.plaque; q.etoiles = d.etoiles; if (d.appel) q.appel = d.appel; if (d.sans_nfc) Object.assign(q, { icone: "aucune", appel: "" });
      if (q.plaque !== "a6" && q.logo !== "aucun") q.logo_taille = Math.min(q.logo_taille, 15);
    } else if (obj === "porte_cle") { if (d.forme !== d.forme_defaut) Object.assign(q, { forme: d.forme, largeur: d.largeur, hauteur: d.hauteur, anneau: d.anneau, anneau_type: d.anneau_type }); }
    else if (d.format !== "eu") Object.assign(q, { format: d.format, largeur: d.largeur, hauteur: d.hauteur, coins: d.coins });
  }
  // --- bornes et regles de reglages()
  q.lien ||= LIEN; if (obj === "support" || obj === "presentoir") { q.braille = 0; if (q.nfc_mode === "double") q.nfc_mode = "noyee"; }
  q.modele_rendu = { logo: q.logo_rendu, motif: q.motif_rendu };          // avant la finition : c'est ce que lit genereux()
  if (q.face_plateau) q.finition = "grave";
  if (q.finition === "grave") { for (const k of ["logo", "texte", "qr", "icone", "motif", "bande"]) q[k + "_rendu"] = "grave"; q.gravure = Math.max(q.gravure, .6); q.motif_profondeur = q.gravure; }
  q.logo_taille = Math.max(q.logo_taille, { picto: q.logo_picto === "monogramme" ? C.logo_min.monogramme : C.logo_min.picto, image: C.logo_min.image }[q.logo] || 0); q.icone_taille = Math.max(q.icone_taille, C.icone_min);
  if (q.nfc_mode === "double") { if (q.icone === "recto" || q.icone === "verso") q.icone = "les_deux"; q.epaisseur = Math.max(q.epaisseur, obj === "carte" ? 3.2 : 3.4); }
  if (obj === "carte") { if (q.finition === "grave" || q.outil === "denudeur") q.epaisseur = Math.max(q.epaisseur, 2.4); if (q.outil === "pied") q.epaisseur = Math.max(q.epaisseur, 3); }
  // --- QR lisible tel quel : la couleur claire fait toujours le fond du QR
  if (q.qr && (q.couleurs === "hauteur" || q.couleurs === "details")) {
    const clair = luminance(d.couleurs_filament.fond.hex) >= luminance(d.couleurs_filament.accent.hex) ? "corps" : "decor"; let vu = "decor";
    if (q.couleurs === "hauteur" && q.qr_face === "verso") { q.semelle = true; q.qr_rendu = "grave"; vu = "corps"; }
    else if (q.couleurs === "hauteur") { q.qr_rendu = q.finition === "grave" ? "grave" : "relief"; vu = q.qr_rendu === "grave" ? "corps" : "decor"; }
    q.qr_fenetre = vu === clair; if (q.qr_fenetre && obj === "carte" && q.icone === q.qr_face) q.appel = "";
  }
  return q;
}
const luminance = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };

/* ------------------------------------------------------------------ plan : forme, epaisseur, zones utiles */
const premiere = (h) => h <= .2 + 1e-9 ? .2 : h;
const haut = (z, h) => { const a = premiere(h); return z <= 1e-9 ? 0 : z <= a + 1e-9 ? a : +(a + Math.ceil((z - a) / h - 1e-6) * h).toFixed(4); };
const surCouches = (d, h, dessus) => { if (dessus) return Math.max(h, arrondi(d / h) * h); const a = premiere(h); return d > a ? Math.max(a, a + arrondi((d - a) / h) * h) : a; };
function epaisseur(q) {
  const h = q.couche, n = (v) => Math.ceil(v / h - 1e-6) * h, dbl = q.nfc_mode === "double", noyee = dbl || q.nfc_mode === "noyee", plaf = Math.max(2 * h, n(q.nfc_plafond));
  const prof = noyee ? n(q.nfc_epaisseur * (dbl ? 2 : 1) + (dbl ? q.nfc_ecran : 0) + .05) : haut(q.nfc_epaisseur + .05, h), bas = dbl ? haut(plaf, h) : noyee ? haut(Math.max(.4, 2 * h), h) : 0;
  return Math.max(haut(q.epaisseur, h), +(bas + prof + plaf).toFixed(4));
}
const chanfrein = (q, e) => q.bord === "droit" ? 0 : Math.max(1, arrondi(Math.min(.8, (e - 2 * premiere(q.couche)) * .45) / q.couche)) * q.couche;

/** Zone utile : champ de distances = place restante (mm) jusqu'au bord le plus proche. cle : identifie la forme (cache). */
function zoneUtile(cle, plat, marge, exclus) {
  return retenir("z|" + cle + "|" + marge, () => {
    const b = boite(plat), B = [b[0] - 1, b[1] - 1, b[2] + 1, b[3] + 1], c = champ(plat, B, .25), d = Float32Array.from(c.d, (v) => v - marge);
    for (const [ps, m] of exclus) { const e = champ(ps, B, .25); for (let i = 0; i < d.length; i++) d[i] = Math.min(d[i], -e.d[i] - m); }
    const z = { ...c, d }, polys = niveau(z, 0); if (!polys.length) throw new Refus("trop petit");
    return { c: z, polys, b: boite(polys), centre: centroide(polys) };
  });
}
/** Place la puce au point voulu, ou au plus pres en reculant vers le depart : 1,2 mm de paroi partout. */
function caler(q, z, cible, depart) {
  if (q.nfc_mode === "sans") return cible; const r = q.nfc_taille / 2 + q.nfc_jeu, cote = [-1, 0, 1];
  const tient = ([x, y]) => q.nfc_forme === "rond" ? lire(z, x, y) >= r + 1.18 : cote.every((i) => cote.every((j) => (!i && !j) || lire(z, x + i * r, y + j * r) >= (i && j ? .9 : 1.18)));
  if (tient(cible)) return cible;
  if (!tient(depart)) { depart = plusProfond(z, (p) => Math.hypot(...p)); if (!tient(depart)) throw new Refus("puce trop grande"); }
  const p = (t) => [depart[0] + (cible[0] - depart[0]) * t, depart[1] + (cible[1] - depart[1]) * t]; let lo = 0, hi = 1;
  for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (tient(p(m))) lo = m; else hi = m; } return p(lo);
}
const plusProfond = (z, loin) => { let k = 0; z.d.forEach((v, i) => { if (v > z.d[k]) k = i; }); const en = (i) => [z.x0 + (i % z.nx) * z.p, z.y0 + Math.floor(i / z.nx) * z.p];
  // a egalite (zone allongee d'une jauge), le moteur part du milieu, pas du bord gauche
  if (loin) { const m = z.d[k] - .12; let d = Infinity; z.d.forEach((v, i) => { if (v >= m) { const e = loin(en(i)); if (e < d - 1e-6) { d = e; k = i; } } }); } return en(k); };

const chiffres = (t) => ligne(t, "verdana_gras", G.communs.cap_min), surBase = (ps, x, y) => { const b = boite(ps); return deplacer(ps, x - (b[0] + b[2]) / 2, y - b[1]); };
/** Cartes-outils : trous, bande reservee (le decor l'evite), chiffres et graduations graves. */
function outil(q, W, H) {
  const o = q.outil, C = G.communs, cap = C.cap_min, t = [], ex = [], g = [], out = { trous: t, exclus: ex, graver: g }, barre = (x, y0, y1, e) => g.push(rect(x - e / 2, y0, x + e / 2, y1));
  out.garder = !["aucun", "aimant"].includes(o);          // la puce evite aussi l'outil
  if (o === "peigne") { for (let x = -W / 2 + 6; x + 1.4 <= W / 2 - 6; x += 2.8) t.push(rect(x, -H / 2 - 1, x + 1.4, -H / 2 + 11)); ex.push(rect(-W / 2, -H / 2 - 1, W / 2, -H / 2 + 13)); }
  else if (o === "jauge") {
    const y = -H / 2 + 9, J = C.jauge; let x = -(J.reduce((a, b) => a + b, 0) + 4.2 * (J.length - 1)) / 2;
    for (const d of J) { t.push(disque(x + d / 2, y, d / 2 + .15, 40)); g.push(...surBase(chiffres(String(d)), x + d / 2, y + 6.4)); x += d + 4.2; } ex.push(rect(-W / 2, -H / 2, W / 2, y + 8 + cap));
  } else if (o === "regle") {
    const y = H / 2 - .9, x = -W / 2 + 4; for (let i = 0; i <= Math.floor(W - 8); i++) { barre(x + i, y - (i % 10 ? i % 5 ? 2 : 3.4 : 5), H / 2, .44); if (i % 10 === 0) g.push(...surBase(chiffres(String(i / 10)), x + i, y - 6 - cap)); }
    ex.push(rect(-W / 2, y - 7.6 - cap, W / 2, H / 2 + 1));
  } else if (o === "pied") {      // regle et fente en bas, bec fixe a gauche, curseur imprime a 10 mm d'ouverture
    const y = -H / 2, s0 = y + 6, s1 = y + 10.6, D = 13, L = 18, a = -W / 2 + 8, b = W / 2 - 5, n = Math.floor(b - L - .3 - a), xs = a + 10, w = a + W / 2;
    for (let i = 0; i <= n; i++) { barre(a + i, s1 + .05, s1 + (i % 10 ? i % 5 ? 1.6 : 2.6 : 3.6), .4); if (i % 10 === 0) g.push(...surBase(chiffres(String(i / 10)), a + i, s1 + 4.4)); }
    out.vernier = Array.from({ length: 11 }, (_, k) => rect(xs + k * .9 - .17, s1 - .3 - (k % 5 ? 1.5 : 2.4), xs + k * .9 + .17, s1 - .3));
    ex.push(rect(-W / 2 - 1, y - D - 1, W / 2 + 1, s1 + 8.4 + cap));
    out.ajout = booleen(deplacer([rectArrondi(w + 4, D + 8, 3)], (-W / 2 + a) / 2 - 2, y - D / 2 + 4), [rect(-W / 2, y - D, a, y + 1)], "inter");
    out.curseur = unir([[rect(xs, y - 2.2, xs + L, s1 - .3)], [rect(xs, y - D, xs + 5, y - 2)]]); const C1 = [rect(xs - .3, y - 3, xs + L + .3, s1 + 1)];
    out.fente = booleen([rect(a, s0, b, s1)], C1, "moins"); out.regle = booleen([rect(a, y, b, s0)], [rect(xs, y - 3, xs + L, s1 + 1)], "moins"); out.jour = booleen([rect(xs - .3, s0, xs + L + .3, s1)], out.curseur, "moins");
  } else if (o === "denudeur") {
    const y = -H / 2 + 12, xs = W / 2 - 41; C.fils.forEach(([sec, dc, di], i) => { const x = xs + i * 10.5; t.push(disque(x, y + dc / 2 + .05, di / 2 + .15, 40)); g.push(...surBase(chiffres(String(sec).replace(".", ",")), x, y + di + 2.2)); });
    ex.push(rect(xs - 7, -H / 2 - 1, W / 2 + 1, y + 9 + cap)); const m = chiffres("mm²"), b = boite(m); g.push(...deplacer(m, xs - 6.5 - b[2], y + 7 - b[1]));
  } else if (o === "aimant") { const r = q.aimant_d / 2 + .15, x = W / 2 - r - 4.5, y = H / 2 - r - 4.5; for (const i of [-1, 1]) for (const j of [-1, 1]) ex.push(disque(i * x, j * y, r + 1, 40)); }
  return out;
}
/** Points de braille (notation francaise), centres. */
function braille(txt) {
  const B = G.communs.braille, cel = [], p = []; let ch = false;
  for (const c of txt) { if (c === " ") { cel.push(""); ch = false; } else if (/\d/.test(c)) { if (!ch) cel.push("6"); ch = true; cel.push(B[c]); } else { ch = false; if (B[c.toLowerCase()]) cel.push(B[c.toLowerCase()]); } }
  cel.forEach((b, i) => { for (const k of b) { const n = +k - 1; p.push(disque(i * 6 + (n > 2 ? 2.5 : 0), -(n % 3) * 2.5, .75, 16)); } }); return p.length ? centrer(p) : null;
}

/** Forme de l'objet, puce et zones utiles des deux faces. */
function plan(q) {
  const e = epaisseur(q), obj = q.objet, ch = chanfrein(q, e), pl = { e, exclus: [], exRecto: [], garder: [], solide: null }; let cle, forme, plat = null;
  if (obj === "carte") {
    const W = q.largeur, H = q.hauteur; pl.w = W; pl.h = H; cle = `c${W}|${H}|${q.coins}|${q.outil}|${q.grattoir ? 1 : 0}|${q.braille ? q.braille_texte || q.nom : ""}|${ch}`; forme = [rectArrondi(W, H, q.coins)];
    const o = pl.outil = retenir("o" + cle, () => outil(q, W, H)); pl.exclus = o.exclus.map((p) => [p]); if (o.garder) pl.garder = [...pl.exclus];
    if (o.trous.length || o.ajout) forme = retenir("f" + cle, () => { let f = o.ajout ? unir([forme, o.ajout, o.curseur]) : forme; if (o.fente) f = booleen(f, o.fente, "moins"); return o.trous.length ? booleen(f, o.trous, "moins") : f; });
    else plat = [rectArrondi(W - 2 * ch, H - 2 * ch, q.coins - ch)];
    if (q.grattoir) { const s = q.outil !== "regle" ? 1 : -1, y = s * H / 2, z = [rect(-W / 2 - 1, Math.min(y - 9.5 * s, y + s), W / 2 + 1, Math.max(y - 9.5 * s, y + s))]; pl.grattoir = { y, sens: s, largeur: 8 }; pl.exRecto.push(z); pl.garder.push(z); }
    if (q.braille) {
      const m = Math.max(q.marge, 3), large = (p) => { const b = boite(p); return b[2] - b[0]; }; let t = (q.braille_texte || q.nom).trim(), g = braille(t); if (g && large(g) > W - 2 * m) g = braille(t.split(/\s+/)[0]);
      if (g && large(g) <= W - 2 * m) { const y = q.outil === "peigne" || q.outil === "jauge" ? H / 2 - m - 3 : -H / 2 + m + 3; pl.braille = deplacer(g, 0, y); pl.exRecto.push([rect(-W / 2, y - 5.5, W / 2, y + 5.5)]); } else pl.brailleLong = true;
    }
  } else if (obj === "presentoir") {
    const D = G.presentoir, P = D.plaques[q.plaque] || D.plaques.a6, { w: W, h: H } = P; pl.w = W; pl.h = H; cle = `p${W}|${H}|${q.coins}|${ch}`; forme = [rectArrondi(W, H, q.coins)]; plat = [rectArrondi(W - 2 * ch, H - 2 * ch, q.coins - ch)];
    pl.exclus.push([rect(-W / 2 - 1, -H / 2 - 1, W / 2 + 1, -H / 2 + D.socle_cache + 1)]); pl.garder = pl.exclus; pl.bas = -H / 2 + D.socle_cache + 1 + q.marge;      // bas de la plaque : glisse dans le socle
    pl.solide = { type: "presentoir", angle: D.socle_angle, cache: D.socle_cache, coul: "fond", epaisseur: e, ...P.socle };
  } else if (obj === "support") {
    const S = G.support.supports[`${q.format}|${q.orientation}`] || G.support.supports["eu|paysage"], W = S.w, T = S.t; pl.w = W; pl.h = S.d; cle = `s${W}|${T}|${S.d}`;
    forme = plat = booleen(deplacer([rectArrondi(W, S.d, S.coins)], 0, S.d / 2 - T / 2), [rect(-W, -T, W, T / 2)], "inter");
    pl.solide = { type: "support", ...S, y0: -T / 2, coul: q.couleurs === "hauteur" ? "accent" : "fond" };       // origine = centre de la tablette
  } else if (obj === "souvenir") {
    const S = G.souvenir.modeles[q.modele]; pl.souvenir = S; cle = `v${q.modele}|${ch}`; forme = [[S.contour]];
    if (S.trou) { const [x, y, r] = S.trou; forme = [[S.contour, disque(x, y, r, 32)[0].slice().reverse()]]; pl.exclus.push([disque(x, y, r + 2, 32)]); pl.garder = pl.exclus; }
  } else {
    cle = "k" + [q.forme, q.largeur, q.hauteur, q.anneau, q.anneau_type].join("|"); const F = retenir("f" + cle, () => porteCle(q)), [x, y, r] = F.trou;
    forme = [[F.contour, disque(x, y, r, 32)[0].slice().reverse()]]; pl.exclus.push([disque(x, y, F.garde, 40)]); pl.c0 = F.centre; cle += ch;
  }
  if (!pl.w) { const b = boite(forme); pl.w = b[2] - b[0]; pl.h = b[3] - b[1]; }
  pl.cle = cle; pl.contour = forme; pl.plat = plat || retenir("t" + cle, () => decaler(forme, -ch));
  const libre = zoneUtile(cle + "puce", pl.plat, 0, pl.garder.map((p) => [p, 0])).c, d0 = pl.c0 || [0, 0]; let v = d0;
  if (obj === "presentoir") {     // la puce sous l'icone ; icone et phrase a gauche du QR, ou au centre
    const xg = ch - pl.w / 2 + q.marge; v = [q.qr ? xg + 16 : 0, pl.bas + 16];
    if (q.icone !== "aucune") { const b = boite(ensemble(icone(q, q.appel, false))); v = [q.qr ? xg - b[0] + .6 : 0, pl.bas - b[1] + .6]; }
  }
  pl.puce = caler(q, libre, [v[0] + q.nfc_x, v[1] + q.nfc_y], d0);
  const reserve = { aucun: 0, double: 1.6 * q.cadre_largeur + 3.4 }[q.cadre] ?? q.cadre_largeur + 1.6, ex = pl.exclus.map((p) => [p, .4]);
  pl.recto = zoneUtile(cle + "r", pl.plat, obj === "support" ? q.marge : Math.max(q.marge, reserve), [...ex, ...pl.exRecto.map((p) => [p, 0])]);
  if (obj !== "support") pl.verso = zoneUtile(cle + "v", miroir(forme), q.marge + .15, ex.map(([p, m]) => [miroir(p), m]));
  return pl;
}
const exterieur = (ps) => ps.map((p) => [p[0]]), principal = (ps) => exterieur(ps).sort((a, b) => aire(b[0]) - aire(a[0])).slice(0, 1), ouvrir = (ps, r) => decaler(decaler(ps, -r), r), fermer = (ps, r) => decaler(decaler(ps, r), -r);
/** Point le plus degage de la forme ; son centre s'il l'est autant (capsule, rectangle). */
function coeur(f) { const b = boite(f), c = champ(f, [b[0] - 1, b[1] - 1, b[2] + 1, b[3] + 1], .25), p = plusProfond(c), m = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; return { c, p: lire(c, ...m) >= lire(c, ...p) - .12 ? m : p }; }
/** Silhouette du porte-cle (neuf formes) et son anneau : patte raccordee par des conges, ou trou. */
function porteCle(q) {
  const { forme, largeur: W, hauteur: H } = q, pi = Math.PI; let f;
  if (forme === "cercle") f = [disque(0, 0, H / 2, 96)]; else if (forme === "rectangle") f = [rectArrondi(W, H, Math.min(W, H) * .18)]; else if (forme === "ovale") f = transformer([disque(0, 0, 1, 96)], ([x, y]) => [x * W / 2, y * H / 2]);
  else if (forme === "hexagone") f = ouvrir([[[[W / 2, 0], [W / 4, H / 2], [-W / 4, H / 2], [-W / 2, 0], [-W / 4, -H / 2], [W / 4, -H / 2]]]], 2);
  else if (forme === "bouclier") { const c = Array.from({ length: 24 }, (_, i) => { const t = i / 23, u = 1 - t; return [(u * u + 2 * u * t) * W / 2, u * u * -H * .02 - 2 * u * t * H * .3 - t * t * H / 2]; }), d = [[W / 2, H / 2], ...c]; f = ouvrir([[[...d, ...d.slice(0, -1).reverse().map(([x, y]) => [-x, y])].reverse()]], 2.5); }
  else if (forme === "goutte") { const r = Math.min(W, H * .9) / 2, y = r - H / 2, a = Math.acos(r / (H / 2 - y)); f = ouvrir([[[[0, H / 2], ...arc(0, y, r, pi / 2 + a, pi * 2.5 - a, 90)]]], 1.6); }
  else if (forme === "etiquette") { const c = Math.min(H * .3, W * .4); f = ouvrir([[[[-W / 2 + c, H / 2], [-W / 2, H / 2 - c], [-W / 2, c - H / 2], [-W / 2 + c, -H / 2], [W / 2, -H / 2], [W / 2, H / 2]]]], 2); }
  else if (forme === "medaille") { const R = H / 2.44; f = unir([[disque(0, 0, R, 96)], ...Array.from({ length: 14 }, (_, i) => [disque(R * Math.cos(pi * i / 7), R * Math.sin(pi * i / 7), R * .22, 32)])]); }
  else f = [rectArrondi(W, H, Math.min(W, H) / 2, 24)];
  f = principal(centrer(f)); if (forme !== "cercle" && forme !== "medaille") { const b = boite(f), kx = W / (b[2] - b[0]), ky = H / (b[3] - b[1]); f = transformer(f, ([x, y]) => [x * kx, y * ky]); } const centre = coeur(f).p;
  const R = q.anneau_d / 2 + 2.8 + 1.6, u = { haut: [0, 1], gauche: [-1, 0], droite: [1, 0], coin: [-Math.SQRT1_2, Math.SQRT1_2] }[q.anneau], { c, p: c0 } = coeur(f), en = (m) => [c0[0] + u[0] * m, c0[1] + u[1] * m];
  let bord = 0; const r = f[0][0]; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = [r[j][0] - c0[0], r[j][1] - c0[1]], d = [r[i][0] - r[j][0], r[i][1] - r[j][1]], D = u[0] * d[1] - u[1] * d[0]; if (!D) continue; const t = (a[0] * d[1] - a[1] * d[0]) / D, s = (a[0] * u[1] - a[1] * u[0]) / D; if (s >= 0 && s <= 1 && t > bord) bord = t; }
  let o; if (q.anneau_type === "patte") { o = en(bord + R * .55); const d = [disque(...o, R, 56)], g = unir([f, d]); f = principal(unir([g, booleen(fermer(g, 3), [disque(...o, R * 2.4, 48)], "inter")])); }
  else { if (lire(c, ...c0) < R) throw new Refus("trop petit pour un trou"); let lo = 0, hi = bord; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (lire(c, ...en(bord - m)) >= R) hi = m; else lo = m; } o = en(bord - hi); }
  return { contour: f[0][0], centre, trou: [...o, q.anneau_d / 2], garde: R + .8 };
}

/* ------------------------------------------------------------------ elements : dessin, texte, QR, ondes */
const PICTOS = {};
function dessin(q) {
  if (q.logo === "aucun") return null; if (q.logo === "image") return agrandir(centrer(q.logo_polys), q.logo_taille);
  const p = PICTOS[q.logo_picto] ||= transformer(G.communs.pictos[q.logo_picto] || [], ([x, y]) => [x / 1000, y / 1000]); return p.length ? agrandir(p, q.logo_taille) : null;
}
const ensemble = (parts) => parts.flatMap((p) => p.polys), bouger = (parts, f) => parts.map((p) => ({ ...p, polys: f(p.polys) }));
/** Bloc des lignes : capitales, interlignes, alignement du moteur, centre sur (0, 0). */
function blocTexte(q) {
  const C = G.communs, caps = q.objet === "carte" ? C.cap_carte : [C.cap_nom_min, C.cap_min], l = []; let y = 0, avant = null;
  TEXTE.slice(0, q.texte_lignes).forEach((k, i) => {
    const t = (q[k] || "").trim().replace(/\s+/g, " "); if (!t) return;
    const pol = i ? q.police2 : q.police, h = Math.max(caps[i ? 1 : 0], C.police_min[pol] || 0, q.texte_face === "verso" ? C.cap_verso_min : 0, q.texte_taille * (i ? q.texte_ratio : 1));
    if (avant !== null) y -= h + (q.interligne + .35) * avant; const g = ligne(t, pol, h); if (!g.length) return; l.push({ zone: k, polys: g, y, h, b: boite(g) }); avant = h;
  });
  if (!l.length) return null; const filet = q.texte_filet && l.length > 1; if (filet) l.slice(1).forEach((x) => { x.y -= 1.6; });
  const W = Math.max(...l.map((x) => x.b[2] - x.b[0])), parts = l.map((x) => { const w = x.b[2] - x.b[0], dx = { gauche: 0, centre: (W - w) / 2, droite: W - w }[q.texte_align] - x.b[0]; return { zone: x.zone, polys: deplacer(x.polys, dx, x.y) }; });
  if (filet) { const a = boite(parts[0].polys), b = boite(parts[1].polys), m = (a[1] + b[3]) / 2; parts.push({ zone: "filet", polys: [rect(a[0], m - .3, a[2], m + .3)] }); }
  const b = boite(ensemble(parts)); return { parts: bouger(parts, (p) => deplacer(p, -(b[0] + b[2]) / 2, -(b[1] + b[3]) / 2)), caps: l.map((x) => x.h) };
}
/** Symbole sans contact (quatre ondes) centre sur (0, 0), phrase dessous sur une ou deux lignes. */
function icone(q, appel, verso) {
  const C = G.communs, s = Math.max(C.icone_min, q.icone_taille), w = Math.max(1.3, s * .1), pol = C.police_min[q.police2] ? "verdana_gras" : q.police2, a = 46 * Math.PI / 180;
  let o = [0, 1, 2, 3].map((k) => { const r = s * (.16 + .27 * k), n = 8 + 4 * k; return trait(Array.from({ length: n + 1 }, (_, i) => { const t = -a + 2 * a * i / n; return [r * Math.cos(t), r * Math.sin(t)]; }), w); });
  const b = boite(o); o = agrandir(centrer(o), s / Math.max(b[2] - b[0], b[3] - b[1])); const parts = [{ zone: "onde", polys: o }]; parts.cap = 0; if (!appel) return parts;
  const h = Math.max(verso ? C.cap_verso_min : C.cap_min, s * .2), mots = appel.split(/\s+/), t = boite(ligne(appel, pol, h)), p = []; let l = [appel], y = -s / 2 - 2;
  if (mots.length > 1 && t[2] - t[0] > 2 * s) { let c = 1, m = 1e9; for (let i = 1; i < mots.length; i++) { const d = Math.abs(mots.slice(0, i).join(" ").length - mots.slice(i).join(" ").length); if (d < m) { m = d; c = i; } } l = [mots.slice(0, c).join(" "), mots.slice(c).join(" ")]; }
  for (const x of l) { const g = ligne(x, pol, h); if (!g.length) continue; const d = boite(g); p.push(...deplacer(g, -(d[0] + d[2]) / 2, y - d[3])); y -= h * 1.75; }
  if (p.length) parts.push({ zone: "appel", polys: p }); parts.cap = h; return parts;
}

/** Fenetre lumineuse : petites ondes au-dessus de la puce a LED. */
function ondesLed(q, pl) { const r = q.nfc_taille / 2 - 2, g = [disque(0, 0, 1.6)]; for (let k = 1; k < 4; k++) g.push(trait(Array.from({ length: 17 }, (_, i) => { const a = (-50 + 100 * i / 16) * Math.PI / 180; return [r * k / 3.2 * Math.cos(a) - r * .35, r * k / 3.2 * Math.sin(a)]; }), 1.2)); return deplacer(g, ...pl.puce); }

/** Points de controle d'une forme : ses sommets, et un point au moins tous les mm. */
function points(ps, tol = 0) {
  const o = []; for (const p of ps) { const r = tol ? simplifier(p[0], tol) : p[0]; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [a, b] = r[j], [c, d] = r[i], n = Math.ceil(Math.hypot(c - a, d - b)); for (let k = 1; k < n; k++) o.push([a + (c - a) * k / n, b + (d - b) * k / n]); o.push(r[i]); } } return o;
}
const ESSAIS = (() => { const l = []; for (let x = -20; x <= 20; x++) for (let y = -12; y <= 12; y++) l.push([x, y]); return l.sort((a, b) => a[0] ** 2 + a[1] ** 2 - b[0] ** 2 - b[1] ** 2); })();

/** Tous les elements poses (repere de leur face), avec les regles du moteur : jamais l'un sur l'autre, jamais hors zone.
 *  gene : un logo, un texte ou une icone du recto a du bouger ou retrecir (le logo agrandi est alors trop grand).
 *  final : le texte trop long est montre entier, en petit (avec une alerte) au lieu d'etre coupe au bord.
 *  rem : ce qui a ete corrige ; « ! » devant = le moteur refuserait l'objet tel quel.
 *  essai : mise en page a l'essai, on sort au premier defaut qui la condamne (1 : refus ; 2 : logo agrandi qui gene) : l'ecriture reste fluide. */
class Perdu extends Error { constructor(rem) { super("essai"); this.rem = rem; } }
let nLogos = 0; const idsLogos = new WeakMap(), idLogo = (l) => { if (!idsLogos.has(l)) idsLogos.set(l, ++nLogos); return idsLogos.get(l); };
function elements(q, pl, final = false, essai = 0) {
  const note = (stop) => { const l = []; if (essai) l.push = (x) => { l[l.length] = x; if (stop(x)) throw new Perdu(l); }; return l; };
  const els = [], rem = note((x) => x[0] === "!" || (essai > 1 && x[0] === "~")), gene = note(() => essai > 1), C = G.communs, pres = q.objet === "presentoir", silence = {}, info = {}, libres = (n) => pres && (n === "texte" || n === "logo");     // presentoir : re-empiles ensuite
  const ecart = (a, b) => (a === "texte" || b === "texte") && ["logo", "icone", "qr"].includes(a === "texte" ? b : a) ? 1.8 : .6, calculer = (e, Z) => champ(ensemble(e.parts), [Z.c.x0, Z.c.y0, Z.c.x0 + (Z.c.nx - 1) * Z.c.p, Z.c.y0 + (Z.c.ny - 1) * Z.c.p], .5);
  const marque = { qr: () => `${q.lien}|${q.qr_fenetre}`, logo: () => q.logo === "image" ? idLogo(q.logo_polys) : q.logo_picto, icone: () => `${q.appel}|${q.appel_verso}|${q.police2}|${q.icone_taille}` };
  const dist = (e, Z) => e.c ||= marque[e.nom] ? retenir(["c", e.nom, marque[e.nom](), pl.cle, e.face, q.marge, q.cadre, ...boite(ensemble(e.parts)).map((v) => v.toFixed(2))].join("|"), () => calculer(e, Z)) : calculer(e, Z);      // seul le texte change d'un essai a l'autre : le reste est garde
  function poser(nom, parts, face, ancre, dx, dy, rendu, h, o = {}) {
    const Z = pl[face]; if (!Z) return 0; const { c, b: zb } = Z, puce = face === "verso" ? [-pl.puce[0], pl.puce[1]] : pl.puce, mini = o.mini ?? .5, geneur = face === "recto" && nom !== "qr"; let sx = 0, sy = 0, serre = false;
    const dans = (pts, m, x, y, occ) => { for (const [u, v] of pts) if (lire(c, u + x, v + y) < -m) return false; if (occ) for (const [f, e] of occ) for (const [u, v] of pts) if (lire(f, u + x, v + y) > -e) return false; return true; };
    const placer = (g) => {
      const ps = ensemble(g), b = boite(ps), v = "hb".includes(ancre[0]) ? ancre[0] : "c", z = "gd".includes(ancre.at(-1)) ? ancre.at(-1) : "c"; let tx, ty;
      if (ancre === "pastille") [tx, ty] = [puce[0] + dx, puce[1] + dy];
      else {
        tx = { g: zb[0] - b[0], d: zb[2] - b[2], c: (zb[0] + zb[2] - b[0] - b[2]) / 2 }[z] + dx; ty = { h: zb[3] - b[3], b: zb[1] - b[1], c: (zb[1] + zb[3] - b[1] - b[3]) / 2 }[v] + dy;
        if (!dx && !dy) {           // coin arrondi, forme ronde : recule vers le centre jusqu'a tenir
          const pts = points(ps, .02); if (!dans(pts, .02, tx, ty)) { const g0 = centroide(ps), ux = Z.centre[0] - g0[0] - tx, uy = Z.centre[1] - g0[1] - ty, L = Math.hypot(ux, uy); for (let k = 1; k <= 80 && L > 1e-6; k++) { const m = Math.min(L, .5 * k) / L; if (dans(pts, .02, tx + ux * m, ty + uy * m)) { tx += ux * m; ty += uy * m; break; } if (.5 * k >= L) break; } }
        }
      }
      return bouger(g, (p) => deplacer(p, tx + sx, ty + sy));
    };
    let p = placer(parts), pts = points(ensemble(p), .02), k = 1;
    const voisins = () => els.filter((e) => e.face === face && !libres(nom) && !libres(e.nom)).map((e) => [dist(e, Z), ecart(e.nom, nom) + (silence[e.nom] || 0) + (silence[nom] || 0) - .3]);
    let occ = voisins(), bon = dans(pts, .3, 0, 0, occ); const t4 = boite(ensemble(p));
    if (!bon && occ.length) {
      const i = nom === "texte" ? els.findIndex((e) => e.face === face && e.nom === "logo") : -1;
      if (i >= 0) { const e = els[i], [gx, gy] = centroide(ensemble(e.parts)); for (const s of [.9, .8, .7, .6, .5]) { const r = { ...e, parts: bouger(e.parts, (x) => agrandir(x, s, gx, gy)), c: null }, f = dist(r, Z); if (pts.every(([x, y]) => lire(f, x, y) < -1.77)) { els[i] = r; occ = voisins(); bon = dans(pts, .3, 0, 0, occ); rem.push("logo reduit"); if (geneur) gene.push("logo"); break; } } }      // le texte reste lisible : c'est le logo qui cede
      const large = t4[2] - t4[0] > zb[2] - zb[0] + .7 || t4[3] - t4[1] > zb[3] - zb[1] + .7;          // plus grand que la zone : inutile de chercher une place
      if (!bon && !large) { const env = points(ensemble(p), .25), t = ESSAIS.find(([x, y]) => dans(env, .3, x, y, occ)); if (geneur) gene.push(nom); if (t) { [sx, sy] = t; p = placer(parts); bon = true; rem.push("decale " + nom); } }
    }
    if (!bon && o.fixe) { rem.push("!qr"); return 0; }
    if (!bon) {
      const bas = Math.min(1, Math.max(.5, mini)), tient = (m) => dans(points(ensemble(placer(bouger(parts, (x) => agrandir(x, m)))), .05), .3, 0, 0, occ);
      if (bas < 1 && tient(bas)) { let lo = bas, hi = 1; for (let i = 0; i < 7; i++) { const m = (lo + hi) / 2; if (tient(m)) lo = m; else hi = m; } k = Math.floor(lo * 100) / 100; if (nom !== "qr") gene.push(nom); }
      else { if (geneur) gene.push(nom); if (nom === "texte" && (t4[2] - t4[0]) * bas > zb[2] - zb[0] + .7) rem.push("impossible"); serre = true; rem.push((mini <= .5 ? "~depasse " : nom === "texte" ? "!grand " : "grand ") + nom); k = bas; if (final && nom === "texte") while (k > .3 && !tient(k)) k -= .04; }
      if (k < 1) p = placer(bouger(parts, (x) => agrandir(x, k)));
      if (!points(ensemble(p), .05).every(([x, y]) => lire(c, x, y) > -.6)) { const bord = retenir("bord" + pl.cle + face, () => decaler(face === "verso" ? miroir(pl.contour) : pl.plat, -.6)); const avant = nom === "icone" ? aires(ensemble(p)) : 0; p = bouger(p, (x) => booleen(x, bord, "inter")).filter((x) => x.polys.length); if (avant && aires(ensemble(p)) < avant * .985) rem.push("~coupe " + face); }      // le moteur imprime la phrase du scan coupee au bord, sans la refuser
    }
    if (p.length) els.push({ nom, face, serre, parts: p, rendu: face === "verso" ? "grave" : rendu, acc: q.couleurs === "details", h: face === "verso" ? Math.max(h, C.ep_verso) : h }); return k;
  }
  const H = (r) => r === "relief" ? q.relief : q.gravure, L = dessin(q), T = blocTexte(q);
  if (L) { const parts = [{ zone: q.logo === "image" ? "logo" : "dessin", polys: L }]; poser("logo", parts, q.logo_face, q.logo_pos, q.logo_dx, q.logo_dy, q.logo_rendu, H(q.logo_rendu)); }
  if (T) {
    const caps = q.objet === "carte" ? C.cap_carte : [C.cap_nom_min, C.cap_min];
    poser("texte", T.parts, q.texte_face, q.texte_pos, q.texte_dx, q.texte_dy, q.texte_rendu, H(q.texte_rendu), { mini: Math.max((q.texte_face === "verso" ? C.cap_verso_min : caps[1]) / Math.min(...T.caps), caps[0] / T.caps[0]) });
  }
  if (q.qr) {
    const m = retenir("qr" + q.lien, () => qr(q.lien)), n = m.length; let cote = q.qr_taille, mod = cote / n; if (mod < .6) { cote = Math.ceil(n * 6) / 10; mod = cote / n; } if (q.qr_fenetre && mod < 1 - 1e-6) { cote = n; mod = 1; }      // modules jamais plus fins que la buse
    silence.qr = q.qr_fenetre ? 0 : 4 * mod; info.module = mod;
    poser("qr", [{ zone: "qr", polys: retenir(`qr${q.lien}|${cote}|${q.qr_fenetre}`, () => imbriquer(polysQr(m, cote, q.qr_fenetre))) }], q.qr_face, q.qr_pos, q.qr_dx, q.qr_dy, q.qr_rendu, q.qr_fenetre ? Math.max(H(q.qr_rendu), .6) : H(q.qr_rendu), { fixe: true });
  }
  const I = { aucune: [], recto: [["recto", q.appel]], verso: [[q.objet === "support" ? "recto" : "verso", q.appel]], les_deux: [["recto", q.appel], ["verso", q.appel_verso]] }[q.icone];
  for (const [f, appel] of I) { const v = f === "verso", parts = icone(q, appel, v), cap = parts.cap; poser("icone", parts, f, q.icone_pos === "pastille" && appel && v ? "c" : q.icone_pos, q.icone_dx, q.icone_dy, q.icone_rendu, H(q.icone_rendu), { mini: cap ? (v ? C.cap_verso_min : C.cap_min) / cap : C.icone_min / q.icone_taille }); }
  if (!pres) for (const t of els.filter((e) => e.nom === "texte")) for (const o of els) if (o.face === t.face && ["logo", "icone", "qr"].includes(o.nom)) { const f = dist(o, pl[o.face]); if (points(ensemble(t.parts), .02).some(([x, y]) => lire(f, x, y) > (o.serre ? -1.53 : -1.45))) rem.push("!touche " + o.nom); }
  if (!pres) els.forEach((a, i) => els.slice(i + 1).forEach((b) => { if (a.face === b.face && a.nom !== "texte" && b.nom !== "texte") { const f = dist(a, pl[a.face]); if (points(ensemble(b.parts), .05).some(([x, y]) => lire(f, x, y) > .3)) rem.push(`~chevauche ${a.nom} ${b.nom}`); } }));
  if (q.lumiere !== "aucune") { const Z = pl.recto, f = dist({ parts: [{ polys: ondesLed(q, pl) }] }, Z); for (const e of els) if (e.face === "recto" && points(ensemble(e.parts), .05).some(([x, y]) => lire(f, x, y) > -.8)) rem.push("~traverse " + e.nom); }      // les ondes ne traversent pas un texte
  return { els, rem, info, gene };
}
/** Logo du client (logo_genereux du moteur) : les modeles prevoient la place d'un pictogramme, un logo large y serait minuscule.
 *  Il grandit tant que rien ne bouge autour ; s'il reste petit, il passe en haut de la carte, les textes dessous, sans bande ni motif. */
function genereux(q, juger) {
  if (q.logo !== "image") return q; const brut = q.modele_rendu, bande = brut.logo === "grave" && q.bande !== "aucune" && q.bande !== "diagonale", debout = bande && (q.bande === "gauche" || q.bande === "droite"), un = (v) => Math.round(v * 10) / 10;
  if (bande && !debout) q = { ...q, bande_taille: Math.max(q.bande_taille, 18), logo_dy: 0 }; if (q.motif !== "aucun" && brut.motif === "relief" && q.couleurs === "hauteur") q = { ...q, motif: "aucun" };      // motif de la couleur du logo : il s'y perdrait
  const b = boite(q.logo_polys), [u, v] = q.logo_polys.cotes || [b[2] - b[0], b[3] - b[1]], l = un(u * q.logo_taille), h = un(v * q.logo_taille), r = l / Math.max(h, .1), base = Math.max(l, h), carte = q.objet === "carte", pres = q.objet === "presentoir"; if (r < 1.25) return q;
  const but = pres ? Math.min(16 * r, 78) : carte ? Math.min((bande || q.nfc_mode === "double" ? 10 : 12) * r, 60) : Math.min(11 * r, (q.largeur || 60) * .7), cale = (t) => pres && q.plaque !== "a6" ? Math.min(t, 15) : t;
  const grandir = (p, mini, max = 0) => {
    for (const k of [1, .85, .7, .6, .5, .4]) { const t = un(but * k); if (t <= mini) break; if (max && t > max) continue; const e = { ...p, logo_taille: cale(t) }, j = juger(e, 2); if (j.refus) continue; if (pres) empiler(e, j.pl, j); if (!j.gene.length && !j.rem.some((x) => /^[!~]/.test(x))) return [e, t]; } return [null, base];
  };
  const [p, t] = debout ? [null, base] : grandir(q, base + .5, q.bande === "diagonale" ? 30 : 0);          // bande etroite sur le cote : il n'y grandit pas ; diagonale : jamais croisee
  if (carte && q.nfc_mode !== "double" && q.lumiere === "aucune" && t < .7 * but) {
    const haut = { ...q, logo_pos: "h", logo_face: "recto", logo_rendu: q.finition === "grave" ? "grave" : "relief", logo_dx: 0, logo_dy: 0, texte_pos: "b", texte_align: "centre", texte_dx: 0, texte_dy: 0, bande: "aucune", ...(q.motif_face === "recto" ? { motif: "aucun" } : {}) };
    for (const serre of [{}, { texte_taille: Math.min(q.texte_taille, 5), interligne: Math.min(q.interligne, .55) }]) { const [p2] = grandir({ ...haut, ...serre }, t * 1.2); if (p2) return p2; }
  }
  return p || q;
}

/** Commande trop serree : memes essais que la boutique (fabricable), par petits pas. « ! » : refuse ; « ~ » : faisable mais laid. */
function ajuster(q) {
  const juger = (p, essai = 0) => { try { const pl = plan(p), r = { q: p, pl, ...elements(p, pl, false, essai) }; r.mal = r.rem.some((x) => x[0] === "!") ? 2 : r.rem.some((x) => x[0] === "~") ? 1 : 0; return r; } catch (e) { if (e instanceof Perdu) return { q: p, refus: true, rem: [...e.rem], mal: 2 }; if (!(e instanceof Refus)) throw e; return { q: p, refus: true, rem: ["!refus"], mal: 2 }; } };
  q = genereux(q, juger); const un = juger(q); if (!un.mal || !["carte", "porte_cle", "support"].includes(q.objet)) return un;
  const df = un.rem.filter((x) => x[0] === (un.mal > 1 ? "!" : "~")), logo = q.logo !== "aucun", carte = q.objet === "carte", zero = { logo_dx: 0, logo_dy: 0, texte_dx: 0, texte_dy: 0 }, mini = q.logo === "image" ? G.communs.logo_min.image : q.logo_picto === "monogramme" ? G.communs.logo_min.monogramme : G.communs.logo_min.picto;
  const serre = { texte_taille: Math.min(q.texte_taille, 4.5), interligne: Math.min(q.interligne, .45) }, textes = [{}, serre, { ...serre, police2: "bebas" }];
  const logos = [{}, ...(logo ? [.8, .6].map((k) => ({ logo_taille: Math.max(mini, Math.round(q.logo_taille * k * 10) / 10) })) : [])], gauche = ["hg", "g", "bg"].map((t) => ({ texte_pos: t, texte_align: "gauche", ...zero })), places = [{}];
  if (carte && q.nfc_mode === "double") places.push({ icone_taille: 16 }, ...[-3, -1].map((y) => ({ icone_taille: 16, nfc_x: 24, nfc_y: y, texte_pos: "hg", texte_align: "gauche", logo_pos: "bg", motif: "aucun", bande: "aucune", ...zero })));
  else if (carte && q.lumiere !== "aucune") places.push(...gauche.flatMap((g) => [[24, -8], [24, 0], [24, 8], [27, 3]].map(([x, y]) => ({ ...g, nfc_x: x, nfc_y: y, bande: "aucune" }))));
  else if (carte && logo && q.logo_face !== "verso") places.push({ logo_pos: "g", texte_pos: "d", ...zero }, { logo_pos: "d", texte_pos: "g", texte_align: "gauche", ...zero }); else if (carte) places.push(...gauche);
  else if (q.objet === "porte_cle") { const R = ["cercle", "medaille", "hexagone", "goutte", "bouclier"].includes(q.forme), k = (v, m) => Math.round(v * m * 10) / 10; places.push(...[1.12, 1.25, 1.4, 1.6].map((m) => ({ largeur: k(q.largeur, m), ...(R ? { hauteur: k(q.hauteur, m) } : {}) }))); }      // nom long : porte-cle plus large, jamais le nom coupe
  if (carte && q.nfc_mode !== "double" && q.lumiere === "aucune") {          // dernier recours : tout au centre, logo en haut, ni bande, ni cadre, ni motif
    const nu = { logo_pos: "h", logo_face: "recto", logo_rendu: q.finition === "grave" ? "grave" : "relief", texte_align: "centre", texte_filet: 0, bande: "aucune", cadre: "aucun", marge: Math.min(q.marge, 3), ...zero, ...(q.motif_face === "recto" ? { motif: "aucun" } : {}) }; places.push(...(logo ? ["b", "c"] : ["c", "b"]).map((t) => ({ ...nu, texte_pos: t })));
  }
  const puce = q.nfc_mode !== "sans", qrs = [...(puce && df.every((x) => /\bqr\b/.test(x)) ? [] : [{}]), ...(puce && q.qr ? [{ qr: 0 }] : [])], vus = new Set(["{}"]), perdus = new Set(un.rem.includes("impossible") ? ["[{},null,null]"] : []);       // perdus : ecritures plus larges que la place (largeur et marge de l'essai), ou que soit le dessin
  let moindre = un.mal === 1 ? un : null;
  for (const a of qrs) for (const b of places) for (const c of logos) for (const d of textes) { const x = { ...a, ...b, ...c, ...d }, k = JSON.stringify(x); if (vus.has(k)) continue; vus.add(k); const t = JSON.stringify([d, b.largeur, b.marge]); if (perdus.has(t)) continue; const r = juger({ ...q, ...x }, 1); if (!r.mal) return r; if (r.rem.includes("impossible")) perdus.add(t); if (r.mal === 1) moindre ||= r; }
  const r = moindre || un; return r.refus || r.mal < 2 ? r : { ...r, ...elements(r.q, r.pl, true) };
}

/* ------------------------------------------------------------------ decors : cadre, bande, motif, etoiles, souvenir */
function cadre(q, pl) {
  const w = q.cadre_largeur, P = pl.plat, trou = (p, e) => [...p, ...decaler([p], -e).map((x) => x[0].slice().reverse())], bague = (r, e) => decaler(P, -r).map((p) => trou(p, e)); let g;
  if (q.cadre === "bord") g = P.map((p) => trou(p, w)); else if (q.cadre === "filet") g = bague(.9, w); else if (q.cadre === "double") g = [...bague(.9, w), ...bague(2.1 + w, Math.max(.6, .6 * w))];
  else {                          // coins Art deco : deux equerres par coin
    const ext = decaler(P, -.9), [x0, y0, x1, y1] = boite(ext), L = Math.min(14, .24 * Math.min(x1 - x0, y1 - y0)), l = [];
    for (const [sx, sy, cx, cy] of [[1, 1, x0, y0], [-1, 1, x1, y0], [1, -1, x0, y1], [-1, -1, x1, y1]]) for (const [k, m] of [[0, L], [w + .9, .62 * L]]) { const x = cx + sx * k, y = cy + sy * k, r = [[x, y], [x + sx * m, y], [x + sx * m, y + sy * w], [x + sx * w, y + sy * w], [x + sx * w, y + sy * m], [x, y + sy * m]]; l.push([aire(r) < 0 ? r.reverse() : r]); } g = booleen(l, ext, "inter");
  }
  for (const e of pl.exclus) g = booleen(g, decaler(e, .6), "moins"); return g.filter((p) => aires([p]) > .6);
}
function bande(q, pl) {
  const [x0, y0, x1, y1] = boite(pl.plat), b = q.bande_taille, W = x1 - x0, H = y1 - y0; let r;
  if (q.bande === "diagonale") { const a = Math.atan2(.62 * H, .5 * W), cx = x1 - .25 * W, cy = y0 + .31 * H, c = Math.cos(a) * (W + H), s = Math.sin(a) * (W + H), u = -Math.sin(a) * b / 2, v = Math.cos(a) * b / 2; r = [[[cx - c - u, cy - s - v], [cx + c - u, cy + s - v], [cx + c + u, cy + s + v], [cx - c + u, cy - s + v]]]; }
  else r = { bas: rect(x0 - 1, y0 - 1, x1 + 1, y0 + b), haut: rect(x0 - 1, y1 - b, x1 + 1, y1 + 1), gauche: rect(x0 - 1, y0 - 1, x0 + b, y1 + 1), droite: rect(x1 - b, y0 - 1, x1 + 1, y1 + 1) }[q.bande];
  let g = booleen(pl.plat, [r], "inter"); for (const e of pl.exclus) g = booleen(g, decaler(e, .6), "moins"); return g;
}
/** Motif de surface : la formule donne la matiere, la zone et les autres elements (a 1,4 mm) la decoupent. */
function surface(q, pl, face, autres) {
  const Z = pl[face], P = .1, v = face === "verso", puce = v ? [-pl.puce[0], pl.puce[1]] : pl.puce, [a, b, c, d] = Z.b, x0 = Math.floor(a), y0 = Math.floor(b), nx = Math.round((Math.ceil(c) - x0) / P) + 1, ny = Math.round((Math.ceil(d) - y0) / P) + 1;
  const z = q.motif_zone, W = c - a, H = d - b, remplir = (ps, m, val) => tramer(ps, x0, y0, P, nx, ny, m, val), suite = (m) => suivre(m, x0, y0, P, nx, ny);
  const cle = ["m", pl.cle, face, q.marge, q.cadre, q.motif, z, q.motif_taille, q.motif_rendu, puce, q.nfc_taille].join("|"), base = retenir(cle, () => {
    const inter = (r) => booleen(Z.polys, [r], "inter"); let zone = Z.polys;
    if (z === "bandeau") zone = inter(rect(a, b, c, b + .34 * H)); else if (z === "haut") zone = inter(rect(a, d - .34 * H, c, d)); else if (z === "gauche") zone = inter(rect(a, b, a + W / 3, d)); else if (z === "droite") zone = inter(rect(c - W / 3, b, c, d));
    else if (z === "coin") zone = inter([[[c - .5 * W, b], [c, b], [c, b + .7 * H]]]);
    else if (z === "halo") { const r = q.nfc_taille / 2 * (q.nfc_forme === "rond" ? 1 : Math.SQRT2) + 1.5; zone = inter([disque(...puce, r + Math.max(6, 1.6 * q.motif_taille), 72)[0], disque(...puce, r, 72)[0].slice().reverse()]); }
    if (!zone.length) return null; const m = remplir(zone); if (z === "pourtour") remplir(niveau(Z.c, 6), m, 0);
    // le moteur dessine le motif vu du recto, meme au verso : ici la face est retournee, donc la trame aussi
    const bz = boite(zone), zm = (v ? [-bz[2], bz[1], -bz[0], bz[3]] : bz).map((t) => Math.round(t * 10) / 10), f = motif(q.motif, q.motif_taille, v ? -(x0 + (nx - 1) * P) : x0, y0, P, nx, ny, pl.puce, zm), haute = !v && q.motif_rendu === "relief" ? 1 : 0;
    for (let j = 0, k = 0; j < ny; j++) for (let i = 0; i < nx; i++, k++) if (m[k] && f[v ? j * nx + nx - 1 - i : k] !== haute) m[k] = 0; return nettoyer(m, nx, ny);
  });
  if (!base) return []; if (!autres.length) return retenir(cle + "seul", () => suite(base));
  const m = base.slice(); for (const ps of autres) if (ps.length) remplir(decaler(ps, 1.4, .3), m, 0); return suite(m);
}
/** Recto d'une carte souvenir : dessin fixe du modele, trois lignes du client (la plus grande taille qui tient). */
function souvenir(q, pl) {
  const S = pl.souvenir, rem = [], parts = [], C = G.communs, duo = (S.duo && q.nom.split(/\s+(?:&|et|\+)\s+/)) || [], P = duo.length > 1 && duo[0].trim() && duo[1].trim() ? S.duo : S;
  const mots = { "@nom": q.nom, "@a": duo[0], "@b": duo.slice(1).join(" & "), "@2": q.ligne2, "@3": q.ligne3 }, zones = { "@2": "ligne2", "@3": "ligne3" };
  for (const l of P.lignes) {
    const t = (mots[l.t] ?? l.t).trim(), zone = zones[l.t] || "nom", pol = l.p === 1 ? q.police : q.police2; if (!t) continue;
    const faire = (pol) => { const mini = Math.max(l.min, C.police_min[pol] || 0); let cap = Math.max(l.max, mini), g, b, w; for (;;) { g = ligne(t, pol, cap); if (!g.length) return null; b = boite(g); w = b[2] - b[0]; if (w <= l.l || cap <= mini + 1e-6) break; cap = Math.max(mini, Math.min(cap - .1, cap * l.l / w)); } return { g, b, cap, trop: w > l.l + .05 }; };
    let r = faire(pol); if (r?.trop && pol !== "bebas") r = faire("bebas"); if (!r) continue; if (r.trop) rem.push("!grand " + zone);      // trop long : ecriture etroite plutot qu'un refus
    parts.push({ zone, polys: deplacer(r.g, l.x - (l.a === "c" ? (r.b[0] + r.b[2]) / 2 : r.b[0]), l.y - r.cap / 2) });
  }
  const el = (nom, parts) => ({ nom, face: "recto", parts, rendu: "relief", acc: false, h: q.relief }); return { rem, els: [el("dessin", [{ zone: "decor", polys: P.dessin }]), ...(parts.length ? [el("texte", parts)] : [])] };
}
const etoiles = (large, max) => retenir(`etoiles${large}|${max}`, () => { const r = Math.min(max, Math.max(4.8, large / 12.5)), e = []; for (let i = 10; i > 0; i--) { const u = i % 2 ? r * .45 : r; e.push([u * Math.sin(Math.PI * i / 5), u * Math.cos(Math.PI * i / 5)]); } const un = decaler(decaler([[e]], -.3, .1), .3, .1); return centrer([-2, -1, 0, 1, 2].flatMap((k) => deplacer(un, k * 2.3 * r, 0))); });
/** Presentoir : logo, nom et phrase, etoiles empiles depuis le haut ; icone et QR restent en bas. */
function empiler(q, pl, r) {
  const b = boite(pl.plat), m = q.marge, y1 = b[3] - m, B = (e) => boite(ensemble(e.parts)), pile = ["logo", "texte"].flatMap((n) => r.els.filter((e) => e.nom === n)), grave = q.finition === "grave";
  if (q.etoiles) { const e = { nom: "etoiles", face: "recto", parts: [{ zone: "etoiles", polys: etoiles(b[2] - b[0] - 2 * m, q.plaque === "a6" ? 6 : 5) }], rendu: grave ? "grave" : "relief", acc: q.couleurs === "details", h: grave ? q.gravure : q.relief }; pile.push(e); r.els.push(e); }
  const bas = r.els.filter((e) => e.nom === "icone" || e.nom === "qr"), hb = bas.length ? Math.max(...bas.map((e) => B(e)[3] + (e.nom === "qr" ? 4 * r.info.module : 0))) : pl.bas; let y = y1, e = 4; if (!pile.length) return;
  e += Math.max(0, Math.min((y1 - hb - 2 - pile.reduce((s, x) => s + B(x)[3] - B(x)[1], 0) - 4 * (pile.length - 1)) / (pile.length + 1), 8));
  for (const x of pile) { const c = B(x); x.parts = bouger(x.parts, (p) => deplacer(p, -(c[0] + c[2]) / 2, y - c[3])); y -= c[3] - c[1] + e; }
  if (bas.length && y + e < hb + 2) r.rem.push("!haut"); if (B(pile.at(-1))[1] < pl.bas) r.rem.push("!socle");
}

/* ------------------------------------------------------------------ assemblage */
const dernier = { cle: "", logo: null, r: null };
/** Calcul commun aux deux faces, garde tant que rien ne change. */
function tout(cfg, logo) {
  if (!pret(cfg)) throw Error("composer : attendre charger(cfg)");
  const { contact: _c, noms: _n, lienVerso: _l, ...utile } = cfg, cle = JSON.stringify(utile); if (dernier.cle === cle && dernier.logo === logo) return dernier.r;
  const r = ajuster(reglages(cfg, logo)); if (r.refus) Object.assign(r, { els: [], info: {}, pl: plan({ ...r.q, nfc_mode: "sans", qr: 0, icone: "aucune", nfc_x: 0, nfc_y: 0, marge: 1, cadre: "aucun" }) });      // objet impossible : sa forme seule, et l'explication
  else if (cfg.objet === "souvenir") { const s = souvenir(r.q, r.pl); r.els.push(...s.els); r.rem.push(...s.rem); } else if (cfg.objet === "presentoir") empiler(r.q, r.pl, r);
  Object.assign(dernier, { cle, logo, r }); return r;
}

export function composer(cfg, { logo = null, face = "recto" } = {}) {
  const lg = logo?.polys || logo, { q, pl, els, rem } = tout(cfg, lg?.length ? lg : null), h = q.couche, couches = [], zones = [], verso = face === "verso", e = pl.e, acc = q.couleurs === "details";
  const deux = q.couleurs === "hauteur", lisse = q.finition === "grave", inverse = q.face_plateau && deux, semelle = q.semelle ? haut(Math.max(q.gravure, .6), h) : 0;     // semelle : premieres couches du dos dans la couleur du decor
  const dessus = verso ? (semelle || inverse ? "accent" : "fond") : deux && lisse && !inverse ? "accent" : "fond", miens = els.filter((x) => x.face === face), B4 = (p) => { const b = boite(p); return { x: b[0], y: b[1], w: b[2] - b[0], h: b[3] - b[1] }; };
  const ajouter = (z0, z1, coul, polys, zone, genre) => { if (polys.length) couches.push({ z0: +z0.toFixed(2), z1: +z1.toFixed(2), coul, polys, zone, genre }); };
  const relief = (p, t, z, zone, a) => ajouter(z, z + t, deux || a ? "accent" : "fond", p, zone, "relief");
  const creuser = (p, d, zone, a) => { if (a) ajouter(-d, 0, "accent", p, zone, "incruste"); else ajouter(-d, 0, inverse || (verso && d < semelle - 1e-6) ? "accent" : "fond", p, zone, "creux"); };
  const limite = Math.max(h, Math.floor((e - .4 - (els.some((x) => x.rendu === "grave" && x.face !== face) ? .6 : 0)) / h + 1e-6) * h), prof = (v) => Math.min(surCouches(v, h, !verso), limite);       // il reste toujours de la matiere
  // --- ce que le modele ajoute autour des elements du client
  const autres = miens.map((x) => ensemble(x.parts)); let B = null, hb = 0, trame = null;
  if (!verso && q.cadre !== "aucun") { const c = retenir("cadre" + pl.cle + q.cadre + q.cadre_largeur, () => cadre(q, pl)); autres.push(c); if (lisse) creuser(c, prof(q.gravure), "decor", acc); else relief(c, surCouches(q.relief, h, true), 0, "decor", acc); }
  if (!verso && q.bande !== "aucune") { B = retenir("bande" + pl.cle + q.bande + q.bande_taille, () => bande(q, pl)); hb = surCouches(q.bande_rendu === "relief" ? q.relief : q.gravure, h, true); autres.push(B); }
  if (q.motif !== "aucun" && q.motif_face === face && q.motif_zone !== "bande") trame = surface(q, pl, face, autres);      // « dans la bande » : le moteur ecarte le motif de la bande elle-meme, elle sort lisse
  const coupe = (p) => { const a = boite(p), b = boite(B); return a[0] > b[2] || b[0] > a[2] || a[1] > b[3] || b[1] > a[3] ? [[], p] : [booleen(p, B, "inter"), booleen(p, B, "moins")]; }; let plein = B;
  for (const x of miens) for (const { zone, polys } of x.parts) {
    const z = zone === "filet" ? "nom" : zone; if (zone !== "filet") zones.push({ id: z, ...B4(polys) });
    if (x.rendu === "relief") { const r = surCouches(x.h, h, true); if (!B || lisse) relief(polys, r, 0, z, x.acc); else { const [d, o] = coupe(polys); relief(d, r, hb, z, x.acc); relief(o, r, 0, z, x.acc); } continue; }
    if (!B) { creuser(polys, prof(x.h), z, x.acc); continue; }
    const [d, o] = coupe(polys); creuser(o, prof(x.h), z, x.acc); if (!d.length) continue; plein = booleen(plein, d, "moins"); if (!lisse) creuser(d, prof(x.h), z, false);     // bande creusee : les lettres restent au niveau du dessus
  }
  if (B) {
    if (lisse) creuser(plein, hb, "decor", acc); else relief(plein, hb, 0, "decor", acc);
  }
  if (trame?.length) { if (!verso && q.motif_rendu === "relief") relief(trame, surCouches(q.motif_profondeur, h, true), 0, "decor", false); else creuser(trame, prof(q.motif_profondeur), "decor", false); }
  if (!verso) {
    const o = pl.outil; if (o?.graver.length) creuser(o.graver, .6, "decor", acc); if (o?.regle) ajouter(2 - e, 0, inverse ? "accent" : "fond", o.regle, "decor", "creux"); if (o?.vernier) creuser(o.vernier, .4, "decor", false); if (o?.jour) ajouter(.2 - e, 0, "fond", o.jour, "decor", "creux");
    if (pl.braille) relief(pl.braille, .6, 0, "decor", acc);
    if (q.lumiere !== "aucune") { const p = ondesLed(q, pl); ajouter(q.lumiere === "ajouree" ? -.6 : -.2, 0, "fond", p, "onde", "lumiere"); zones.push({ id: "onde", ...B4(p) }); }
  }
  // --- zones touchables : une par element, la plus petite en premier dans l'ordre de lecture
  const contour = verso ? miroir(pl.contour) : pl.contour, un = {}; for (const z of zones) { const a = un[z.id]; if (!a) un[z.id] = z; else { const X = Math.min(a.x, z.x), Y = Math.min(a.y, z.y); a.w = Math.max(a.x + a.w, z.x + z.w) - X; a.h = Math.max(a.y + a.h, z.y + z.h) - Y; a.x = X; a.y = Y; } }
  if (couches.some((c) => c.zone === "decor")) un.decor = { id: "decor", ...B4(B || contour) }; un.fond = { id: "fond", ...B4(contour) };
  const champDe = (id) => id === "appel" && q.nfc_mode === "double" ? (verso ? "appelVerso" : "appelRecto") : id === "qr" && cfg.contact?.mode === "carte" ? "contact" : CHAMPS[id];
  // le moteur laisse un texte déborder sur une bande de la même couleur : la fin du mot ou du numéro ne se lit plus
  if (!verso) for (const k of TEXTE) { const l = couches.filter((c) => c.zone === k), noye = l.filter((c) => c.z0 > 0 && couches.some((d) => d.zone === "decor" && d.genre === "relief" && d.z0 === 0 && d.z1 <= c.z0 + .01 && d.coul === c.coul)), s = (x) => x.reduce((t, c) => t + aires(c.polys), 0); if (noye.length && s(noye) > .05 * s(l)) rem.push("~noye " + k); }
  const tranches = inverse ? [{ z0: 0, z1: e - .6, coul: "accent" }, { z0: e - .6, z1: e, coul: "fond" }] : [...(semelle ? [{ z0: 0, z1: semelle, coul: "accent" }] : []), { z0: semelle, z1: deux && lisse ? e - .6 : e, coul: "fond" }, ...(deux && lisse ? [{ z0: e - .6, z1: e, coul: "accent" }] : [])];
  return { objet: cfg.objet, w: pl.w, h: pl.h, ep: e, contour: contour[0], morceaux: contour, dessus, tranches, chanfrein: chanfrein(q, e), bord: q.bord, carbone: Boolean(q.face_plateau), couches, zones: Object.keys(LIBELLES).filter((k) => un[k]).map((k) => ({ ...un[k], champ: champDe(k), libelle: LIBELLES[k] })),
    appel: verso && q.nfc_mode === "double" ? q.appel_verso : q.appel, solide: pl.solide, puce: verso ? [-pl.puce[0], pl.puce[1]] : pl.puce, grattoir: verso ? null : pl.grattoir || null, alertes: alertes(cfg, q, rem, pl) };
}

/** Ce que la page doit dire au client, avec la facon d'y remedier : [{ champ, texte, bloquant }] (bloquant false : simple information). */
function alertes(cfg, q, rem, pl) {
  const o = [], dire = (champ, texte, bloquant = true) => { if (!o.some((x) => x.texte === texte)) o.push({ champ, texte, bloquant }); }, carte = cfg.objet === "carte" || cfg.objet === "souvenir", lignes = TEXTE.slice(0, cfg.objet === "souvenir" ? 3 : q.texte_lignes);
  lignes.forEach((k, i) => { const pol = i ? q.police2 : q.police, m = manquants(q[k] || "", pol); if (m.length) dire(k, `« ${m.join(" ")} » ne peut pas être imprimé dans cette écriture. Retirez ce signe ou changez d'écriture.`); const a = approches(q[k] || "", pol); if (a.length) dire(k, `« ${a.join(" ")} » sera bien imprimé avec son accent : vous le verrez sur la photo exacte.`, false); });
  for (const r of rem) {
    if (r === "!refus") dire("pastille", "Cette forme est trop petite pour la puce choisie. Prenez une puce plus petite ou une autre forme.");
    if (r === "!qr") dire("lien", "Le QR code ne tient pas sur cet objet avec ce lien. Essayez un lien plus court.");
    if (r.startsWith("~noye")) dire(r.slice(6), "Une partie de ce texte passe sur la bande de la même couleur : elle se lira mal. Prenez un autre style, ou un texte plus court.", false);
    if (r.startsWith("~coupe")) o.push({ champ: q.nfc_mode === "double" ? (r.endsWith("verso") ? "appelVerso" : "appelRecto") : "appel", bloquant: true, coupe: true, texte: "Cette phrase serait coupée au bord de l'objet. Essayez un mot plus court ou une autre forme." });
    if (r === "!haut" || r === "!socle") dire("nom", "Le haut de la plaque est trop chargé. Enlevez les étoiles ou prenez la grande plaque.");
    if (/^!(grand|touche)/.test(r)) { const poids = (k) => (q[k] || "").length * (k === "nom" ? 1.3 : 1), k = /nom|ligne\d/.exec(r)?.[0] || [...lignes].sort((a, b) => poids(b) - poids(a))[0] || "nom"; dire(k, k === "nom" && cfg.objet !== "souvenir" ? `Ce nom est trop long pour ${carte ? "la carte" : "cet objet"}. Essayez sans le prénom.` : "Ce texte est trop long pour tenir sur la ligne. Raccourcissez-le un peu."); }
  }
  if (pl.brailleLong) dire("brailleTexte", "Ce texte est trop long en braille. Écrivez seulement le prénom."); return o;
}

/* ------------------------------------------------------------------ apercu 2D */
const N = (v) => String(+v.toFixed(2));
/** Polygones -> chemin SVG, en centiemes de mm et pas a pas : deux fois plus court. */
export const trace = (ps) => { let s = ""; for (const p of ps) for (const r of p) { let a = 0, b = 0; r.forEach(([x, y], i) => { const u = Math.round(x * 100), v = Math.round(-y * 100); s += i ? `l${u - a} ${v - b}` : `M${u} ${v}`; a = u; b = v; }); s += "z"; } return s; };
const melange = (h, v, k) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(h.slice(i, i + 2), 16) * (1 - k) + v * k).toString(16).padStart(2, "0")).join("");
let numero = 0;
/** Image <svg> de la face, vraies couleurs. opts : { logo, face, ombre = true, titre, marge = 3 } */
export function svg(cfg, { logo = null, face = "recto", ombre = true, titre, marge = 3 } = {}) {
  const r = composer(cfg, { logo, face }), K = couleurs(cfg), id = "a" + (++numero).toString(36), defs = [], out = [], fonce = (k) => luminance(K[k].hex) < .08;
  const peinture = (k) => {        // soie : reflet en travers ; multicolore : degrade du fil
    const c = K[k], u = id + k, d = c.degrade; if (!d || c.finition === "paillete") return c.hex;
    if (!defs.some((x) => x.includes(`id="${u}"`))) { const s = c.finition === "soie" ? [c.hex, melange(c.hex, 255, .28), c.hex, melange(c.hex, 0, .14), c.hex] : d; defs.push(`<linearGradient id="${u}" gradientUnits="userSpaceOnUse" x1="${N(-r.w * 50)}" y1="${N(-r.h * 50)}" x2="${N(r.w * 50)}" y2="${N(r.h * 50)}">${s.map((x, i) => `<stop offset="${N(i / (s.length - 1))}" stop-color="${x}"/>`).join("")}</linearGradient>`); } return `url(#${u})`;
  };
  const S = r.solide?.type === "support" ? r.solide : null, ps = r.morceaux, tour = S ? deplacer([rectArrondi(S.w, S.d, S.coins)], 0, S.d / 2 - S.t / 2) : ps, b = boite(tour), P = trace(ps);
  if (ombre) out.push(`<path d="${trace(tour)}" transform="translate(0 130)" opacity=".2"/>`);
  if (S) {                         // porte-cartes vu de dessus : tablette devant, bloc et fente derriere
    const y = S.t / 2, bloc = trace(booleen(tour, [rect(-S.w, y, S.w, S.d)], "inter")), c = S.creux[0].poly[0], l = S.creux[0].l / 2, en = (i, j) => c[i][0] + (c[j][0] - c[i][0]) * (S.h - c[i][1]) / (c[j][1] - c[i][1]) - S.t / 2, ys = [en(0, 3), en(1, 2)], enc = boite([S.creux[1].poly]);
    out.push(`<path d="${P}" fill="${peinture(r.dessus)}"/><path d="${bloc}" fill="${peinture(S.coul)}"/><path d="${bloc}" fill="#fff" opacity=".07"/><path d="${trace([rect(-l, Math.min(...ys), l, Math.max(...ys))])}" opacity=".5"/><path d="${trace([rect(enc[0], y, enc[2], Math.min(...ys))])}" opacity=".22"/><path d="${trace([rect(-S.w / 2, y - .6, S.w / 2, y)])}" opacity=".25"/>`);
  } else {
    out.push(`<path d="${P}" fill="${peinture(r.dessus)}"/>`);
    if (r.carbone) { defs.push(`<pattern id="${id}t" width="160" height="160" patternUnits="userSpaceOnUse"><path d="M0 0h80v80H0zM80 80h80v80H80z" fill="#fff" opacity=".07"/><path d="M80 0h80v80H80zM0 80h80v80H0z" opacity=".1"/></pattern>`); out.push(`<path d="${P}" fill="url(#${id}t)"/>`); }
    defs.push(`<clipPath id="${id}c"><path d="${P}"/></clipPath>`); out.push(`<g clip-path="url(#${id}c)" fill="none"><path d="${P}" stroke="#fff" stroke-opacity="${fonce(r.dessus) ? .22 : .5}" stroke-width="${N(60 + r.chanfrein * 60)}"/><path d="${P}" transform="translate(-14 -22)" stroke="#000" stroke-opacity=".13" stroke-width="${N(50 + r.chanfrein * 60)}"/></g>`);
    if (r.grattoir) { const { y, sens: s, largeur: l } = r.grattoir; out.push(`<path d="${trace([rect(-r.w / 2 + 1, Math.min(y, y - s * l), r.w / 2 - 1, Math.max(y, y - s * l))])}" opacity=".13"/>`); }
  }
  const rang = { creux: 0, incruste: 1, lumiere: 2, relief: 3 };
  for (const c of [...r.couches].sort((x, y) => rang[x.genre] - rang[y.genre] || x.z0 - y.z0)) {
    const d = trace(c.polys), f = peinture(c.coul), sous = c.z0 > 0 && c.genre === "relief" ? r.couches.find((x) => x.genre === "relief" && x.z0 === 0 && x.z1 <= c.z0 + .01)?.coul || r.dessus : r.dessus, meme = K[c.coul].hex === K[sous].hex, n = fonce(c.coul); let k;
    if (c.genre === "relief") k = `<path d="${d}" transform="translate(${c.z1 - c.z0 > .5 ? "16 26" : "12 18"})" opacity="${meme ? .36 : .26}"/>${meme ? `<path d="${d}" transform="translate(-8 -11)" fill="#fff" opacity="${n ? .3 : .75}"/>` : ""}<path d="${d}" fill="${f}"/>`;
    else if (c.genre === "incruste") k = `<path d="${d}" fill="${f}"/>`;
    else if (c.genre === "lumiere") k = `<path d="${d}" fill="#ffe7a0" stroke="#e8a300" stroke-width="22" stroke-opacity=".45"/>`;
    else { const i = id + out.length; defs.push(`<clipPath id="${i}"><path d="${d}"/></clipPath>`); k = `${meme ? `<path d="${d}" transform="translate(8 11)" fill="#fff" opacity="${n ? .34 : .6}"/>` : ""}<path d="${d}" fill="${f}"/>${meme ? `<path d="${d}" opacity="${n ? .42 : .11}"/>` : ""}<path d="${d}" clip-path="url(#${i})" transform="translate(0 0)" fill="none" stroke="#000" stroke-opacity="${n ? .45 : .22}" stroke-width="22"/>`; }
    out.push(`<g data-zone="${c.zone}">${k}</g>`);
  }
  const nom = titre ?? `Aperçu ${face === "verso" ? "du dos" : "de la face avant"} : ${[cfg.nom, cfg.ligne2, cfg.ligne3].filter(Boolean).join(", ")}`, m = marge * 100;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${[b[0] * 100 - m, -b[3] * 100 - m, (b[2] - b[0]) * 100 + 2 * m, (b[3] - b[1]) * 100 + 2 * m].map(Math.round).join(" ")}" role="img" aria-label="${nom.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)}">${defs.length ? `<defs>${defs.join("")}</defs>` : ""}${out.join("")}</svg>`;
}
