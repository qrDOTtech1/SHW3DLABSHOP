// Logo du client -> polygones, avec les methodes du moteur (atelier/noyau/image2d.py). L'image ne quitte pas l'appareil ici.
//   const { polys, avertissement } = await vectoriser(fichier, { methode: "auto", inverse: false })
//   polys : plus grand cote = 1 (moins si un trait trop fin a disparu du bord), centre sur (0, 0), Y vers le haut ; vide si rien d'imprimable (l'avertissement dit quoi faire).
import { agrandir, aire, aires, boite, booleen, centrer, decaler, suivre } from "./geometrie.js";

const COTE = 900, GRAND = 3000, TAILLE = 16;          // pixels au plus, comme le moteur ; au-dela de GRAND, le navigateur reduit d'abord ; mm : taille courante d'un logo sur une carte (12 x sa proportion s'il est large), pour juger la finesse des traits
export async function vectoriser(source, { methode = "auto", inverse = false } = {}) {
  let im; try { im = await pixels(source); } catch { return { polys: [], avertissement: "Cette image ne s'ouvre pas. Essayez un autre fichier : PNG, JPG, WebP ou SVG." }; }
  return depuisPixels(im.data, im.width, im.height, { methode, inverse });
}

const estSvg = (f) => /svg/.test(f.type) || /\.svg$/i.test(f.name || "");
/** Image -> toile, plus grand cote = cote au plus (un SVG, lui, est trace exactement a cette taille). */
async function toile(f, cote) {
  let image, w, h, adresse = "";
  try {
    if (estSvg(f)) {       // un SVG sans dimensions ne se dessine pas partout : on les ecrit
      const x = new DOMParser().parseFromString(await f.text(), "image/svg+xml"), s = x.documentElement; if (s.nodeName.toLowerCase() !== "svg") throw Error("svg");
      const v = (s.getAttribute("viewBox") || "").trim().split(/[\s,]+/).map(Number), n = (k) => { const a = s.getAttribute(k) || ""; return /%/.test(a) ? 0 : parseFloat(a) || 0; }; w = v[2] || n("width") || 300; h = v[3] || n("height") || 300;
      if (v.length < 4) s.setAttribute("viewBox", `0 0 ${w} ${h}`); const k = cote / Math.max(w, h); w = Math.max(1, Math.round(w * k)); h = Math.max(1, Math.round(h * k)); s.setAttribute("width", w); s.setAttribute("height", h);
      adresse = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(x)], { type: "image/svg+xml" })); image = new Image(); image.src = adresse; await image.decode();
    } else { image = await createImageBitmap(f); const k = Math.min(1, cote / Math.max(image.width, image.height)); w = Math.max(1, Math.round(image.width * k)); h = Math.max(1, Math.round(image.height * k)); }
    const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d", { willReadFrequently: true }); g.imageSmoothingQuality = "high"; g.drawImage(image, 0, 0, w, h); return c;
  } finally { image?.close?.(); if (adresse) URL.revokeObjectURL(adresse); }
}
const pixels = async (f) => { const c = await toile(f, estSvg(f) ? 1400 : GRAND); return reduire(c.getContext("2d").getImageData(0, 0, c.width, c.height)); };      // un SVG part en PNG de 1400 : meme chemin ici
/** Moyenne par surface (cv2.INTER_AREA) jusqu'a 900 pixels : le contour tombe sur les memes pixels que dans le moteur. */
export function reduire({ data: d, width: w, height: h }) {
  const k = COTE / Math.max(w, h); if (k >= 1) return { data: d, width: w, height: h }; const W = Math.max(1, Math.floor(w * k)), H = Math.max(1, Math.floor(h * k));
  const parts = (n, N) => Array.from({ length: N }, (_, i) => { const a = i * n / N, b = (i + 1) * n / N, o = []; for (let x = Math.floor(a); x < Math.min(n, Math.ceil(b - 1e-9)); x++) o.push([x, (Math.min(b, x + 1) - Math.max(a, x)) * N / n]); return o; });
  const X = parts(w, W), Y = parts(h, H), t = new Float32Array(W * h * 4), o = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < W; x++) for (const [u, p] of X[x]) for (let c = 0; c < 4; c++) t[(y * W + x) * 4 + c] += d[(y * w + u) * 4 + c] * p;
  for (let y = 0; y < H; y++) for (const [v, p] of Y[y]) for (let i = 0; i < W * 4; i++) t[y * W * 4 + i] = (v === Y[y][0][0] ? 0 : t[y * W * 4 + i]) + t[v * W * 4 + i] * p;
  for (let i = 0; i < o.length; i++) o[i] = t[i]; return { data: o, width: W, height: H };
}
/** Le moteur d'impression n'ouvre pas les SVG : le logo part en PNG transparent, trace en grand. */
export async function enPng(f, cote = 1400) { if (!estSvg(f)) return f; const c = await toile(f, cote), b = await new Promise((ok) => c.toBlob(ok, "image/png")); if (!b) throw Error("svg"); return new File([b], (f.name || "logo").replace(/\.svg$/i, "") + ".png", { type: "image/png" }); }
/** Methode a enregistrer avec ce logo : toujours « auto ». Le moteur creuse lui-meme le dessin interieur d'un macaron (teinteInterieure). */
export const choisirMethode = async () => "auto";

