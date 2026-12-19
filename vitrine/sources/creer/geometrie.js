// Geometrie 2D du configurateur (mm, Y vers le haut). Poly = [exterieur, ...trous], anneau = [[x, y], …] ferme implicitement.
// Trois outils suffisent : operations booleennes exactes, champ de distances signees (marges, ecarts, epaississements) et trame (motifs).

export const boite = (ps) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const p of ps) for (const [x, y] of p[0]) { if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; } return [a, b, c, d]; };
export const transformer = (ps, f) => ps.map((p) => p.map((r) => r.map(f)));
export const deplacer = (ps, dx, dy) => transformer(ps, ([x, y]) => [x + dx, y + dy]);
export const agrandir = (ps, k, cx = 0, cy = 0) => transformer(ps, ([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k]);
export const miroir = (ps) => ps.map((p) => p.map((r) => r.map(([x, y]) => [-x, y]).reverse()));
export const centrer = (ps) => { const b = boite(ps); return deplacer(ps, -(b[0] + b[2]) / 2, -(b[1] + b[3]) / 2); };
export const aire = (r) => { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return s / 2; };
export const aires = (ps) => ps.reduce((s, p) => s + p.reduce((t, r, i) => t + (i ? -1 : 1) * Math.abs(aire(r)), 0), 0);
export function centroide(ps) {
  let A = 0, X = 0, Y = 0;
  for (const p of ps) p.forEach((r, k) => { const sg = (k ? -1 : 1) * Math.sign(aire(r)); for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const c = sg * (r[j][0] * r[i][1] - r[i][0] * r[j][1]); A += c; X += (r[j][0] + r[i][0]) * c; Y += (r[j][1] + r[i][1]) * c; } });
  return A ? [X / (3 * A), Y / (3 * A)] : [0, 0];
}

/* ------------------------------------------------------------------ formes de base */
export const rect = (x0, y0, x1, y1) => [[[x0, y0], [x1, y0], [x1, y1], [x0, y1]]];
export function arc(cx, cy, r, a0, a1, n) { const o = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; o.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return o; }
export const nCercle = (r) => Math.max(12, Math.min(96, Math.round(16 * Math.sqrt(r)) & ~1));
export const disque = (x, y, r, n = nCercle(r)) => [arc(x, y, r, 0, 2 * Math.PI, n).slice(0, -1)];
export function rectArrondi(w, h, r, n = 10) {
  r = Math.max(0, Math.min(r, w / 2 - .01, h / 2 - .01)); if (r <= .01) return rect(-w / 2, -h / 2, w / 2, h / 2);
  const q = Math.PI / 2; return [[[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].flatMap(([sx, sy, k]) => arc(sx * (w / 2 - r), sy * (h / 2 - r), r, k * q, (k + 1) * q, n))];
}
/** Trait d'epaisseur e, bouts ronds (pts : ligne sans point double). */
export function trait(pts, e) {
  const g = [], d = [], n = pts.length, r = e / 2, dir = (i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  for (let i = 0; i < n; i++) { const [x, y] = pts[i], [u, v] = dir(i); g.push([x - v * r, y + u * r]); d.push([x + v * r, y - u * r]); }
  const bout = ([x, y], [u, v], s) => { const a = Math.atan2(v * s, u * s); return arc(x, y, r, a - Math.PI / 2, a + Math.PI / 2, 8).slice(1, -1); };
  return [[...d, ...bout(pts[n - 1], dir(n - 1), 1), ...g.reverse(), ...bout(pts[0], dir(0), -1)]];
}

/** Douglas-Peucker sur un anneau ferme. */
export function simplifier(r, tol) {
  const n = r.length; if (n < 5) return r;
  let loin = 0, m = -1; for (let i = 1; i < n; i++) { const d = (r[i][0] - r[0][0]) ** 2 + (r[i][1] - r[0][1]) ** 2; if (d > m) { m = d; loin = i; } }
  const garde = new Uint8Array(n + 1), pile = [[0, loin], [loin, n]]; garde[0] = garde[loin] = 1; const t2 = tol * tol;
  while (pile.length) {
    const [a, b] = pile.pop(), [ax, ay] = r[a], [bx, by] = r[b % n], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1e-12; let k = -1, pire = t2;
    for (let i = a + 1; i < b; i++) { const x = r[i][0] - ax, y = r[i][1] - ay, u = Math.max(0, Math.min(1, (x * dx + y * dy) / l2)), d = (x - u * dx) ** 2 + (y - u * dy) ** 2; if (d > pire) { pire = d; k = i; } }
    if (k > 0) { garde[k] = 1; pile.push([a, k], [k, b]); }
  }
  const o = []; for (let i = 0; i < n; i++) if (garde[i]) o.push(r[i]); return o.length > 2 ? o : r;
}

/* ------------------------------------------------------------------ anneaux en vrac -> polygones avec trous */
export const dedans = (r, x, y) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [a, b] = r[i], [p, q] = r[j]; if ((b > y) !== (q > y) && x < (p - a) * (y - b) / (q - b) + a) c = !c; } return c; };
/** Anneaux direct = matiere, indirect = trou (sens trigonometrique). */
export function imbriquer(anneaux) {
  const ext = [], trous = []; for (const r of anneaux) { if (r.length < 3) continue; const a = aire(r); if (a > 1e-6) ext.push({ p: [r], a, b: boite([[r]]) }); else if (a < -1e-6) trous.push(r); }
  ext.sort((a, b) => a.a - b.a);
  for (const t of trous) { const [x, y] = t[0], e = ext.find((e) => x >= e.b[0] && x <= e.b[2] && y >= e.b[1] && y <= e.b[3] && -aire(t) < e.a && dedans(e.p[0], (t[0][0] + t[1][0]) / 2, (t[0][1] + t[1][1]) / 2)); if (e) e.p.push(t); }
  return ext.map((e) => e.p);
}

