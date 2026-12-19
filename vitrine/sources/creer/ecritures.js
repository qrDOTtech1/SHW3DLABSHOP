// Les ecritures de la carte. Celles de Windows (Segoe, Georgia, Impact…) ne se publient pas : une ecriture libre de meme allure
// les remplace, mais chaque lettre garde la chasse de l'original (gabarits-communs.json), donc la mise en page est la bonne.
import { parse } from "opentype.js";
import { aire, boite, imbriquer } from "./geometrie.js";

const F = {   // police du moteur -> [fichier libre, meme police que le moteur ?]
  bebas: [() => import("@fontsource/bebas-neue/files/bebas-neue-latin-400-normal.woff"), 1], lobster: [() => import("@fontsource/lobster/files/lobster-latin-400-normal.woff"), 1],
  pacifico: [() => import("@fontsource/pacifico/files/pacifico-latin-400-normal.woff"), 1], righteous: [() => import("@fontsource/righteous/files/righteous-latin-400-normal.woff"), 1],
  titan: [() => import("@fontsource/titan-one/files/titan-one-latin-400-normal.woff"), 1], luckiest: [() => import("@fontsource/luckiest-guy/files/luckiest-guy-latin-400-normal.woff"), 1],
  bangers: [() => import("@fontsource/bangers/files/bangers-latin-400-normal.woff"), 1], marker: [() => import("@fontsource/permanent-marker/files/permanent-marker-latin-400-normal.woff"), 1],
  chewy: [() => import("@fontsource/chewy/files/chewy-latin-400-normal.woff"), 1], bungee: [() => import("@fontsource/bungee/files/bungee-latin-400-normal.woff"), 1],
  segoe_gras: [() => import("@fontsource/selawik/files/selawik-latin-700-normal.woff")], verdana_gras: [() => import("@fontsource/dejavu-sans/files/dejavu-sans-latin-700-normal.woff")],
  georgia_gras: [() => import("@fontsource/gelasio/files/gelasio-latin-700-normal.woff")], georgia_italique: [() => import("@fontsource/gelasio/files/gelasio-latin-700-italic.woff")],
  calibri_gras: [() => import("@fontsource/carlito/files/carlito-latin-700-normal.woff")], cambria_gras: [() => import("@fontsource/caladea/files/caladea-latin-700-normal.woff")],
  candara_gras: [() => import("@fontsource/alegreya-sans/files/alegreya-sans-latin-800-normal.woff")], impact: [() => import("@fontsource/anton/files/anton-latin-400-normal.woff")],
  arial_black: [() => import("@fontsource/archivo-black/files/archivo-black-latin-400-normal.woff")], comic_gras: [() => import("@fontsource/comic-neue/files/comic-neue-latin-700-normal.woff")],
  script: [() => import("@fontsource/courgette/files/courgette-latin-400-normal.woff")], manuscrite: [() => import("@fontsource/kalam/files/kalam-latin-700-normal.woff")],
  gabriola: [() => import("@fontsource/cormorant-upright/files/cormorant-upright-latin-700-normal.woff")], palatino_gras: [() => import("@fontsource/lora/files/lora-latin-700-normal.woff")],
  constantia_gras: [() => import("@fontsource/source-serif-4/files/source-serif-4-latin-700-normal.woff")],
};
const PRETES = {}, ENCOURS = {}; let C = null;
export const regler = (communs) => { C = communs; C.rang ||= new Map([" ", ...C.lettres].map((c, i) => [c, i])); };
export const exacte = (p) => Boolean(F[p]?.[1]);

/** Charge les ecritures demandees ; une ecriture absente ou en panne n'arrete rien (une autre la remplace a l'ecran). */
export const chargerEcritures = (liste) => Promise.all([...new Set(liste)].filter((p) => F[p] && !PRETES[p]).map((p) => ENCOURS[p] ||= F[p][0]().then((m) => {
  const b = m.default, f = parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), h = f.charToGlyph("H").getBoundingBox(); PRETES[p] = { f, cap: h.y2 - h.y1, g: new Map() };
}).catch((e) => { console.warn("ecriture", p, e?.message); delete ENCOURS[p]; })));