/* ------------------------------------------------------------------ pixels -> masque */
const mediane = (l) => l.sort((a, b) => a - b)[l.length >> 1] ?? 0;
const bords = (w, h) => { const o = []; for (let x = 0; x < w; x++) o.push(x, (h - 1) * w + x); for (let y = 0; y < h; y++) o.push(y * w, y * w + w - 1); return o; };
/** Couleur Lab a l'echelle 0-255 d'OpenCV : les seuils du moteur s'y appliquent tels quels. */
const lin = Float32Array.from({ length: 256 }, (_, i) => { const x = i / 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; });
function lab(r, g, b) { const R = lin[r], G = lin[g], B = lin[b], f = (t) => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116, x = f((.412453 * R + .35758 * G + .180423 * B) / .950456), y = f(.212671 * R + .71516 * G + .072169 * B), z = f((.019334 * R + .119193 * G + .950227 * B) / 1.088754); return [(116 * y - 16) * 2.55, 500 * (x - y) + 128, 200 * (y - z) + 128]; }
function flou(g, w, h, r) {          // moyenne glissante, deux passages : proche d'une gaussienne
  let a = Float32Array.from(g), b = new Float32Array(a.length); for (let t = 0; t < 2; t++) {
    for (let y = 0; y < h; y++) { let s = 0; const L = y * w; for (let x = -r; x <= r; x++) s += a[L + Math.min(w - 1, Math.max(0, x))]; for (let x = 0; x < w; x++) { b[L + x] = s / (2 * r + 1); s += a[L + Math.min(w - 1, x + r + 1)] - a[L + Math.max(0, x - r)]; } }
    for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += b[Math.min(h - 1, Math.max(0, y)) * w + x]; for (let y = 0; y < h; y++) { a[y * w + x] = s / (2 * r + 1); s += b[Math.min(h - 1, y + r + 1) * w + x] - b[Math.max(0, y - r) * w + x]; } }
  } return a;
}
/** Flou 3 x 3 du moteur avant le seuil (poids 1 2 1, bord en miroir). */
function flou3(g, w, h) {
  const a = new Float32Array(g.length), b = new Float32Array(g.length), X = (x) => x < 0 ? 1 : x >= w ? w - 2 : x, Y = (y) => y < 0 ? 1 : y >= h ? h - 2 : y;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) a[i] = (Math.round(g[y * w + X(x - 1)]) + 2 * Math.round(g[i]) + Math.round(g[y * w + X(x + 1)])) / 4;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) b[i] = Math.round((a[Y(y - 1) * w + x] + 2 * a[i] + a[Y(y + 1) * w + x]) / 4); return b;
}
function otsu(g) { const n = new Float64Array(256); for (const v of g) n[Math.round(v)]++; let T = g.length, S = 0, a = 0, s = 0, m = -1, k = 127; for (let i = 0; i < 256; i++) S += i * n[i]; for (let i = 0; i < 256; i++) { a += n[i]; s += i * n[i]; if (!a || a === T) continue; const d = s / a - (S - s) / (T - a), v = a * (T - a) * d * d; if (v > m) { m = v; k = i; } } return k; }

/** Logo detoure a deux teintes (dessin blanc dans un macaron noir) : masque de la teinte interieure, laissee en creux. Copie exacte de
 *  teinte_interieure (image2d.py). null : logo d'un seul tenant (tout blanc, plusieurs couleurs cote a cote, lisere fin autour des lettres). */