/* ------------------------------------------------------------------ operations booleennes */
/** op : "union", "moins", "inter". Chaque operande peut se recouvrir lui-meme (lettres liees) : c'est sa matiere qui compte.
 *  Les aretes sont coupees a leurs croisements ; on garde celles qui separent la matiere du vide, puis on les recoud. */
export function booleen(A, B, op) {
  if (!A.length) return op === "union" ? B : []; if (!B.length) return op === "inter" ? [] : A;
  const a = boite(A), b = boite(B); if (op !== "union" && (a[0] > b[2] || b[0] > a[2] || a[1] > b[3] || b[1] > a[3])) return op === "inter" ? [] : A;
  const E = []; let ya = 1e9, yb = -1e9;
  const mettre = (ps, q) => { for (const p of ps) p.forEach((r, k) => { const droit = (aire(r) > 0) === (k === 0), n = r.length;
    // décalage infime de B : plus d'arêtes confondues ni de sommets posés sur une arête
    const P = (i) => { const [x, y] = r[(i + n) % n]; return q ? [x + 1.37e-5, y + 2.11e-5] : [x, y]; };
    for (let i = 0; i < n; i++) { const u = droit ? P(i) : P(i + 1), v = droit ? P(i + 1) : P(i); if (u[0] === v[0] && u[1] === v[1]) continue; E.push({ x0: u[0], y0: u[1], x1: v[0], y1: v[1], q, t: null }); ya = Math.min(ya, u[1]); yb = Math.max(yb, u[1]); } }); };
  mettre(A, 0); mettre(B, 1);
  const N = Math.max(1, Math.min(400, Math.round(E.length / 6))), H = (yb - ya) / N || 1, rang = (y) => Math.max(0, Math.min(N - 1, Math.floor((y - ya) / H))), L = Array.from({ length: N }, () => []);
  E.forEach((e, i) => { const l = rang(Math.min(e.y0, e.y1)), h = rang(Math.max(e.y0, e.y1)); for (let k = l; k <= h; k++) L[k].push(i); });
  for (let k = 0; k < N; k++) { const l = L[k].slice().sort((i, j) => Math.min(E[i].x0, E[i].x1) - Math.min(E[j].x0, E[j].x1));
    for (let m = 0; m < l.length; m++) { const e = E[l[m]], d = Math.max(e.x0, e.x1);
      for (let n = m + 1; n < l.length; n++) { const f = E[l[n]]; if (Math.min(f.x0, f.x1) > d) break;
        const lo = Math.max(Math.min(e.y0, e.y1), Math.min(f.y0, f.y1)); if (lo > Math.min(Math.max(e.y0, e.y1), Math.max(f.y0, f.y1)) || rang(lo) !== k) continue;   // chaque paire une seule fois
        const ux = e.x1 - e.x0, uy = e.y1 - e.y0, vx = f.x1 - f.x0, vy = f.y1 - f.y0, D = ux * vy - uy * vx; if (Math.abs(D) < 1e-14) continue;
        const wx = f.x0 - e.x0, wy = f.y0 - e.y0, s = (wx * vy - wy * vx) / D, t = (wx * uy - wy * ux) / D; if (s < 0 || s > 1 || t < 0 || t > 1) continue;
        const p = [e.x0 + s * ux, e.y0 + s * uy]; if (s > 1e-9 && s < 1 - 1e-9) (e.t ||= []).push([s, p]); if (t > 1e-9 && t < 1 - 1e-9) (f.t ||= []).push([t, p]); } } }
  const tours = (x, y) => { const w = [0, 0]; for (const i of L[rang(y)]) { const e = E[i]; if ((e.y0 <= y) !== (e.y1 <= y)) { const xi = e.x0 + (y - e.y0) / (e.y1 - e.y0) * (e.x1 - e.x0); if (xi > x) w[e.q] += e.y1 > e.y0 ? 1 : -1; } } return w; };
  const plein = ([u, v]) => op === "union" ? u > 0 || v > 0 : op === "moins" ? u > 0 && !(v > 0) : u > 0 && v > 0;
  const cle = (p) => Math.round(p[0] * 1e6) + "," + Math.round(p[1] * 1e6), depart = new Map(), vus = new Set();
  for (const e of E) { const pts = [[e.x0, e.y0], ...(e.t ? e.t.sort((x, y) => x[0] - y[0]).map((x) => x[1]) : []), [e.x1, e.y1]];
    for (let i = 0; i + 1 < pts.length; i++) { const p = pts[i], q = pts[i + 1], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy); if (l < 1e-7) continue;
      const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, nx = -dy / l * 2e-6, ny = dx / l * 2e-6, g = plein(tours(mx + nx, my + ny)), d = plein(tours(mx - nx, my - ny)); if (g === d) continue;
      const [u, v] = g ? [p, q] : [q, p], s = cle(u) + ">" + cle(v); if (vus.has(s)) continue; vus.add(s); const c = cle(u); depart.has(c) ? depart.get(c).push([u, v]) : depart.set(c, [[u, v]]); } }
  const out = [];
  for (const l of depart.values()) while (l.length) {
    let [p, q] = l.pop(); const r = [p], fin = cle(p); let k = 0;
    while (cle(q) !== fin && k++ < 1e5) { r.push(q); const s = depart.get(cle(q)); if (!s || !s.length) break;
      let j = 0; if (s.length > 1) { const a = Math.atan2(p[1] - q[1], p[0] - q[0]); let m = 9; s.forEach(([, v], i) => { const t = (a - Math.atan2(v[1] - q[1], v[0] - q[0]) + 4 * Math.PI) % (2 * Math.PI); if (t < m && t > 1e-9) { m = t; j = i; } }); }   // au carrefour : serrer la matiere
      [p, q] = s.splice(j, 1)[0]; }
    if (r.length > 2) out.push(simplifier(r, 5e-4));
  }
  return imbriquer(out);
}
export const unir = (l) => l.reduce((a, b) => booleen(a, b, "union"), []);

