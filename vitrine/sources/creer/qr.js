// Petit encodeur de QR code (octets, correction L, versions 1 a 25), memes reglages que le moteur. -> matrice de booleens (true = sombre).
const L = [[7, 1, 19], [10, 1, 34], [15, 1, 55], [20, 1, 80], [26, 1, 108], [18, 2, 68], [20, 2, 78], [24, 2, 97], [30, 2, 116], [18, 2, 68, 2, 69], [20, 4, 81], [24, 2, 92, 2, 93], [26, 4, 107], [30, 3, 115, 1, 116], [22, 5, 87, 1, 88], [24, 5, 98, 1, 99], [28, 1, 107, 5, 108], [30, 5, 120, 1, 121], [28, 3, 113, 4, 114], [28, 3, 107, 5, 108], [28, 4, 116, 4, 117], [28, 2, 111, 7, 112], [30, 4, 121, 5, 122], [30, 6, 117, 4, 118], [26, 8, 106, 4, 107]];
const REP = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50], [6, 30, 54], [6, 32, 58], [6, 34, 62], [6, 26, 46, 66], [6, 26, 48, 70], [6, 26, 50, 74], [6, 30, 54, 78], [6, 30, 56, 82], [6, 30, 58, 86], [6, 34, 62, 90], [6, 28, 50, 72, 94], [6, 26, 50, 74, 98], [6, 30, 54, 78, 102], [6, 28, 54, 80, 106], [6, 32, 58, 84, 110]];
const EXP = [], LOG = []; for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 285; }
const fois = (a, b) => a && b ? EXP[LOG[a] + LOG[b]] : 0;
function correction(d, n) { let g = [1]; for (let i = 0; i < n; i++) { const h = [...g, 0]; g.forEach((c, j) => { h[j + 1] ^= fois(c, EXP[i]); }); g = h; } const r = [...d, ...Array(n).fill(0)]; for (let i = 0; i < d.length; i++) { const c = r[i]; if (c) for (let j = 0; j <= n; j++) r[i + j] ^= fois(g[j], c); } return r.slice(d.length); }
const MASQUES = [(i, j) => (i + j) % 2, (i) => i % 2, (i, j) => j % 3, (i, j) => (i + j) % 3, (i, j) => ((i >> 1) + (j / 3 | 0)) % 2, (i, j) => i * j % 2 + i * j % 3, (i, j) => (i * j % 2 + i * j % 3) % 2, (i, j) => ((i + j) % 2 + i * j % 3) % 2];
const bch = (v, g, n) => { let d = v << n; while (d.toString(2).length > n) d ^= g << (d.toString(2).length - n - 1); return v << n | d; };
function penalite(m) {
  const n = m.length; let p = 0, s = 0;
  for (const g of [(i, j) => m[i][j], (i, j) => m[j][i]]) for (let i = 0; i < n; i++) { let l = 1, t = ""; for (let j = 0; j < n; j++) { const v = g(i, j); s += v; t += v; if (j && v === g(i, j - 1)) { if (++l === 5) p += 3; else if (l > 5) p++; } else l = 1; } for (let j = 0; j + 11 <= n; j++) { const u = t.slice(j, j + 11); if (u === "10111010000" || u === "00001011101") p += 40; } }
  for (let i = 0; i + 1 < n; i++) for (let j = 0; j + 1 < n; j++) if (m[i][j] === m[i + 1][j] && m[i][j] === m[i][j + 1] && m[i][j] === m[i + 1][j + 1]) p += 3;
  return p + 10 * Math.floor(Math.abs(s / 2 / n / n * 100 - 50) / 5);
}
export function qr(texte) {
  const o = [...new TextEncoder().encode(texte)], cap = (v) => { const b = L[v - 1]; return b[1] * b[2] + (b[3] || 0) * (b[4] || 0); };
  let v = 1; while (v < 25 && cap(v) < o.length + (v < 10 ? 2 : 3)) v++; if (cap(v) < o.length + (v < 10 ? 2 : 3)) o.length = cap(v) - 3;
  let bits = "0100" + o.length.toString(2).padStart(v < 10 ? 8 : 16, "0") + o.map((x) => x.toString(2).padStart(8, "0")).join(""); bits += "0".repeat(Math.min(4, cap(v) * 8 - bits.length)); bits += "0".repeat((8 - bits.length % 8) % 8);
  const d = bits.match(/.{8}/g).map((x) => parseInt(x, 2)); for (let i = 0; d.length < cap(v); i++) d.push(i % 2 ? 17 : 236);
  const [ec, n1, l1, n2 = 0, l2 = 0] = L[v - 1], blocs = []; for (let i = 0, k = 0; i < n1 + n2; i++) { const l = i < n1 ? l1 : l2; blocs.push(d.slice(k, k += l)); }
  const cor = blocs.map((b) => correction(b, ec)), flux = []; for (let i = 0; i < Math.max(l1, l2); i++) for (const b of blocs) if (i < b.length) flux.push(b[i]); for (let i = 0; i < ec; i++) for (const c of cor) flux.push(c[i]);
  const n = 17 + 4 * v, m = Array.from({ length: n }, () => Array(n).fill(null)), pose = (i, j, x) => { if (i >= 0 && j >= 0 && i < n && j < n) m[i][j] = x ? 1 : 0; };
  for (const [a, b] of [[0, 0], [0, n - 7], [n - 7, 0]]) for (let i = -1; i < 8; i++) for (let j = -1; j < 8; j++) { const r = Math.max(Math.abs(i - 3), Math.abs(j - 3)); pose(a + i, b + j, r !== 2 && r !== 4); }
  for (const a of REP[v - 1]) for (const b of REP[v - 1]) if (m[a][b] === null) for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) pose(a + i, b + j, Math.max(Math.abs(i), Math.abs(j)) !== 1);
  for (let i = 8; i < n - 8; i++) for (const [a, b] of [[6, i], [i, 6]]) if (m[a][b] === null) pose(a, b, i % 2 === 0);
  if (v >= 7) { const t = bch(v, 7973, 12); for (let i = 0; i < 18; i++) { const x = t >> i & 1, a = i / 3 | 0, b = i % 3 + n - 11; m[a][b] = m[b][a] = x; } }
  const format = (k) => { const t = bch(8 | k, 1335, 10) ^ 21522; for (let i = 0; i < 15; i++) { const x = t >> i & 1; m[i < 6 ? i : i < 8 ? i + 1 : n - 15 + i][8] = x; m[8][i < 8 ? n - 1 - i : i < 9 ? 7 : 14 - i] = x; } m[n - 8][8] = 1; };
  format(0); const libres = []; for (let j = n - 1, haut = true; j > 0; j -= 2, haut = !haut) { if (j === 6) j--; for (let k = 0; k < n; k++) { const i = haut ? n - 1 - k : k; for (const c of [j, j - 1]) if (m[i][c] === null) libres.push([i, c]); } }
  let best = null, pire = 1e9; for (let k = 0; k < 8; k++) { format(k); libres.forEach(([i, j], q) => { m[i][j] = ((flux[q >> 3] ?? 0) >> (7 - q % 8) & 1) ^ (MASQUES[k](i, j) === 0 ? 1 : 0); }); const p = penalite(m); if (p < pire) { pire = p; best = m.map((r) => r.map(Boolean)); } }
  return best;
}
/** Modules -> polygones centres (cote en mm). clair : le fond et sa marge au lieu des modules (QR « en fenetre »). */
export function polysQr(m, cote, clair, marge = 4) {
  const n = m.length, p = cote / n, b = clair ? marge : 0, V = (i, j) => { const d = i >= 0 && j >= 0 && i < n && j < n && m[i][j]; return clair ? i >= -b && j >= -b && i < n + b && j < n + b && !d : d; }, suite = new Map(), P = (i, j) => [-cote / 2 + j * p, cote / 2 - i * p];
  // bords des modules, matiere a gauche ; au coin partage par deux modules on tourne a gauche : aucun contour ne se croise
  const met = (a, b, c, d) => { const k = a + "," + b; (suite.get(k) || suite.set(k, []).get(k)).push([c, d]); };
  for (let i = -b; i < n + b; i++) for (let j = -b; j < n + b; j++) if (V(i, j)) { if (!V(i + 1, j)) met(i + 1, j, i + 1, j + 1); if (!V(i, j + 1)) met(i + 1, j + 1, i, j + 1); if (!V(i - 1, j)) met(i, j + 1, i, j); if (!V(i, j - 1)) met(i, j, i + 1, j); }
  const r = []; for (const [k, l] of suite) while (l.length) { const s = k.split(",").map(Number); let [a, b] = s, [c, d] = l.pop(); const pts = [s]; while (c !== s[0] || d !== s[1]) { const di = c - a, dj = d - b, x = suite.get(c + "," + d); let t = 0; if (x.length > 1) t = x.findIndex(([e, f]) => e - c === -dj && f - d === di); const [z] = x.splice(Math.max(0, t), 1); if (z[0] - c !== di || z[1] - d !== dj) pts.push([c, d]); a = c; b = d; [c, d] = z; } r.push(pts.map(([i, j]) => P(i, j))); }
  return r;
}
