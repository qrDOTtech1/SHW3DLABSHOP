// Les douze effets de surface du moteur (atelier/produits/cartes_nfc_decors.py), recalcules ici a l'identique :
// une formule pese moins que des milliers de points et suit tous les formats. Chaque effet dit ou la matiere est haute.
const TRAIT = .7, JOUR = .7, { abs, floor, hypot, min, max, sin, cos, atan2, sqrt, PI } = Math;
const rond = (x) => { const r = Math.round(x); return abs(x % 1) === .5 && r % 2 ? r - 1 : r; };            // arrondi pair, comme numpy
const hash = (x, y) => { const h = sin(x * 127.1 + y * 311.7) * 43758.5453; return h - floor(h); };
const mod = (a, n) => ((a % n) + n) % n, borne = (x, a, b) => x < a ? a : x > b ? b : x;
const memoire = (f) => { const m = new Map(); return (i, j) => { const k = i * 65536 + j; let v = m.get(k); if (v === undefined) m.set(k, v = f(i, j)); return v; }; };

const TOURS = [0, .61, 1.27, 2.03, 2.71, .37].map((a) => [cos(a), sin(a)]), noeud = memoire(hash);
function bruit(x, y) { const i = floor(x), j = floor(y), u0 = x - i, v0 = y - j, u = u0 * u0 * (3 - 2 * u0), v = v0 * v0 * (3 - 2 * v0), a = noeud(i, j), b = noeud(i + 1, j), c = noeud(i, j + 1), d = noeud(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
function fbm(x, y, o, g) { let s = 0, a = .5, f = 1, t = 0; for (let k = 0; k < o; k++) { const [c, n] = TOURS[k]; s += a * bruit((x * c - y * n) * f + g + 3.7 * k, (x * n + y * c) * f - .7 * g + 1.9 * k); t += a; f *= 2.03; a *= .5; } return s / t; }

/** Grille : u(i), v(j) en mm autour du centre ; champs lisses calcules tous les mm puis interpoles ; pente par mm. */
class Grille {
  constructor(u0, v0, p, nx, ny) { Object.assign(this, { u0, v0, p, nx, ny }); }
  doux(fn, pas) {
    const { nx, ny, p } = this, k = max(1, floor(pas / p + 1e-6)), mx = Math.ceil((nx - 1) / k) + 1, my = Math.ceil((ny - 1) / k) + 1, g = new Float32Array(mx * my), o = new Float32Array(nx * ny);
    for (let j = 0; j < my; j++) for (let i = 0; i < mx; i++) g[j * mx + i] = fn(this.u0 + i * k * p, this.v0 + j * k * p);
    for (let j = 0, q = 0; j < ny; j++) { const b = floor(j / k), y = j / k - b, B = b * mx, D = min(b + 1, my - 1) * mx; for (let i = 0; i < nx; i++, q++) { const a = floor(i / k), x = i / k - a, A = min(a + 1, mx - 1); o[q] = (g[B + a] * (1 - x) + g[B + A] * x) * (1 - y) + (g[D + a] * (1 - x) + g[D + A] * x) * y; } }
    return o;
  }
  plein(fn) { const { nx, ny, p } = this, o = new Float32Array(nx * ny); for (let j = 0, q = 0; j < ny; j++) for (let i = 0; i < nx; i++, q++) o[q] = fn(this.u0 + i * p, this.v0 + j * p); return o; }
  gx(f, q, i) { const a = i > 0 ? 1 : 0, b = i < this.nx - 1 ? 1 : 0; return (f[q + b] - f[q - a]) / ((a + b) * this.p); }
  gy(f, q, j) { const a = j > 0 ? this.nx : 0, b = j < this.ny - 1 ? this.nx : 0; return (f[q + b] - f[q - a]) / ((a + b) / this.nx * this.p); }
  masque(fn) { const { nx, ny, p } = this, o = new Uint8Array(nx * ny); for (let j = 0, q = 0; j < ny; j++) { const v = this.v0 + j * p; for (let i = 0; i < nx; i++, q++) o[q] = fn(this.u0 + i * p, v, q, i, j) ? 1 : 0; } return o; }
}
const ligne = (f, pente, l) => abs(f - rond(f)) < .5 * l * pente;

/** Cellules de Voronoi : [f1, f2, graine 1, graine 2] ; une graine par case. */
function voronoi(g0) {
  const gr = memoire((i, j) => [i + .08 + .84 * hash(i * 1.13 + g0, j * .91 - 3.7), j + .08 + .84 * hash(j * 1.07 + 17.3, i * .97 - 4.1 + g0)]);
  return (x, y) => { const I = floor(x), J = floor(y); let a = 99, b = 99, A = null, B = null; for (let i = I - 1; i <= I + 1; i++) for (let j = J - 1; j <= J + 1; j++) { const g = gr(i, j), d = (x - g[0]) ** 2 + (y - g[1]) ** 2; if (d < a) { b = a; B = A; a = d; A = g; } else if (d < b) { b = d; B = g; } } return [sqrt(a), sqrt(b), A, B]; };
}
const bordV = ([f1, f2, A, B]) => (f2 * f2 - f1 * f1) / (2 * hypot(B[0] - A[0], B[1] - A[1]) + 1e-9);

const EFFETS = {
  guilloche(G, t) {
    const n = 2 * max(3, rond(2 * PI * 25 / (3.2 * t) / 2)), f = [1, -1].map((s) => G.plein((u, v) => { const r = hypot(u, v); return (r + s * min(.75 * t, 1.45 * r / n) * sin(n * atan2(v, u))) / t; }));
    return G.masque((u, v, q, i, j) => f.some((h) => ligne(h[q], hypot(G.gx(h, q, i), G.gy(h, q, j)) + 1e-9, TRAIT)));
  },
  topographie(G, t) {
    const s = 10 * t, K = s / (.437 * t), d = .05, R = (a, b) => { a /= s; b /= s; return fbm(a + .4 * fbm(a, b, 3, 5.2), b + .4 * fbm(a, b, 3, 1.3), 3, 11); };
    const h = G.doux((u, v) => K * R(u, v), .4), p = G.doux((u, v) => { const z = R(u, v); return K * hypot(R(u + d, v) - z, R(u, v + d) - z) / d + 1e-9; }, .4);
    return G.masque((u, v, q, i, j) => { const f = h[q], e = p[q]; if (ligne(f / 5, e / 5, 1.5 * TRAIT)) return true; if (!ligne(f, e, TRAIT)) return false;
      const a = G.gx(h, q, i), b = G.gy(h, q, j); return !(e - (f - rond(f)) / (a * a + b * b + 1e-12) * (a * G.gx(p, q, i) + b * G.gy(p, q, j)) > 1 / (TRAIT + JOUR + .1)); });
  },
  tole(G, t) {
    const c = .70710678, l = max(.5 * TRAIT + .2, .11 * t);
    return G.masque((u, v) => { const a = (u + v) * c / t, b = (v - u) * c / t, i = floor(a + .5), j = floor(b + .5), x = (a - i) * t, y = (b - j) * t, k = mod(i + j, 2) === 1, lo = k ? y : x, la = k ? x : y; return abs(la) < l * borne(1 - (lo / (.62 * t)) ** 2, 0, 1) ** .6; });
  },
  trame(G, t, b) {          // b : zone, dans le repere de la grille
    const c = .70710678, bas = min(.45, .62 / t), e = max(b[2] - b[0], 1e-9);
    return G.masque((u, v) => { const a = (u + v) * c / t, d = (v - u) * c / t, x = a - floor(a) - .5, y = d - floor(d) - .5, d1 = hypot(x, y), d2 = hypot(.5 - abs(x), .5 - abs(y)); return d1 / (d1 + d2 + 1e-12) < bas + (1 - 2 * bas) * borne((u - b[0]) / e, 0, 1); });
  },
  carbone(G, t) {
    const demi = .5 * (t - JOUR), L = t - .5 * JOUR, r = min(.45, demi), k = max(1, floor((2 * demi + JOUR) / (TRAIT + JOUR))), pas = (2 * demi + JOUR) / k;
    return G.masque((u, v) => { const i = floor(u / t), j = floor(v / t), m = mod(i + j, 4), ch = m < 2, d = ch ? m : m - 2, lo = ch ? v - (j - d + 1) * t : u - (i - d + 1) * t, la = ch ? u - (i + .5) * t : v - (j + .5) * t, dx = abs(lo) - (L - r), dy = abs(la) - (demi - r);
      if (!(hypot(max(dx, 0), max(dy, 0)) + min(max(dx, dy), 0) < r)) return false; if (k === 1) return true; const z = la + demi + .5 * JOUR; return abs(z - borne(rond(z / pas), 1, k - 1) * pas) >= .5 * JOUR; });
  },
  rayures(G, t) { const w = min(max(TRAIT, .12 * t), 1.4); return G.masque((u) => abs(u - t * rond(u / t)) < .5 * w); },
  art_deco(G, t) {
    const R = t, H = .6 * t, e = TRAIT + JOUR, fin = R - 2 * e, n = max(3, floor(PI * .5 * fin / e)), deb = e * n / PI, pas = PI / n;
    return G.masque((u, v) => { const rang = floor(v / H);
      for (let dr = -2; dr < 1; dr++) { const rr = rang + dr, cy = rr * H, dec = mod(rr, 2) * R, cx = floor((u - dec) / (2 * R) + .5) * 2 * R + dec, d = hypot(u - cx, v - cy); if (d >= R || v < cy) continue;
        if (fin - deb < 1.2) { const k = (R - .5 * TRAIT - d) / e; return abs(k - rond(k)) * e < .5 * TRAIT || d < .5 * e; }
        const phi = atan2(u - cx, v - cy) + .5 * PI; return d >= R - TRAIT || (d >= R - e - TRAIT && d < R - e) || (abs(phi - pas * (floor(phi / pas) + .5)) * d < .5 * TRAIT && d >= deb && d < fin) || d < deb - JOUR; }
      return false; });
  },
  toile(G, t) {
    const s = 8 * t, du = G.doux((a, b) => (fbm(a / s, b / s, 3, 3.3) - .5) * .6 * t, .5), dv = G.doux((a, b) => (fbm(a / s, b / s, 3, 8.9) - .5) * .6 * t, .5);
    const fils = (g) => { const hk = memoire((i) => hash(i * 1.7 + g, 5.1 + g)); return (x, y) => { const i = floor(x + .5), h = hk(i, 0), fl = .5 + .3 * sin(1.3 * y + 9 * h) + .2 * sin(3.7 * y + 23 * h); return abs(x - i - .1 * (h - .5)) * t < .5 * borne(max(TRAIT + .1, .36 * t) * (.85 + .3 * h) * (.88 + .24 * fl) * (1 + .16 * cos(PI * (y - i))), TRAIT, .9 * t - JOUR); }; };
    const a = fils(.3), b = fils(2.9); return G.masque((u, v, q) => { const x = (u + du[q]) / t, y = (v + dv[q]) / t; return a(x, y) || b(y, x + 1); });
  },
  circuit(G, t) {
    const diag = memoire((i, j) => hash(i * 2.3 + 11, j * .71 + 5) < .5), typ = memoire((i, j) => { const h = hash(i * .917 + 3.1, j * 1.37 - 7.9); let k = h < .16 ? 0 : h < .56 ? 1 : h < .76 ? 2 : h < .88 ? 3 : 4; if (k === 3 && !diag(i, j)) k = 1; if (k === 4 && diag(i - 1, j)) k = 2; return k; });
    const demi = .5 * max(TRAIT + .05, .24 * t) / t, ray = min(.42, max(.5 * TRAIT + .35, .3 * t) / t);
    return G.masque((u, v) => { const x = u / t, y = v / t, a = floor(x), b = floor(y), c = rond(x), d = rond(y), ex = x - a, ey = y - b;
      if ((typ(a, d) === 1 && abs(y - d) < demi) || (typ(c, b) === 2 && abs(x - c) < demi) || (typ(a, b) === 3 && abs(ex - ey) < demi * 1.4142) || (typ(a + 1, b) === 4 && abs(ex + ey - 1) < demi * 1.4142)) return true;
      const r = hypot(x - c, y - d); if (r >= ray) return false; const n = (typ(c, d) > 0) + (typ(c - 1, d) === 1) + (typ(c, d - 1) === 2) + (typ(c - 1, d - 1) === 3) + (typ(c + 1, d - 1) === 4); return n > 0 && (r < demi || n === 1); });
  },
  ondes(G, t) {
    const L = 14 * t;
    return G.masque((u, v) => { const r = hypot(u, v), k = rond(L / t * Math.log1p(r / L)), rk = L * Math.expm1(k * t / L), w = TRAIT + (max(TRAIT, min(.55 * t, 1.6)) - TRAIT) * Math.exp(-r / (5 * t)); if (abs(r - rk) >= .5 * w) return false;
      const pl = borne(1.25 - (rk - 4.5 * t) / (10 * t), 0, 1); if (pl >= 1) return true; const n = max(rond(2 * PI * rk / max(2.4, t)), 1), q = atan2(v, u) * n / (2 * PI), a = 2 * PI * rk / n; return abs(q - rond(q)) * a < .5 * min(max(pl * a, TRAIT + .1), a - JOUR); });
  },
  marbre(G, t) {
    const s = 5 * t, q1 = (a, b) => fbm(a / s, b / s, 4, 2.3), f1 = G.doux((a, b) => (.8 * a + .6 * b) / (5 * t) + 2.4 * q1(a, b), .4), f2 = G.doux((a, b) => (.34 * a + .94 * b) / (2.2 * t) + 2 * q1(a, b) + 1.6 * fbm(a / (.6 * s), b / (.6 * s), 4, 6.7), .4);
    const ep = G.doux((a, b) => fbm(a / (1.5 * s), b / (1.5 * s), 2, 4.4), .4), zo = G.doux((a, b) => fbm(a / s, b / s, 2, 7.7), .4);
    return G.masque((u, v, q, i, j) => { if (ligne(f1[q], hypot(G.gx(f1, q, i), G.gy(f1, q, j)) + 1e-9, TRAIT + 1.1 * borne(ep[q] * 2.5 - 1.1, 0, 1))) return true; const a = G.gx(f2, q, i), b = G.gy(f2, q, j), f = f2[q]; if (!ligne(f, hypot(a, b) + 1e-9, TRAIT)) return false;
      return zo[q] - (f - rond(f)) / (a * a + b * b + 1e-12) * (a * G.gx(zo, q, i) + b * G.gy(zo, q, j)) > .56; });
  },
  terrazzo(G, t) {
    const p = max(.4 * t, 2), V3 = voronoi(3), V9 = voronoi(9);
    const eclats = (V, e, part, m0, dm) => { const m = new Map(); return (g) => { let o = m.get(g); if (!o) { const mi = (.5 * JOUR + .05) / e, ma = .5 * V(g[0], g[1])[1] - .5 / e; m.set(g, o = { ok: hash(g[0] * 3.1, g[1] * 1.7) < part && ma > mi, m: min(max(m0 + dm * hash(g[1] * 2.9, g[0] * .7) + mi, mi), ma) }); } return o; }; };
    const E3 = eclats(V3, t, .8, .05, .22), E9 = eclats(V9, p, .7, 0, .1), besoin = (.8 * p + JOUR) / t, libre = new Map();
    const pose = (g) => { let o = libre.get(g); if (o === undefined) { const c = V3((g[0] - 11.3) * p / t + .31, (g[1] + 5.1) * p / t - .47), b = bordV(c), A = E3(c[2]), B = E3(c[3]); libre.set(g, o = E9(g).ok && (!A.ok || A.m - b > besoin) && (!B.ok || b + B.m > besoin)); } return o; };
    return G.masque((u, v) => { const c = V3(u / t + .31, v / t - .47), e = E3(c[2]); if (e.ok && bordV(c) > e.m) return true; const d = V9(u / p + 11.3, v / p - 5.1); return pose(d[2]) && bordV(d) > E9(d[2]).m; });
  },
};
/** Matiere haute (1) du motif sur la grille (x0 + i p, y0 + j p). centre : la puce ; zone : rectangle du degrade. */
export function motif(nom, taille, x0, y0, p, nx, ny, centre, zone) {
  if (!EFFETS[nom]) return new Uint8Array(nx * ny); const t = borne(taille, 1, 60);
  const [cx, cy] = nom === "trame" ? [(zone[0] + zone[2]) / 2, (zone[1] + zone[3]) / 2] : centre;
  return EFFETS[nom](new Grille(x0 - cx, y0 - cy, p, nx, ny), t, zone && [zone[0] - cx, zone[1] - cy, zone[2] - cx, zone[3] - cy]);
}