/* ------------------------------------------------------------------ champ de distances signees (positif dedans) */
/** Champ sur la grille b = [x0, y0, x1, y1] au pas p. Chaque noeud retient son segment le plus proche : distance exacte. */
export function champ(ps, b, p) {
  const nx = Math.ceil((b[2] - b[0]) / p) + 1, ny = Math.ceil((b[3] - b[1]) / p) + 1, S = [], d = new Float32Array(nx * ny).fill(1e9), id = new Int32Array(nx * ny).fill(-1), [X, Y] = b;
  for (const q of ps) for (const r of q) for (let i = 0, j = r.length - 1; i < r.length; j = i++) S.push(r[j][0], r[j][1], r[i][0] - r[j][0], r[i][1] - r[j][1]);
  const dist = (s, x, y) => { const ux = S[s + 2], uy = S[s + 3]; x -= S[s]; y -= S[s + 1]; let t = (x * ux + y * uy) / (ux * ux + uy * uy || 1e-12); t = t < 0 ? 0 : t > 1 ? 1 : t; x -= t * ux; y -= t * uy; return x * x + y * y; };
  const essai = (k, s, x, y) => { if (s < 0 || s === id[k]) return; const e = dist(s, x, y); if (e < d[k]) { d[k] = e; id[k] = s; } };
  for (let s = 0; s < S.length; s += 4) { const l = Math.hypot(S[s + 2], S[s + 3]), n = Math.max(1, Math.ceil(l / p)); for (let i = 0; i <= n; i++) { const ci = Math.floor((S[s] + S[s + 2] * i / n - X) / p), cj = Math.floor((S[s + 1] + S[s + 3] * i / n - Y) / p); for (let v = cj; v <= cj + 1; v++) for (let u = ci; u <= ci + 1; u++) if (u >= 0 && v >= 0 && u < nx && v < ny) essai(v * nx + u, s, X + u * p, Y + v * p); } }
  for (let tour = 0; tour < 2; tour++) {
    for (let v = 0, k = 0; v < ny; v++) for (let u = 0; u < nx; u++, k++) { const x = X + u * p, y = Y + v * p; if (u) essai(k, id[k - 1], x, y); if (v) { essai(k, id[k - nx], x, y); if (u) essai(k, id[k - nx - 1], x, y); if (u < nx - 1) essai(k, id[k - nx + 1], x, y); } }
    for (let v = ny - 1, k = nx * ny - 1; v >= 0; v--) for (let u = nx - 1; u >= 0; u--, k--) { const x = X + u * p, y = Y + v * p; if (u < nx - 1) essai(k, id[k + 1], x, y); if (v < ny - 1) { essai(k, id[k + nx], x, y); if (u < nx - 1) essai(k, id[k + nx + 1], x, y); if (u) essai(k, id[k + nx - 1], x, y); } }
  }
  const m = tramer(ps, X, Y, p, nx, ny); for (let k = 0; k < d.length; k++) d[k] = (m[k] ? 1 : -1) * Math.sqrt(d[k]);
  return { d, nx, ny, x0: X, y0: Y, p };
}
export function lire(c, x, y) {
  let u = (x - c.x0) / c.p, v = (y - c.y0) / c.p; const hors = u < 0 || v < 0 || u > c.nx - 1 || v > c.ny - 1; if (hors) return -99;
  const i = Math.min(c.nx - 2, u | 0), j = Math.min(c.ny - 2, v | 0), k = j * c.nx + i; u -= i; v -= j; const { d, nx } = c;
  return (d[k] * (1 - u) + d[k + 1] * u) * (1 - v) + (d[k + nx] * (1 - u) + d[k + nx + 1] * u) * v;
}
/** Courbe de niveau du champ : polygones de la zone ou la valeur depasse n. */
export function niveau(c, n, tol = .012) {
  const { d, nx, ny, x0, y0, p } = c, suite = new Map(), V = (i, j) => i < 0 || j < 0 || i >= nx || j >= ny ? -1e3 : d[j * nx + i] - n;
  // points sur les aretes de la grille : h = entre (i,j) et (i+1,j), v = entre (i,j) et (i,j+1)
  const W = nx + 2, pt = new Map(), h = (i, j) => ((j + 1) * W + i + 1) * 2, w = (i, j) => ((j + 1) * W + i + 1) * 2 + 1, r = (a, b) => Math.abs(a) > 900 ? 1 : Math.abs(b) > 900 ? 0 : a / (a - b);
  for (let j = -1; j < ny; j++) for (let i = -1; i < nx; i++) {
    const a = V(i, j), b = V(i + 1, j), e = V(i + 1, j + 1), f = V(i, j + 1), m = (a > 0) | (b > 0) << 1 | (e > 0) << 2 | (f > 0) << 3; if (!m || m === 15) continue;
    const B = h(i, j), D = w(i + 1, j), T = h(i, j + 1), G = w(i, j), met = (k, x, y) => { if (!pt.has(k)) pt.set(k, [x0 + x * p, y0 + y * p]); };
    if ((a > 0) !== (b > 0)) met(B, i + r(a, b), j); if ((b > 0) !== (e > 0)) met(D, i + 1, j + r(b, e)); if ((f > 0) !== (e > 0)) met(T, i + r(f, e), j + 1); if ((a > 0) !== (f > 0)) met(G, i, j + r(a, f));
    const c = (s, t) => suite.set(s, t);     // matiere a gauche
    switch (m) { case 1: c(B, G); break; case 2: c(D, B); break; case 3: c(D, G); break; case 4: c(T, D); break; case 6: c(T, B); break; case 7: c(T, G); break; case 8: c(G, T); break; case 9: c(B, T); break; case 11: c(D, T); break; case 12: c(G, D); break; case 13: c(B, D); break; case 14: c(G, B); break;
      case 5: if (a + b + e + f > 0) { c(B, D); c(T, G); } else { c(B, G); c(T, D); } break; case 10: if (a + b + e + f > 0) { c(D, T); c(G, B); } else { c(D, B); c(G, T); } }
  }
  const out = []; for (const s of [...suite.keys()]) { if (!suite.has(s)) continue; const l = []; let k = s; while (suite.has(k)) { l.push(pt.get(k)); const z = suite.get(k); suite.delete(k); k = z; } if (l.length > 2) { const q = simplifier(l, tol); if (Math.abs(aire(q)) > 1e-3) out.push(q); } }
  return imbriquer(out);
}
/** Decale le contour : r > 0 grossit, r < 0 retrecit (angles ronds vers l'exterieur, vifs vers l'interieur). */
export function decaler(ps, r, pas = .2) { if (!ps.length || !r) return ps; const b = boite(ps), m = Math.max(0, r) + 3 * pas; return niveau(champ(ps, [b[0] - m, b[1] - m, b[2] + m, b[3] + m], pas), -r); }