export function teinteInterieure(d, w, h) {
  if (Math.min(w, h) < 8) return null; const n = w * h, A = (i) => d[i * 4 + 3], plein = (i) => A(i) > 192, vide = (i) => A(i) < 64, L = (i) => .299 * d[i * 4] + .587 * d[i * 4 + 1] + .114 * d[i * 4 + 2], bord = new Uint8Array(n), l = [];
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (plein(i) && ((y > 2 && vide(i - 3 * w)) || (y < h - 3 && vide(i + 3 * w)) || (x > 2 && vide(i - 3)) || (x < w - 3 && vide(i + 3)))) { bord[i] = 1; l.push(L(i)); }
  if (!l.length) return null; l.sort((a, b) => a - b); const k = l.length >> 1, E = l.length % 2 ? l[k] : (l[k - 1] + l[k]) / 2, autre = new Uint8Array(n); let pleins = 0, dedans = 0, auBord = 0;
  for (let i = 0; i < n; i++) { const p = plein(i); if (p) pleins++; if (Math.abs(L(i) - E) > 90) { autre[i] = 1; if (p) dedans++; if (bord[i]) auBord++; } }
  const part = dedans / pleins; return part >= .03 && part <= .65 && auBord < .12 * l.length ? autre : null;
}

function masque(d, w, h, methode, B) {
  const n = w * h, m = new Uint8Array(n), vide = (i) => d[i * 4 + 3] < 128; let clairs = 0, pleins = 0; for (let i = 0; i < n; i++) { const a = d[i * 4 + 3]; if (a < 64) clairs++; else if (a > 192) pleins++; }
  const voir = clairs > .001 * n, auto = methode === "auto";
  if (auto) {          // comme le moteur : detourage si vraie transparence, couleurs si le logo est colore, sinon seuil
    if (clairs > .05 * n && pleins > .02 * n) methode = "transparence"; else { const f = [0, 1, 2].map((c) => mediane(B.map((i) => d[i * 4 + c]))), s = []; for (let i = 0; i < n; i += 3) { const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2]; if (Math.hypot(r - f[0], g - f[1], b - f[2]) > 40) { const M = Math.max(r, g, b); s.push(M ? 255 * (M - Math.min(r, g, b)) / M : 0); } } methode = s.length && mediane(s) > 70 ? "couleurs" : "seuil"; }
  }
  if (methode === "transparence" && voir) { const creux = auto ? teinteInterieure(d, w, h) : null; for (let i = 0; i < n; i++) m[i] = d[i * 4 + 3] > 128 && !creux?.[i] ? 1 : 0; return m; }      // « Detourage » choisi a la main : silhouette pleine
  if (methode === "seuil" || methode === "traits") {
    const g = new Float32Array(n); for (let i = 0; i < n; i++) { const a = d[i * 4 + 3] / 255; g[i] = (.299 * d[i * 4] + .587 * d[i * 4 + 1] + .114 * d[i * 4 + 2]) * a + 255 * (1 - a); }
    if (methode === "seuil") { const f = flou3(g, w, h), t = otsu(f); for (let i = 0; i < n; i++) m[i] = f[i] < t ? 1 : 0; } else { const u = flou(g, w, h, 1), v = flou(g, w, h, Math.max(5, Math.round(Math.min(w, h) / 80))); for (let i = 0; i < n; i++) m[i] = u[i] < v[i] - 9 ? 1 : 0; }
    if (!(auto && methode === "seuil") && B.reduce((s, i) => s + m[i], 0) > B.length / 2) for (let i = 0; i < n; i++) m[i] ^= 1; return m;        // le bord de l'image est le fond ; sauf en « auto », ou le moteur garde le sombre : un logo blanc sur fond noir sort en plaque percee tant qu'on ne touche pas « Inverser »
  }
  const L = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const c = vide(i) ? [255, 128, 128] : lab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); L.set(c, i * 3); }
  const f = [0, 1, 2].map((c) => mediane(B.map((i) => L[i * 3 + c]))), e = (i, c) => (L[i * 3] - c[0]) ** 2 + (L[i * 3 + 1] - c[1]) ** 2 + (L[i * 3 + 2] - c[2]) ** 2;
  if (methode !== "couleurs") { for (let i = 0; i < n; i++) m[i] = e(i, f) > 324 ? 1 : 0; return m; }
  const pas = Math.max(1, Math.floor(n / 20000)), C = [f]; while (C.length < 4) { let k = 0, M = -1; for (let i = 0; i < n; i += pas) { const v = Math.min(...C.map((c) => e(i, c))); if (v > M) { M = v; k = i; } } C.push([L[k * 3], L[k * 3 + 1], L[k * 3 + 2]]); }      // quatre groupes de couleurs, le bord = le fond
  const proche = (i) => { let k = 0, v = 1e9; for (let j = 0; j < 4; j++) { const x = e(i, C[j]); if (x < v) { v = x; k = j; } } return k; };
  for (let t = 0; t < 10; t++) { const s = C.map(() => [0, 0, 0, 0]); for (let i = 0; i < n; i += pas) { const q = s[proche(i)]; q[0] += L[i * 3]; q[1] += L[i * 3 + 1]; q[2] += L[i * 3 + 2]; q[3]++; } s.forEach((q, j) => { if (q[3]) C[j] = [q[0] / q[3], q[1] / q[3], q[2] / q[3]]; }); }
  const motif = C.map((c) => Math.hypot(c[0] - f[0], c[1] - f[1], c[2] - f[2]) > 15); for (let i = 0; i < n; i++) m[i] = motif[proche(i)] ? 1 : 0; return m;
}