/** Lettre a capitales de hauteur 1 : { polys, chasse }, calculee une fois. */
function lettre(P, c, police, rang) {
  let o = P.g.get(c); if (o) return o;
  const g = P.f.charToGlyph(c), k = 1 / P.cap, r = []; let a = null, x = 0, y = 0;
  const bez = (n, f) => { for (let i = 1; i <= n; i++) a.push(f(i / n)); };
  for (const q of g.getPath(0, 0, P.f.unitsPerEm).commands) {
    const X = (q.x ?? 0) * k, Y = -(q.y ?? 0) * k;
    if (q.type === "M") r.push(a = [[X, Y]]); else if (q.type === "L") a.push([X, Y]);
    else if (q.type === "Q") { const u = q.x1 * k, v = -q.y1 * k, n = Math.max(2, Math.ceil(Math.sqrt(Math.hypot(x - 2 * u + X, y - 2 * v + Y) / .012))); bez(n, (t) => [(1 - t) ** 2 * x + 2 * t * (1 - t) * u + t * t * X, (1 - t) ** 2 * y + 2 * t * (1 - t) * v + t * t * Y]); }
    else if (q.type === "C") { const u = q.x1 * k, v = -q.y1 * k, s = q.x2 * k, w = -q.y2 * k, n = Math.max(3, Math.ceil(Math.sqrt((Math.hypot(x - 2 * u + s, y - 2 * v + w) + Math.hypot(u - 2 * s + X, v - 2 * w + Y)) / .012))); bez(n, (t) => { const m = 1 - t; return [m * m * m * x + 3 * m * m * t * u + 3 * m * t * t * s + t * t * t * X, m * m * m * y + 3 * m * m * t * v + 3 * m * t * t * w + t * t * t * Y]; }); }
    if (q.type !== "Z") { x = X; y = Y; }
  }
  const n = r.map((s) => s.filter((p, i) => { const q = s[(i || s.length) - 1]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-5; })).filter((s) => s.length > 2), grand = n.reduce((m, s) => Math.abs(aire(s)) > Math.abs(m) ? aire(s) : m, 0);
  let polys = imbriquer(grand < 0 ? n.map((s) => s.slice().reverse()) : n); const bt = C.boites[police];
  if (bt && polys.length) {      // meme hauteur que la lettre d'origine : accents, jambages et chiffres tombent a la bonne place
    const [, b, , t] = boite(polys), B = bt[2 * rang - 2] / 100 / (C.h_reel[police] || 1), T = bt[2 * rang - 1] / 100 / (C.h_reel[police] || 1), r = (u, v) => Math.abs(v) < .06 ? 1 : Math.max(.6, Math.min(2, u / v)), droit = (y, a, z, A, Z) => A + (y - a) * (Z - A) / (z - a || 1);
    const haut = T > 1.02 && t > 1.02, Z = haut ? 1 : T, z = haut ? 1 : t, pied = b < -.06 && B < -.06 && T > .2 && !/\d/.test(c);      // haut : accent ou signe au-dessus des capitales ; pied : jambage des deux cotes, la ligne de base ne bouge pas (un chiffre elzevirien, lui, descend d'un bloc)
    if (T > B) { const f = (y) => haut && y > 1 ? 1 + (y - 1) * Math.min(2, (T - 1) / (t - 1)) : pied ? (y < 0 ? y * r(B, b) : y * r(Z, z)) : droit(y, b, z, B, Z); polys = polys.map((p) => p.map((s) => s.map(([x, y]) => [x, f(y)]))); }
  }
  P.g.set(c, o = { polys, b: polys.length && C.cotes?.[police] ? boite(polys) : null, chasse: (g.advanceWidth || 0) * k, absente: g.index === 0 }); return o;
}

/** Caracteres que l'imprimante ne saura pas dessiner dans cette ecriture. */
export const manquants = (texte, police) => [...new Set([...texte].filter((c) => c.trim() && !(C.chasses[police] || C.chasses.bebas)[C.rang.get(c)] && !(C.ext[police] || "").includes(c)))];
/** Lettres d'Europe centrale (ğ, š, ł…) : le moteur les imprime, l'apercu ne montre que la lettre sans son signe. */
const nue = (c) => ({ ł: "l", Ł: "L", đ: "d", Đ: "D", ı: "i" }[c] || c.normalize("NFD")[0]), connue = (c) => !c.trim() || C.rang.has(c);
export const approches = (texte, police) => [...new Set([...texte].filter((c) => !connue(c) && (C.ext[police] || "").includes(c)))];

/** Une ligne : base y = 0, capitales de h mm, debut x = 0. -> polygones (meme chasse et meme espacement que le moteur). */
export function ligne(texte, police, h) {
  const P = PRETES[police] || PRETES.verdana_gras || Object.values(PRETES)[0], ch = C.chasses[police] || C.chasses.bebas, esp = C.espace_lettres[0] + C.espace_lettres[1] * h, out = [], hr = h * (C.h_reel[police] || 1); if (!P) return out;
  let x = 0;
  for (let c of texte) { if (!connue(c)) c = nue(c);
    const i = c.trim() ? C.rang.get(c) : 0, large = ch[i ?? 0] / 1000 * h; if (!i) { x += large + (i === 0 ? esp : 0); continue; }
    const g = lettre(P, c, police, i); if (g.absente) { x += large + esp; continue; }
    if (g.b) {      // le moteur connait les bords gauche et droit de la lettre d'origine : meme largeur de ligne, donc memes retours a la ligne et memes ecarts
      const q = C.cotes[police], A = x + q[2 * i - 2] / 100 * h, Z = x + q[2 * i - 1] / 100 * h, l = g.b[2] - g.b[0] || 1, e = h * Math.max(.6, Math.min(1.5, (Z - A) / l / h)), a = (A + Z - l * e) / 2; for (const p of g.polys) out.push(p.map((r) => r.map(([u, v]) => [a + (u - g.b[0]) * e, v * hr]))); x += large + esp; continue;
    }
    const s = hr * Math.max(.8, Math.min(1.25, large / (g.chasse * hr || 1))), d = x + (large - g.chasse * s) / 2;
    for (const p of g.polys) out.push(p.map((r) => r.map(([u, v]) => [d + u * s, v * hr]))); x += large + esp;
  }
  return out;
}
export const largeur = (ps) => { if (!ps.length) return 0; const b = boite(ps); return b[2] - b[0]; };