/* ------------------------------------------------------------------ trames (masques d'octets) */
/** Remplit ps dans un masque : noeud (i, j) = (x0 + i p, y0 + j p), matiere = 1. */
export function tramer(ps, x0, y0, p, nx, ny, m = new Uint8Array(nx * ny), val = 1) {
  const lignes = Array.from({ length: ny }, () => null);
  for (const q of ps) q.forEach((r, t) => { const s = (aire(r) > 0) === (t === 0) ? 1 : -1; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [ax, ay] = r[j], [bx, by] = r[i]; if (ay === by) continue; const h = ay < by, lo = h ? ay : by, hi = h ? by : ay;
    for (let v = Math.max(0, Math.ceil((lo - y0) / p)), fin = Math.min(ny, Math.ceil((hi - y0) / p)); v < fin; v++) (lignes[v] ||= []).push([ax + (y0 + v * p - ay) / (by - ay) * (bx - ax), (h ? 1 : -1) * s]); } });
  lignes.forEach((l, v) => { if (!l) return; l.sort((a, b) => a[0] - b[0]); let w = 0; for (let i = 0; i + 1 < l.length; i++) { w += l[i][1]; if (!w) continue; const a = Math.max(0, Math.ceil((l[i][0] - x0) / p)), b = Math.min(nx - 1, Math.floor((l[i + 1][0] - x0) / p)); if (b >= a) m.fill(val, v * nx + a, v * nx + b + 1); } });
  return m;
}
/** Ouverture puis fermeture de ~0,2 mm a 0,1 mm de pas : ce qui reste s'imprime avec une buse de 0,4 (comme le moteur). */
export function nettoyer(m, nx, ny) {
  const t = new Uint8Array(m.length), passe = (a, b, v, plein) => { // v : la valeur qui gagne du terrain
    b.set(a); for (let j = 1; j < ny - 1; j++) for (let i = 1, k = j * nx + 1; i < nx - 1; i++, k++) if (a[k] !== v && (a[k - 1] === v || a[k + 1] === v || a[k - nx] === v || a[k + nx] === v || (plein && (a[k - nx - 1] === v || a[k - nx + 1] === v || a[k + nx - 1] === v || a[k + nx + 1] === v)))) b[k] = v; };
  for (const v of [0, 1, 1, 0]) { passe(m, t, v, false); passe(t, m, v, true); } return m;
}
/** Masque -> polygones lisses (le bord de la trame est adouci avant d'etre suivi). */
export function suivre(m, x0, y0, p, nx, ny, mini = .3, tol = .035) {
  const d = new Float32Array(nx * ny); for (let j = 1; j < ny - 1; j++) for (let i = 1, k = j * nx + 1; i < nx - 1; i++, k++) { const c = 4 * m[k] + 2 * (m[k - 1] + m[k + 1] + m[k - nx] + m[k + nx]) + m[k - nx - 1] + m[k - nx + 1] + m[k + nx - 1] + m[k + nx + 1]; d[k] = c / 16; }
  return niveau({ d, nx, ny, x0, y0, p }, .5, tol).filter((q) => Math.abs(aire(q[0])) >= mini);
}