/** Image RGBA -> polygones (sans navigateur : testable dans Node). */
export function depuisPixels(d, w, h, { methode = "auto", inverse = false } = {}) {
  const RIEN = { polys: [], avertissement: "On ne distingue pas de dessin dans cette image. Essayez « Inverser », ou envoyez-nous votre logo : on s'occupe du reste." }; if (w < 8 || h < 8) return RIEN;
  const B = bords(w, h), m = masque(d, w, h, methode, B); if (inverse) for (let i = 0; i < m.length; i++) m[i] ^= 1;
  let x0 = w, y0 = h, x1 = -1, y1 = -1, plein = 0; for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (m[i]) { plein++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } if (plein < 30) return RIEN;
  const W = x1 - x0 + 1, H = y1 - y0 + 1, k = (W > 1.25 * H ? Math.min(60, Math.max(TAILLE, 12 * W / H)) : TAILLE) / Math.max(W, H), nx = W + 4, ny = H + 4, t = new Uint8Array(nx * ny); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) t[(ny - 3 - y) * nx + x + 2] = m[(y + y0) * w + x + x0];       // image : Y vers le bas ; carte : Y vers le haut
  const brut = suivre(t, 0, 0, k, nx, ny, .02, Math.min(.03, k * .7)), A = aires(brut); if (!A) return RIEN;
  // perdus : seulement ce qui manque loin de la matiere restante ; des angles a peine arrondis n'inquietent personne. Traits plus fins que la buse retires, petites fentes bouchees : ce qui reste s'imprime vraiment
  let p = decaler(decaler(brut, -.21, .07), .21, .07); const perdus = p.length && booleen(brut, decaler(p, .12, .07), "moins").some((q) => aires([q]) > .12); p = decaler(decaler(p, .12, .07), -.12, .07).filter((q) => Math.abs(aire(q[0])) > .18).map((q) => q.filter((r, i) => !i || Math.abs(aire(r)) > .05)); if (!p.length) return { polys: [], avertissement: "Les traits de ce logo sont trop fins pour être imprimés. Essayez « Silhouette », ou envoyez-nous votre logo : on s'occupe du reste." };
  const reste = aires(p) / A, b = boite(p), dense = aires(p) / ((b[2] - b[0]) * (b[3] - b[1])); let a = "";
  if (p.length > 60 || p.reduce((s, q) => s + q.length - 1, 0) > 80) a = "Cette image ressemble à une photo : le résultat sera brouillé. Un logo simple, d'une seule couleur, rendra bien mieux.";
  else if (reste < .85 || perdus) a = "Certains détails de votre logo, petites lettres ou traits très fins, disparaissent à cette taille. Regardez l'aperçu : une version plus simple, sans texte, rend souvent mieux.";
  else if (dense > .97 && p.length === 1 && p[0].length === 1) a = "On ne voit qu'un rectangle plein. Essayez « Inverser » ou une image au fond transparent.";
  const polys = agrandir(centrer(p), 1 / (k * Math.max(W, H))), cote = (i) => Math.max(.01, ((b[i + 2] - b[i]) / k - 1) / Math.max(W, H)); polys.cotes = [cote(0), cote(1)];      // echelle de l'image entiere : un cercle trop fin, efface, compte quand meme dans la taille. cotes du moteur : il suit le centre des pixels, un pixel de moins ; compose.js en deduit la meme taille de logo
  return { polys, avertissement: a };
}
