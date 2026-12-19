// L'objet du client en 3D, du dessin à la livraison. Interface fixée par CONTRAT.md ; « plan » = résultat de composer().
// Repère d'une face : mm, origine au centre, Y vers le haut, Z vers le lecteur. Monde : Z vers le haut, la caméra regarde depuis -Y.
import { T, filament, piece, studio, soleil, rectangle, lisse, borne, mix } from "../commun.js";

const RAD = Math.PI / 180, V3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), X = V3(1), Y = V3(0, 1), Z = V3(0, 0, 1);
const tours = (a, pres) => a + Math.round((pres - a) / (2 * Math.PI)) * 2 * Math.PI;   // même angle, au tour le plus proche de « pres »
const ECRITS = new Set(["nom", "ligne2", "ligne3", "appel"]);   // zones où l'on écrit
const MATIERES = { unie: [0, .52], mate: [0, .78], soie: [.36, .36], multicolore: [.3, .36], paillete: [.08, .42] };

/* ---------- matière : le filament du site, plus les multicolores, les pailletés, la face carbone et le relief qui pousse ---------- */
const pousser = (s, u, apres) => {
  Object.assign(s.uniforms, { uK: u.uK, uM: u.uM });
  s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 aDep; attribute float aNeuf; uniform float uK, uM;")
    .replace(apres, (x) => `${x}\ntransformed.xy += aDep * (1. - uK); transformed.z *= mix(aNeuf, 1., uM) + step(aNeuf, .5) * 14. * uK * (1. - uK);`);
};
function matiere() {
  const m = filament("#ffffff"), avant = m.onBeforeCompile;
  const u = Object.assign(m.userData.u, { uK: { value: 1 }, uM: { value: 1 }, uMode: { value: 0 }, uNb: { value: 2 }, uCarbone: { value: 0 }, uCreux: { value: 1 }, uTon: { value: 0 }, uEtendue: { value: 90 }, uDeg: { value: Array.from({ length: 6 }, () => new T.Color()) } });
  m.onBeforeCompile = (s) => {
    avant(s); pousser(s, u, "#include <begin_vertex>"); s.vertexShader = s.vertexShader.replace("vObj = position;", "vObj = transformed;"); Object.assign(s.uniforms, u);
    s.fragmentShader = s.fragmentShader.replace("uniform float uBas,", `uniform vec3 uDeg[6]; uniform int uMode; uniform float uNb, uCarbone, uEtendue, uCreux, uTon;
float alea(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float nuage(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(alea(vec3(i, 1.)), alea(vec3(i + vec2(1., 0.), 1.)), f.x), mix(alea(vec3(i + vec2(0., 1.), 1.)), alea(vec3(i + 1., 1.)), f.x), f.y); }
vec3 teinte(float t){ float x = clamp(t, 0., 1.) * (uNb - 1.); int i = int(min(floor(x), uNb - 2.)); return mix(uDeg[i], uDeg[i + 1], smoothstep(0., 1., x - float(i))); }
float trame(vec2 p){ vec2 c = p / 1.15, i = floor(c), f = fract(c) - .5; bool h = mod(i.x + i.y, 4.) < 2.; return (h ? 1. : -1.) * cos(3.1416 * (h ? f.y : f.x)); }   // sergé de carbone
uniform float uBas,`)
      .replace("#include <color_fragment>", `#include <color_fragment>
vec3 versOeil = normalize(uCam - P);
if (uMode == 1) diffuseColor.rgb = teinte(dot(P, vec3(.84, .54, .6)) / uEtendue + .5);                       // dégradé : la couleur change le long du fil
else if (uMode == 2) diffuseColor.rgb = teinte(.5 + dot(versOeil - nObj * dot(versOeil, nObj), vec3(.9, .45, .6)) * 1.15 + dot(P.xy, vec2(.84, .54)) / uEtendue * .5);   // bi-ton : elle change avec l'angle
else if (uMode == 3) { diffuseColor.rgb = mix(uDeg[0], uDeg[1], .75 * smoothstep(.4, .95, nuage(P.xy * .5 + P.z) * .6 + nuage(P.xy * 2.1 + P.z * 3.) * .4));
  vec3 g = floor(P / vec3(.27, .27, .2)); float e = alea(g); if (e > .93) diffuseColor.rgb += pow(max(0., sin(alea(g + 7.) * 40. + dot(versOeil, vec3(21., 17., 9.)))), 6.) * .55; }
bool carbone = uCarbone > .5 && nObj.z > .5 && abs(P.z) < .05; float tr = carbone ? trame(P.xy) * (1. - smoothstep(.3, .9, fwidth(P.x) + fwidth(P.y))) : 0.;
if (carbone) diffuseColor.rgb *= 1. + .16 * tr; diffuseColor.rgb *= uCreux;
if (uTon > .5 && nObj.z < .95) { float jour = smoothstep(-.5, .6, dot(normalize(nObj.xy + 1e-5), vec2(-.6, .8))); diffuseColor.rgb = mix(diffuseColor.rgb + .03 + .2 * jour, diffuseColor.rgb * mix(.36, .6, jour), smoothstep(.02, .12, dot(diffuseColor.rgb, vec3(.21, .72, .07)))); }   // relief de la couleur de la carte : seul son bord le dessine, comme sur les photos (ombre sur une carte claire, reflet sur une carte foncée)`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nif (carbone) roughnessFactor = .42 - .1 * tr;");
  };
  m.customProgramCacheKey = () => "creer"; return m;
}
/** Maillage en filament dont le relief peut pousser ; l'ombre suit le même mouvement. */
function maille(geo, coul) {
  const m = matiere(), o = piece(geo, m), d = o.customDepthMaterial, avant = d.onBeforeCompile;
  d.onBeforeCompile = (s) => { avant(s); pousser(s, m.userData.u, "#include <begin_vertex>"); s.vertexShader = s.vertexShader.replace("vZ = position;", "vZ = transformed;"); };
  d.customProgramCacheKey = () => "creer-ombre"; o.userData.coul = coul; return o;
}

/* ---------- géométrie ---------- */
const aire = (a) => { let s = 0; for (let i = 0, j = a.length - 1; i < a.length; j = i++) s += a[j][0] * a[i][1] - a[i][0] * a[j][1]; return s / 2; };
/** Anneaux propres : sans point double, extérieur dans un sens, trous dans l'autre (la matière est toujours à gauche). */
const ranger = (poly) => poly.map((a, i) => { const b = a.filter((p, k) => { const q = a[(k || a.length) - 1]; return Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) > 1e-4; }); return (aire(b) > 0) === !i ? b : b.reverse(); }).filter((a) => a.length > 2);
/** Anneau décalé de d mm vers l'intérieur de la matière. */
const rentrer = (a, d) => a.map((p, i) => {
  const q = a[(i || a.length) - 1], s = a[(i + 1) % a.length], l1 = Math.hypot(p[0] - q[0], p[1] - q[1]), l2 = Math.hypot(s[0] - p[0], s[1] - p[1]);
  const n1 = [(q[1] - p[1]) / l1, (p[0] - q[0]) / l1], n2 = [(p[1] - s[1]) / l2, (s[0] - p[0]) / l2], k = d / Math.max(.4, 1 + n1[0] * n2[0] + n1[1] * n2[1]); return [p[0] + (n1[0] + n2[0]) * k, p[1] + (n1[1] + n2[1]) * k];
});
/** Triangles en vrac. d : d'où vient le point quand une lettre se déplace ; g : hauteur de départ du relief (0 à 1). */
class Tas {
  p = []; d = []; g = [];
  point(p, d, g) { this.p.push(p[0], p[1], p[2]); this.d.push(d ? d[0] : 0, d ? d[1] : 0); this.g.push(g); }
  /** Face plate d'un polygone à la hauteur z ; sens = 1 vers le haut, -1 vers le bas. */
  plat(r, z, sens = 1, dep = null, g = 1, f = null) {
    const v2 = (a) => a.map((p) => new T.Vector2(p[0], p[1])), pts = r.flat(), ds = dep && dep.flat();
    for (const [a, b, c] of T.ShapeUtils.triangulateShape(v2(r[0]), r.slice(1).map(v2))) { const A = pts[a], B = pts[b], C = pts[c], s = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]);
      for (const i of (s > 0) === (sens > 0) ? [a, b, c] : [a, c, b]) this.point(f ? f(pts[i][0], pts[i][1], z) : [pts[i][0], pts[i][1], z], ds && ds[i], g); }
  }
  /** Paroi d'un anneau a (hauteur za) à un anneau b (zb) ; descendre (zb < za) tourne la paroi vers l'intérieur, comme dans une gravure. */
  mur(a, za, b, zb, dep = null, g = 1, f = null) {
    for (let i = 0, j = a.length - 1; i < a.length; j = i++) { const q = [[a[j], za, j], [a[i], za, i], [b[i], zb, i], [b[j], zb, j]]; for (const k of [0, 1, 2, 0, 2, 3]) { const [P, z, w] = q[k]; this.point(f ? f(P[0], P[1], z) : [P[0], P[1], z], dep && dep[w], g); } }
  }
  /** Prisme plein ; f(x, y, z) place chaque point (pour un profil debout ou incliné). */
  prisme(poly, z0, z1, f = null) { const r = ranger(poly); this.plat(r, z1, 1, null, 1, f); this.plat(r, z0, -1, null, 1, f); for (const a of r) this.mur(a, z0, a, z1, null, 1, f); return this; }
  geo() { const g = new T.BufferGeometry(), a = (n, v, k) => g.setAttribute(n, new T.BufferAttribute(new Float32Array(v), k)); a("position", this.p, 3); a("aDep", this.d, 2); a("aNeuf", this.g, 1); g.computeVertexNormals(); g.computeBoundingSphere(); return g; }
}
const TALUS = .3;   // pied élargi d'un relief ton sur ton : son bord reste visible de face, même sur un petit écran
const CHANFREIN = .35, PIED = .15;   // comme à l'atelier : première couche en retrait, arête du haut adoucie
/** Même anneau, avec un point de plus là où il croise la ligne y = l (début du biseau). */
const croiser = (a, l) => a.flatMap((p, i) => { const s = a[(i + 1) % a.length], t = (l - p[1]) / (s[1] - p[1]); return t > 1e-6 && t < 1 - 1e-6 ? [p, [p[0] + (s[0] - p[0]) * t, l]] : [p]; });
/** La plaque : flancs (un par filament), dessus, dessous. Les faces plates sont à part, pour laisser passer les gravures. */
function plaque(morceaux, ep, tranches, biseau) {
  const t = { fond: new Tas(), accent: new Tas() }, haut = new Tas(), bas = new Tas(), c = Math.min(CHANFREIN, ep * .25), l = biseau && biseau.y - biseau.sens * biseau.largeur;
  const f = biseau ? (x, y, z) => { const k = borne((biseau.y - y) * biseau.sens / biseau.largeur, 0, 1); return [x, y, -ep + (z + ep) * (.6 + (ep - .6) * k) / ep]; } : null;   // gratte-givre : le bord s'affine à 0,6 mm
  const niveaux = [[-ep, PIED], [-ep + .2, 0], [-c, 0], [0, c]], retrait = (z) => { for (let i = 1; i < 4; i++) if (z <= niveaux[i][0]) { const [a, b] = [niveaux[i - 1], niveaux[i]]; return mix(a[1], b[1], (z - a[0]) / (b[0] - a[0])); } return c; };
  const coupes = (tranches || []).map((q) => q.z0 - ep), zs = [...new Set([...niveaux.map((n) => n[0]), ...coupes.filter((z) => z > -ep && z < 0)])].sort((a, b) => a - b), coul = (z) => ((tranches || []).find((q) => z >= q.z0 - ep && z <= q.z1 - ep) || {}).coul || "fond";
  for (const m of morceaux) {
    let r = ranger(m); if (f) r = r.map((a) => croiser(a, l)); const aux = (z) => { const d = retrait(z); return d ? r.map((a) => rentrer(a, d)) : r; };
    for (let i = 1; i < zs.length; i++) { const A = aux(zs[i - 1]), B = aux(zs[i]), ou = t[coul((zs[i - 1] + zs[i]) / 2)]; A.forEach((a, k) => ou.mur(a, zs[i - 1], B[k], zs[i], null, 1, f)); }
    const dessus = aux(0); bas.plat(aux(-ep), -ep, -1); if (f) for (const k of [-1, 1]) { const part = dessus.map((a) => a.filter((p) => (p[1] - l) * k > -1e-6)).filter((a) => a.length > 2); if (part.length) haut.plat(part, 0, 1, null, 1, f); } else haut.plat(dessus, 0);
  }
  return [t.fond, t.accent, haut, bas].map((q) => q.geo());
}
const empreinte = (polys, ...plus) => { let h = 7, n = 0; for (const r of polys) for (const a of r) { h = (h * 31 + a.length) | 0; for (const p of a) { h = (h * 31 + Math.round(p[0] * 500)) | 0; h = (h * 31 + Math.round(p[1] * 500)) | 0; n++; } } return [h, n, ...plus].join("/"); };
const boite = (a) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of a) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return [x0, y0, x1, y1]; };
/** Même lettre, ailleurs ou à une autre taille ? Alors elle glisse à sa nouvelle place au lieu de repousser. */
function semblable(a, b) {
  if (a.length !== b.length || a.some((r, i) => r.length !== b[i].length)) return false; const A = boite(a[0]), B = boite(b[0]), ha = Math.max(A[2] - A[0], A[3] - A[1]), hb = Math.max(B[2] - B[0], B[3] - B[1]);
  for (let i = 0; i < a[0].length; i++) if (Math.abs((a[0][i][0] - A[0]) / ha - (b[0][i][0] - B[0]) / hb) + Math.abs((a[0][i][1] - A[1]) / ha - (b[0][i][1] - B[1]) / hb) > .03) return false; return true;
}

/* ---------- les pièces qui entourent la plaque : socle du présentoir, bloc du support ---------- */
const PRES = { angle: 12, cache: 13, zf: 3, jeu: .35, paroi: 4, avant: 4 };   // cotes du moteur (atelier/produits/cartes_nfc.py, _socle)
function socle(w, h, ep, s) {
  const a = (s.angle ?? PRES.angle) * RAD, ta = Math.tan(a), ca = Math.cos(a), sa = Math.sin(a), dy = (ep + 2 * PRES.jeu) / ca, zf = PRES.zf, hs = s.hauteur ?? zf + (s.cache ?? PRES.cache) * ca, ls = w + 2 * PRES.jeu + .6, ws = s.largeur ?? ls + 2 * PRES.paroi, y0 = PRES.avant;
  const yh = y0 + dy + (hs - zf) * ta + PRES.paroi, f = (z) => y0 + (z - zf) * ta; let d = s.profondeur ?? 0;
  if (!d) { const yp = y0 + dy / 2 + sa * h / 2, zp = zf + ca * h / 2, mp = ep * w * h; for (d = yh; d < 160; d++) { const A = yh * hs + (d - yh) * 6, cy = (yh * hs * yh / 2 + (d - yh) * 3 * (d + yh)) / A, cz = (yh * hs * hs / 2 + (d - yh) * 18) / A, ms = A * ws * .8; if (Math.atan2(d - (mp * yp + ms * cy) / (mp + ms), (mp * zp + ms * cz) / (mp + ms)) >= 14 * RAD) break; } }   // assez profond pour ne pas basculer
  const queue = d > yh + 1 ? [[d, 0], [d, 6], [yh, 6]] : [[yh, 0]], t = new Tas(), pr = (p, x0, x1) => t.prisme([p], x0, x1, (y, z, x) => [x, y, z]);
  for (const k of [-1, 1]) pr([[0, 0], ...queue, [yh, hs], [0, hs]], Math.min(k * ls / 2, k * ws / 2), Math.max(k * ls / 2, k * ws / 2));
  pr([[0, 0], ...queue, [yh, hs], [f(hs) + dy, hs], [y0 + dy, zf], [y0, zf], [f(hs), hs], [0, hs]], -ls / 2, ls / 2);
  const c = V3(0, y0 + dy / 2, zf).addScaledVector(V3(0, sa, ca), h / 2).addScaledVector(V3(0, -ca, sa), ep / 2);
  return { geo: t.geo(), pos: c, quat: new T.Quaternion().setFromAxisAngle(X, Math.PI / 2 - a), boite: [V3(-ws / 2, 0, 0), V3(ws / 2, Math.max(d, c.y + sa * h / 2), zf + ca * h + 1)] };
}
/** Support : la plaque est la tablette ; derrière, un bloc à fente inclinée, une encoche pour le pouce, des cartes dedans. */
function bloc(w, h, ep, s) {
  const [cw, ch] = s.cartes?.format_mm ?? [w - 7.2, 55], a = (s.angle ?? 15) * RAD, ta = Math.tan(a), ca = Math.cos(a), sa = Math.sin(a), dy = ((s.cartes?.pile_mm ?? 8) + 1) / ca, zf = 2.4, b0 = s.coul === "accent" ? ep : 0, H = s.h ?? zf + 1 + borne(.28 * ch, 10, 18) * ca, y0 = h + 3, D = s.d ?? y0 + (H - zf) * ta + dy + 3, ls = cw + 1.2, t = new Tas(), pied = new Tas(), yf = (z) => y0 + (Math.max(z, zf) - zf) * ta;
  const ue = Math.min(26, ls * .3) / 2, zb = Math.max(zf + 3.5, ep + 1) + ue, u = [[-ls / 2, b0], [ls / 2, b0], [ls / 2, H], [ue, H]]; for (let i = 0; i <= 28; i++) u.push([Math.cos(Math.PI * i / 28) * ue, zb - Math.sin(Math.PI * i / 28) * ue]); u.push([-ue, H], [-ls / 2, H]);
  t.prisme([u], 0, 1, (x, z, k) => [x, k ? h : yf(z), z]);   // façade, encoche comprise
  t.prisme([[[-ls / 2, b0], [ls / 2, b0], [ls / 2, H], [-ls / 2, H]]], 0, 1, (x, z, k) => [x, k ? yf(z) + dy : D, z]); const assise = (p, k = 1) => (b0 ? pied : t).prisme([p.map(([x, y]) => [k * x, y])], 0, b0 || zf); assise([[-ls / 2, h], [ls / 2, h], [ls / 2, D], [-ls / 2, D]]);   // en deux couleurs, le bloc change de filament à hauteur de tablette
  for (const k of [-1, 1]) { const p = [[ls / 2, h], [w / 2, h]]; for (let i = 0; i <= 8; i++) p.push([w / 2 - 3 + 3 * Math.cos(i * Math.PI / 16), D - 3 + 3 * Math.sin(i * Math.PI / 16)]); p.push([ls / 2, D]); if (b0) assise(p, k); t.prisme([p.map(([x, y]) => [k * x, y])], b0, H); }
  const g = new T.Group(), papier = new T.MeshStandardMaterial({ color: "#f6f3ec", roughness: .82 }), gris = new T.MeshStandardMaterial({ color: "#a9a49b", roughness: .9 }), feuille = new T.ExtrudeGeometry(rectangle(cw, ch, 2), { depth: .42, bevelEnabled: false, curveSegments: 6 });
  for (let i = 0; i < 9; i++) { const m = new T.Mesh(feuille, papier); m.position.set(Math.sin(i * 9.1) * .35, Math.sin(i * 5.3) * .3, -i * .82); m.castShadow = m.receiveShadow = true; g.add(m); }
  for (const [x, y, l, e] of [[-cw * .18, ch * .2, cw * .42, 3.4], [-cw * .23, ch * .06, cw * .32, 1.7], [-cw * .25, -ch * .02, cw * .28, 1.7]]) { const m = new T.Mesh(new T.ShapeGeometry(rectangle(l, e, e * .45)), gris); m.position.set(x, y, .46); g.add(m); }   // carte neutre : jamais prise pour le dessin commandé
  g.quaternion.setFromAxisAngle(X, Math.PI / 2 - a); g.position.set(0, y0 + 1.2 / ca, zf + .6).addScaledVector(V3(0, sa, ca), ch / 2);
  return { geo: t.geo(), pied: pied.geo(), cartes: g, pos: V3(0, h / 2, ep), quat: new T.Quaternion(), boite: [V3(-w / 2, 0, 0), V3(w / 2, D + sa * ch * .7, zf + ca * ch)] };
}

/** Tache d'ombre très douce. */
function flou() { const n = 128, c = document.createElement("canvas"); c.width = c.height = n; const x = c.getContext("2d"), g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); for (let i = 0; i <= 10; i++) g.addColorStop(i / 10, `rgba(0,0,0,${(.5 * (1 - lisse(0, 1, i / 10)) ** 1.4).toFixed(3)})`); x.fillStyle = g; x.fillRect(0, 0, n, n); return new T.CanvasTexture(c); }

/* ---------- emballage : papier kraft dessiné ici, rien à télécharger ---------- */
let papierKraft;
function kraft(coul = "#c79a66") {
  if (!papierKraft) {
    const n = 512, c = document.createElement("canvas"); c.width = c.height = n; const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, n, n); let g = 9; const h = () => (g = (g * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 5200; i++) { const a = h() * 6.28, l = 3 + h() * 15, px = h() * n, py = h() * n; x.strokeStyle = h() > .45 ? `rgba(96,58,22,${.03 + h() * .08})` : `rgba(255,255,255,${.08 + h() * .16})`; x.lineWidth = .5 + h(); x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a) * l, py + Math.sin(a) * l, px + Math.cos(a + .5) * l * 1.6, py + Math.sin(a + .5) * l * 1.6); x.stroke(); }
    papierKraft = new T.CanvasTexture(c); papierKraft.wrapS = papierKraft.wrapT = T.RepeatWrapping; papierKraft.colorSpace = T.SRGBColorSpace; papierKraft.anisotropy = 4;
  }
  return new T.MeshStandardMaterial({ color: coul, map: papierKraft, roughness: .93, side: T.DoubleSide });
}
/** Étiquette orange de la maison. */
function sceau(r) {
  const n = 256, c = document.createElement("canvas"); c.width = c.height = n; const x = c.getContext("2d"), rond = (k) => { x.beginPath(); x.arc(n / 2, n / 2, k, 0, 7); }; x.fillStyle = "#ff6410"; rond(n / 2 - 2); x.fill(); x.strokeStyle = "rgba(255,255,255,.85)"; x.lineWidth = 5; rond(n / 2 - 18); x.stroke();
  x.fillStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "middle"; x.font = "800 62px 'Bricolage Grotesque',Figtree,sans-serif"; x.fillText("SHW3D", n / 2, n / 2 + 3); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  return new T.Mesh(new T.CircleGeometry(r, 48), new T.MeshStandardMaterial({ map: t, transparent: true, roughness: .5 }));
}
/** Feuille découpée ; le grain du papier suit les millimètres. */
const lame = (s, e) => { const g = new T.ExtrudeGeometry(Array.isArray(s) ? new T.Shape(s.map((p) => new T.Vector2(...p))) : s, { depth: e, bevelEnabled: false, curveSegments: 10 }), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) / 72, u.getY(i) / 72); return g; };
const planche = (a, b, k) => { const g = new T.BoxGeometry(a, b, k), u = g.attributes.uv, d = [[b, k], [b, k], [a, k], [a, k], [a, b], [a, b]]; for (let i = 0; i < u.count; i++) { const [l, h] = d[i >> 2]; u.setXY(i, u.getX(i) * l / 72, u.getY(i) * h / 72); } return g; };
const lumiere = (h) => { const k = new T.Color(h).convertLinearToSRGB(); return .3 * k.r + .59 * k.g + .11 * k.b; };
const ombrer = (g, sauf) => { g.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); sauf.castShadow = false; return g; };
/** Enveloppe dans le repère de la face : dos, poche de devant, rabat articulé en haut. fermer(0..1). */
function enveloppe(w, h, ep) {
  const g = new T.Group(), E = .35, brun = kraft(), clair = kraft("#d2a774"), L = w / 2, H = h / 2, zA = 1.5, zD = -ep - 1.1, met = (geo, mat, x, y, z, ou = g) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); ou.add(m); return m; };
  met(lame(rectangle(w, h, 2), E), kraft("#b98a56"), 0, 0, zD);
  met(lame([[-L, -H], [L, -H], [L, H - 3], [4, 0], [-4, 0], [-L, H - 3]], E), brun, 0, 0, zA);                                                      // les deux volets de côté
  met(lame([[-L + 1, -H], [L - 1, -H], [7, H * .12], [4, H * .2], [-4, H * .2], [-7, H * .12]], E), clair, 0, 0, zA + E);                            // et celui du bas
  for (const k of [-1, 1]) met(planche(.4, h - 3, zA - zD), brun, k * (L - .2), -1.5, (zA + zD) / 2); met(planche(w - 2, .4, zA - zD), brun, 0, -H + .2, (zA + zD) / 2);
  const rabat = new T.Group(), hr = h * .6, s = sceau(Math.min(11, h * .17)); met(lame([[-L + .5, 0], [L - .5, 0], [9, hr - 3], [5, hr], [-5, hr], [-9, hr - 3]], E), clair, 0, 0, 0, rabat); s.position.set(0, hr - 6, -.12); s.rotation.set(Math.PI, 0, 0); rabat.add(s); rabat.position.set(0, H - .4, zD); g.add(rabat); ombrer(g, s);
  return { g, ouvert: [V3(-L, -H, zD), V3(L, H + h * .4, zA + 1)], clos: [V3(-L, -H, zD), V3(L, H, zA + 2)], fermer: (k) => { rabat.rotation.x = mix(-.22, Math.PI, k); rabat.position.z = mix(zD, zA + 2 * E + .5, lisse(.35, .8, k)); s.visible = k > .02; } };
}
/** Colis en carton posé au sol, quatre rabats. */
function colis(w, d, h) {
  const g = new T.Group(), e = 1.6, brun = kraft(), dedans = kraft("#b58a58"), orange = new T.MeshStandardMaterial({ color: "#ff6410", roughness: .45 }), met = (a, b, k, x, y, z, mat = brun, ou = g) => { const m = new T.Mesh(planche(a, b, k), mat); m.position.set(x, y, z); ou.add(m); return m; };
  met(w, d, e, 0, 0, e / 2); for (const k of [-1, 1]) { met(w, e, h, 0, k * (d - e) / 2, h / 2); met(e, d - 2 * e, h, k * (w - e) / 2, 0, h / 2); }
  const rabats = [[0, w, 0, -d / 2, .1], [Math.PI, w, 0, d / 2, .1], [Math.PI / 2, d - 2 * e, w / 2, 0, -1], [-Math.PI / 2, d - 2 * e, -w / 2, 0, -1]].map(([a, l, x, y, bas]) => { const p = new T.Group(), k = new T.Group(); met(l - .4, d / 2 - .4, 1, 0, d / 4, bas, dedans, k); p.add(k); p.position.set(x, y, h); p.rotation.z = a; g.add(p); return k; });
  const bande = [met(w + .3, 13, .2, 0, 0, h + .8, orange), ...[-1, 1].map((k) => met(.2, 13, 17, k * (w / 2 + .1), 0, h - 7.7, orange))], s = sceau(Math.min(13, h * .3)); s.rotation.x = Math.PI / 2; s.position.set(0, -d / 2 - .15, h * .5); g.add(s); ombrer(g, s);
  return { g, ouvert: [V3(-w / 2 - d * .3, -d / 2, 0), V3(w / 2 + d * .3, d / 2, h + 8)], clos: [V3(-w / 2, -d / 2, 0), V3(w / 2, d / 2, h + 1)], fermer: (k) => { rabats.forEach((r, i) => { r.rotation.x = mix(Math.PI * (i < 2 ? 1.19 : 1.12), 0, i < 2 ? lisse(.25, 1, k) : lisse(0, .8, k)); }); for (const m of bande) m.visible = k > .97; } };
}

/* ================================================================== la scène ================================================================== */
export async function creerScene({ toile, S, etroit = null }) {
  const parent = toile.parentElement, vive = () => S.mode !== "2d"; let r;
  if (vive()) try { r = new T.WebGLRenderer({ canvas: toile, antialias: true, alpha: true, stencil: true, powerPreference: "high-performance" }); } catch { S.abandon("3D non gérée"); }
  if (!r) return { image: () => "", mesure: () => ({ images: 0 }), ...Object.fromEntries(["montrer", "etape", "cadrer", "face", "viser", "plein", "zoom", "recentrer", "retourner", "surChoix", "surVue", "eclairer", "reperes", "cacher"].map((n) => [n, () => {}])) };   // sans 3D, la page appelle les mêmes fonctions sans y penser
  r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 1.04; r.shadowMap.enabled = true; r.shadowMap.type = T.VSMShadowMap;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, 5, 4000);
  scene.environment = studio(r, "#9a9a9c", [[[-60, -20, 55], [60, 50], "#ffffff", 4.5], [[62, -30, 18], [12, 90], "#ffffff", 9], [[0, 60, 30], [120, 30], "#ffffff", 3], [[0, -50, 65], [70, 8], "#ffffff", 7]]); scene.environmentIntensity = .72;
  const lum = soleil("#fffaf2", 2.2, [-120, -130, 230], 150, 6); scene.add(lum); if (etroit && etroit.matches) lum.shadow.mapSize.set(1024, 1024);
  const sol = new T.Mesh(new T.PlaneGeometry(2400, 2400), new T.ShadowMaterial({ opacity: .24 })); sol.receiveShadow = true; scene.add(sol);

  const halo = new T.Mesh(new T.PlaneGeometry(2, 2), new T.MeshBasicMaterial({ map: flou(), transparent: true, depthWrite: false, toneMapped: false })); halo.renderOrder = -1; scene.add(halo);   // l'ombre diffuse du studio, sous l'ombre portée

  /* pivot (tourne) > objet (glisse dans l'emballage) > face (le recto, et dos : le verso, retourné) */
  const [pivot, objet, face, dos, autour, emballage] = Array.from({ length: 6 }, () => new T.Group()); scene.add(pivot); pivot.add(objet, emballage); objet.add(face, autour); face.add(dos); dos.rotation.y = Math.PI;
  const plateau = new T.Mesh(new T.LatheGeometry([[1, -.5], [1, .1], [.998, .3], [.992, .44], [.982, .5], [0, .5]].map((q) => new T.Vector2(...q)), 128).rotateX(Math.PI / 2), new T.MeshStandardMaterial({ roughness: .82 })); plateau.castShadow = plateau.receiveShadow = true; scene.add(plateau);
  const [flancs, flancs2, dessus, dessous, tour, pied] = ["fond", "accent", "fond", "fond", "fond", "fond"].map((k) => maille(new Tas().geo(), k)), PLAQUE = [flancs, flancs2, dessus, dessous]; face.add(...PLAQUE); autour.add(tour, pied);
  for (const m of [dessus, dessous]) Object.assign(m.material, { stencilWrite: true, stencilFunc: T.NotEqualStencilFunc, stencilRef: 1 });   // une gravure perce la surface au pochoir : aucun calcul de découpe, donc aucune faille
  const pochoir = () => { const m = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false, stencilWrite: true, stencilRef: 1, stencilZPass: T.ReplaceStencilOp }), u = m.userData.u = { uK: { value: 1 }, uM: { value: 1 } }; m.onBeforeCompile = (s) => pousser(s, u, "#include <begin_vertex>"); m.customProgramCacheKey = () => "creer-pochoir"; return m; };

  /* ---------- ce que la scène montre ---------- */
  const etat = { premier: true, etape: "dessin", face: "recto", plein: false, vise: null, entree: 1, pret: false, W: 1, H: 1, cad: { x: .06, y: .08, w: .88, h: .84 }, demi: [1, 1] };
  let fab = null; const extra = [], ancre = V3();   // « Comment il est fait » (fabrication.js) : sa vue remplace celle du client quand on descend ; extra : ses pièces, teintées comme les autres
  let plans = { recto: null, verso: null }, cleObjet = "", nature = "", paquet = null, genre = "plat", dims = { w: 85, h: 55, ep: 2 }, corps = [V3(), V3()], couls = null, aTeindre = false; const couches = new Map(), centre = V3();
  const teinte = { fond: new T.Color(), accent: new T.Color() }, but = { fond: new T.Color(), accent: new T.Color() }, filaments = () => [...PLAQUE, tour, pied, ...extra, ...[...couches.values()].map((o) => o.m)], unie = (o) => !o.userData.lueur && o.material.userData.u.uMode.value === 0;
  function habiller(o) {   // finition du filament choisi ; la teinte, elle, glisse en douceur
    const m0 = o.material; if (o.userData.lueur) { m0.color.set("#fff1cf"); m0.emissive.set("#ffb347"); m0.emissiveIntensity = .85; return; } const k = couls && couls[o.userData.coul]; if (!k) return; const m = m0, u = m.userData.u, d = k.degrade || [], f = k.finition || "unie"; u.uCreux.value = o.userData.creux ? (lumiere(k.hex) < .25 ? .45 : .74) : 1; [m.metalness, m.roughness] = MATIERES[f] || MATIERES.unie;
    u.uMode.value = d.length < 2 ? 0 : f === "multicolore" ? (k.mode === "coextrusion" ? 2 : 1) : f === "paillete" ? 3 : 0; u.uNb.value = Math.max(2, d.length); d.slice(0, 6).forEach((h, i) => u.uDeg.value[i].set(h)); u.uEtendue.value = Math.hypot(dims.w, dims.h); if (u.uMode.value) m.color.set("#fff"); else m.color.copy(teinte[o.userData.coul]);
  }
  /** Une couche de relief ou de gravure. Les lettres déjà là glissent à leur place, les nouvelles poussent. */
  function poser(cle, k, ou, ton) {
    const marque = empreinte(k.polys, k.z0, k.z1, k.coul, k.genre, ton), creux = k.z1 <= 0 && k.z0 < 0, rempli = k.genre === "incruste" || k.genre === "lumiere"; let o = couches.get(cle); if (o && o.marque === marque) return false; if (o && o.creux !== creux) { retirer(cle); o = null; }
    if (!o) { o = { m: maille(new T.BufferGeometry(), k.coul), polys: [], t: 1, creux, ou }; ou.add(o.m); if (creux) { o.p = new T.Mesh(new T.BufferGeometry(), pochoir()); o.p.renderOrder = -2; o.m.receiveShadow = rempli; o.m.castShadow = false; ou.add(o.p); } couches.set(cle, o); }
    const e = 1 - (1 - o.t) ** 3, exact = new Map(o.polys.map((a) => [a.cle, a])), libres = new Set(o.polys), neufs = k.polys.map(ranger).filter((p) => p.length).map((p) => ({ r: p, cle: empreinte([p]), dep: null, g: .04 }));
    for (const n of neufs) { const a = exact.get(n.cle); if (a && libres.delete(a)) n.de = a; } const reste = neufs.length < 220 ? [...libres] : [];
    for (const n of neufs) {
      if (!n.de) { const i = reste.findIndex((a) => semblable(a.r, n.r)); if (i >= 0) n.de = reste.splice(i, 1)[0]; } const a = n.de; delete n.de; if (!a) { const q = boite(n.r[0]), x = (q[0] + q[2]) / 2, y = (q[1] + q[3]) / 2; n.dep = n.r.map((l) => l.map((p) => [(x - p[0]) * .7, (y - p[1]) * .7])); continue; }   // nouvelle : elle sort de la matière depuis son milieu
     
      n.g = mix(a.g, 1, e); n.dep = n.r.map((q, i) => q.map((p, j) => { const s = a.r[i][j], d = a.dep ? a.dep[i][j] : [0, 0]; return [s[0] + d[0] * (1 - e) - p[0], s[1] + d[1] * (1 - e) - p[1]]; }));   // repart de l'endroit affiché, même en plein mouvement
    }
    const t = new Tas(), z = rempli ? -.015 : creux ? k.z0 : k.z1, z0 = creux ? 0 : k.z0; for (const n of neufs) { t.plat(n.r, z, 1, n.dep, n.g); n.r.forEach((a, i) => t.mur(ton ? rentrer(a, -TALUS) : a, z0, a, z, n.dep && n.dep[i], n.g)); } o.m.geometry.dispose(); o.m.geometry = t.geo();
    if (creux) { const q = new Tas(); for (const n of neufs) q.plat(n.r, 0, 1, n.dep); o.p.geometry.dispose(); o.p.geometry = q.geo(); }
    o.m.userData.coul = k.coul; o.m.userData.creux = creux && !rempli;   // au fond d'une gravure, la lumière entre moins
    o.m.userData.lueur = k.genre === "lumiere"; o.marque = marque; o.polys = neufs; o.t = etat.pret ? 0 : 1; o.m.material.userData.u.uTon.value = ton ? 1 : 0; avancerRelief(o); return true;
  }
  function avancerRelief(o) { const t = o.t - 1; for (const q of [o.m, o.p]) if (q) { const u = q.material.userData.u; u.uK.value = 1 + t ** 3; u.uM.value = 1 + 2.1 * t ** 3 + 1.1 * t * t; } }
  function retirer(cle) { const o = couches.get(cle); for (const q of [o.m, o.p]) if (q) { q.removeFromParent(); q.geometry.dispose(); q.material.dispose(); if (q.customDepthMaterial) q.customDepthMaterial.dispose(); } couches.delete(cle); }

  /** Zones données par leur milieu, quel que soit le coin choisi par le composeur. */
  function lire(p) { if (!p) return null; const f = p.zones.find((z) => z.id === "fond"), b = boite(p.contour[0]), coin = f && Math.abs(f.x - b[0]) < Math.abs(f.x - (b[0] + b[2]) / 2); return { ...p, zones: p.zones.map((z) => (coin ? { ...z, x: z.x + z.w / 2, y: z.y + z.h / 2 } : z)) }; }
  function montrer({ recto, verso = null, couleurs, surface }) {
    if (!vive() || !recto) return; plans = { recto: lire(recto), verso: lire(verso) }; const s = recto.solide, b = boite(recto.contour[0]), [lx, ly] = [b[2] - b[0], b[3] - b[1]];
    const recolore = !!(couleurs && couls && ["fond", "accent"].some((k) => couls[k].hex !== couleurs[k].hex));   // choisir une couleur peut recomposer le dos (QR code) : l'objet ne se retourne pas pour autant
    if (couleurs) { couls = couleurs; for (const k of ["fond", "accent"]) { but[k].set(couleurs[k].hex); if (etat.premier) teinte[k].copy(but[k]); } aTeindre = true; const n = (k) => couleurs[k].hex, proche = lumiere(n("fond")) - lumiere(n("accent")); plateau.material.color.set(Math.abs(proche) > .12 ? n("accent") : lumiere(n("fond")) > .4 ? "#4a443d" : "#b9b1a4").lerp(new T.Color("#5d574f"), .62); }   // plateau de la seconde couleur, adoucie : l'objet s'y détache toujours
    const cle = empreinte(recto.morceaux || [recto.contour], recto.ep, recto.objet, JSON.stringify([s, recto.tranches, recto.grattoir]));
    const cleAvant = cleObjet; if (cle !== cleObjet) {
      cleObjet = cle; dims = { w: lx, h: ly, ep: recto.ep }; genre = s ? s.type : "plat"; plaque(recto.morceaux || [recto.contour], recto.ep, recto.tranches, recto.grattoir).forEach((g, i) => { const m = PLAQUE[i]; m.geometry.dispose(); m.geometry = g; }); dos.position.z = -recto.ep;
      const a = s ? (genre === "support" ? bloc : socle)(lx, ly, recto.ep, s) : null; for (const q of [...autour.children]) if (q !== tour && q !== pied) autour.remove(q); if (a && a.cartes) autour.add(a.cartes); tour.geometry.dispose(); tour.geometry = a ? a.geo : new Tas().geo(); tour.visible = !!a; tour.userData.coul = (s && s.coul) || "fond"; pied.geometry.dispose(); pied.geometry = (a && a.pied) || new Tas().geo(); pied.visible = genre === "support";
      if (a) { face.position.copy(ancre.copy(a.pos)); face.quaternion.copy(a.quat); corps = a.boite; centre.addVectors(...corps).multiplyScalar(.5); } else { face.position.copy(ancre.set(0, 0, 0)); face.quaternion.identity(); corps = [V3(b[0], b[1], -recto.ep), V3(b[2], b[3], .6)]; centre.set((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, 0); }
      if (paquet) emballage.remove(paquet.g); const c = corps[1].clone().sub(corps[0]); paquet = genre === "plat" ? enveloppe(dims.w + 14, dims.h + 14, dims.ep) : colis(c.x + 16, c.y + 16, genre === "support" ? 38 : 66); emballage.add(paquet.g);
      base = reglages(etat.etape); if (nature && nature !== recto.objet) { etat.entree = 0; etat.face = "recto"; normale(); } nature = recto.objet; cadrage();
    }
    let change = null; const vues = new Set(), ancien = etat.premier || cleAvant !== cleObjet; for (const [nom, plan, ou] of [["recto", recto, face], ["verso", verso, dos]]) if (plan) { const n = {}; for (const k of plan.couches) { const id = `${nom}|${k.zone}|${k.coul}`, c2 = `${id}|${n[id] = (n[id] || 0) + 1}`; vues.add(c2); if (poser(c2, k, ou, k.genre === "relief" && !k.z0 && couls && couls[k.coul].hex === couls[plan.dessus || "fond"].hex) && ECRITS.has(k.zone)) (change ||= nom, change = change === visibleFace() ? change : nom); } }
    for (const k of [...couches.keys()]) if (!vues.has(k)) retirer(k);
    dessus.material.userData.u.uCarbone.value = recto.carbone || surface === "carbone" ? 1 : 0; dessus.userData.coul = recto.dessus || "fond"; dessous.userData.coul = (verso && verso.dessus) || "fond"; filaments().forEach(habiller); marquer(); if (etat.vise) viser(etat.vise); else if (change && !recolore && !ancien && !doigts.size && etat.etape === "dessin") lisible(change); demarrer(); reveiller();
  }

  /* ---------- repères discrets et élément en cours ---------- */
  const traits = new Map(), encre = (color, opacity) => new T.MeshBasicMaterial({ color, opacity, transparent: true, toneMapped: false, depthWrite: false }), ENCRES = [encre("#17130f", .34), encre("#ffffff", .62), encre("#ffffff", .92), encre("#ff6410", 1)]; let reperesOn = false, eclaire = null, survol = null;
  function cadreZone(w, h, e, ex) { const k = Math.min(1.8, h / 3) + ex, s = rectangle(w + 2 * ex, h + 2 * ex, k); s.holes.push(new T.Path(rectangle(w + 2 * (ex - e), h + 2 * (ex - e), k - e).getPoints(8).reverse())); return new T.ShapeGeometry(s, 8); }
  /** Quatre coins seulement : on devine la zone sans cacher le dessin. */
  function coinsZone(w, h, e, l, ex) { const p = [], a = w / 2 + ex, b = h / 2 + ex, bloc2 = (x0, y0, x1, y1) => { const [g, d, i, s] = [Math.min(x0, x1), Math.max(x0, x1), Math.min(y0, y1), Math.max(y0, y1)]; p.push(g, i, 0, d, i, 0, d, s, 0, g, i, 0, d, s, 0, g, s, 0); }; for (const i of [-1, 1]) for (const j of [-1, 1]) { bloc2(i * a, j * b, i * (a - l), j * (b - e)); bloc2(i * a, j * (b - e), i * (a - e), j * (b - l)); } return new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(p, 3)); }
  function marquer() {
    for (const g of traits.values()) { g.removeFromParent(); g.traverse((m) => m.geometry && m.geometry.dispose()); } traits.clear(); const u = Math.sqrt(dims.w * dims.h / 4675);
    for (const [nom, plan, ou] of [["recto", plans.recto, face], ["verso", plans.verso, dos]]) for (const z of (plan && plan.zones) || []) {
      const g = new T.Group(), fin = new T.Group(), fort = new T.Group(), ex = z.id === "fond" ? -1.6 : .9, l = Math.min(3.4 * u, z.w / 3, z.h / 2.2); fin.add(new T.Mesh(coinsZone(z.w, z.h, .55 * u, l, ex + .12), ENCRES[0]), new T.Mesh(coinsZone(z.w, z.h, .32 * u, l - .12, ex), ENCRES[1])); fort.add(new T.Mesh(cadreZone(z.w, z.h, 1.15 * u, ex + .75 * u), ENCRES[2]), new T.Mesh(cadreZone(z.w, z.h, .62 * u, ex + .5 * u), ENCRES[3]));
      for (const k of [fin, fort]) k.children.forEach((m, i) => { m.renderOrder = 4 + i; m.position.z = i * .02; }); g.add(fin, fort); g.position.set(z.x, z.y, .75); g.userData = { fin, fort }; ou.add(g); traits.set(`${nom}|${z.id}`, g);
    } allumer();
  }
  function allumer() { for (const [k, g] of traits) { const id = k.split("|")[1], ici = etat.etape === "dessin" && !fab?.actif(), { fin, fort } = g.userData; fort.visible = ici && id === eclaire; fin.visible = ici && id !== eclaire && ((reperesOn && id !== "fond" && id !== "decor") || id === survol); } }

  /* ---------- la vue : des valeurs (v) qui rejoignent des buts (c) ; rien ne se dessine quand elles y sont ---------- */
  // lac : tourner, pit : pencher, rol : pivoter à deux doigts, lz : agrandissement (log), px py : déplacement, fl : retournement, sou svl : regard de la souris ;
  // le reste vient de la mise en scène : D distance, rx ry place à l'écran, bx by milieu de l'objet, o* l'objet, a* l'emballage, pk présent, fe fermé, gl glissé dedans, pla plateau photo
  const CLES = ["lac", "pit", "rol", "lz", "px", "py", "fl", "sou", "svl", "D", "rx", "ry", "bx", "by", "el", "til", "pose", "haut", "ox", "oy", "oz", "orz", "ax", "ay", "az", "arz", "pk", "fe", "pla", "gl"], v = {}, c = {}; for (const k of CLES) v[k] = c[k] = 0; v.gl = c.gl = 1; v.D = c.D = 400;
  const ASSEZ = { D: .05, px: .15, py: .15, rx: .15, ry: .15, bx: .05, by: .05, haut: .01, ox: .01, oy: .01, oz: .01, ax: .01, ay: .01, az: .01 }, DOUX = { pk: 10, fe: 10, pose: 10, haut: 10, gl: 8, fl: 11 }, ANGLES = new Set(["lac", "el", "til", "orz", "arz"]); let base = null, elan = null;
  const enRad = (b) => Object.fromEntries(Object.entries(b).map(([k, x]) => [k, ANGLES.has(k) ? x * RAD : x]));
  /** Mise en scène de chaque étape (angles en degrés). Une carte flotte, un présentoir ou un support reste posé. */
  function reglages(e) {
    const p = genre === "presentoir", plat = genre === "plat", { w, h } = dims, H = corps[1].z - corps[0].z, P = corps[1].y - corps[0].y, R = Math.hypot(w, h) / 2;
    const b = { pose: plat ? 0 : 1, el: plat ? 9 : p ? 13 : 38, til: 72, lac: plat ? -11 : p ? -20 : -22, haut: plat ? h / 2 + 9 : H / 2, ox: 0, oy: 0, oz: 0, orz: 0, ax: 0, ay: 0, az: 0, arz: 0, pk: 0, fe: 0, pla: 0, gl: 1 };
    if (e === "photos") Object.assign(b, plat ? { pose: 1, el: 43, lac: -26, haut: 4 + dims.ep, pla: 1 } : { el: p ? 20 : 34, lac: p ? 24 : 26, haut: H / 2 + 4, pla: 1 });
    if (e === "livraison") Object.assign(b, plat ? { lac: -13, haut: h * .62 + 14, oy: h * .4, pk: 1 } : { el: p ? 26 : 40, lac: -24, oz: 2, pk: 1 });
    if (e === "merci") Object.assign(b, plat ? { lac: -8, haut: h * .86 + R * .3 + 8, ox: w * .12, oy: -h * .36, oz: 9, orz: -4, ax: -w * .1, ay: h * .36, az: -4, arz: 5, pk: 1, fe: 1 } : { el: p ? 17 : 27, lac: -18, oy: -P / 2 - 4, ay: P / 2 + 8, ox: p ? -w * .3 : 0, ax: w * (p ? .42 : .2), pk: 1, fe: 1 });
    return enRad(b);
  }
  function normale() { c.pit = c.rol = c.lz = c.px = c.py = c.sou = c.svl = 0; c.lac = base.lac; c.fl = etat.face === "verso" ? Math.PI : 0; v.lac = tours(v.lac, c.lac); v.rol = tours(v.rol, 0); elan = null; etat.vise = null; }
  /** Revient doucement à la vue normale de la face la plus proche ; on l'appelle hors plein écran, où rien ne dit comment redresser l'objet. */
  function redresser() {
    if (!base) return; const pose = genre === "plat" && c.pose > .5, a = v.lac + v.fl + (elan ? elan[0] / 5.5 : 0); if (!pose) { etat.face = genre !== "support" && plans.verso && Math.cos(a) < 0 ? "verso" : "recto"; const n = etat.face === "verso" ? Math.PI : 0; v.lac += v.fl - n; v.fl = n; }   // le demi-tour déjà fait au doigt compte
    normale(); etat.doux = true; reveiller();
  }
  /** Un texte vient de changer : la face écrite redevient lisible. En plein écran, l'agrandissement choisi est gardé. */
  function lisible(f) { if (f === visibleFace() && Math.abs(Math.sin((c.lac - base.lac) / 2)) < .2 && Math.abs(c.pit) < .5) return; const { lz, px, py, rol } = c; montrerFace(f); etat.doux = true; if (etat.plein) { Object.assign(c, { lz, px, py, rol }); borner(); } }
  const camL = V3(), qa = new T.Quaternion(), qb = new T.Quaternion(), q1 = new T.Quaternion();
  /** Place l'objet et la caméra pour un jeu de valeurs. */
  function placer(s, entree = 1) {
    if (fab && s === v) s = fab.vue(v);
    const plat = genre === "plat", lac = s.lac + s.sou; qa.setFromAxisAngle(X, s.til + s.pit + s.svl).multiply(q1.setFromAxisAngle(Y, lac + s.fl)); qb.setFromAxisAngle(Z, lac + (plat ? 0 : s.fl)); if (plat) qb.multiply(q1.setFromAxisAngle(Y, s.fl)); pivot.quaternion.copy(qa).slerp(qb, plat ? s.pose : 1);
    const saut = plat ? s.pose * (Math.abs(Math.sin(s.fl)) * dims.w / 2 + (1 - Math.cos(s.fl)) / 2 * (1 - dims.ep)) : 0; pivot.position.set(0, 0, s.haut + saut); pivot.scale.setScalar(mix(.84, 1, 1 - (1 - entree) ** 3));   // posée à plat, la carte se soulève pour se retourner
    const dehors = 1 - s.gl; objet.position.set(s.ox - centre.x, s.oy - centre.y + (plat ? dehors * dims.h * .7 : 0), s.oz - centre.z + (plat ? 0 : dehors * 60)); objet.rotation.z = s.orz;
    emballage.visible = s.pk > .01; emballage.position.set(s.ax, s.ay - (plat ? (1 - s.pk) * 60 : 0), plat ? s.az : s.az - centre.z - (1 - s.pk) * 8); emballage.rotation.z = s.arz; emballage.scale.setScalar(Math.max(.01, mix(.7, 1, s.pk))); if (paquet && emballage.visible) paquet.fermer(borne(s.fe, 0, 1));
    plateau.visible = s.pla > .01; const R = rayon() * mix(.8, 1, s.pla); plateau.scale.set(R, R, 4 * s.pla + .01); plateau.position.z = 2 * s.pla; const lw = corps[1].x - corps[0].x, lp = corps[1].y - corps[0].y, tn = Math.abs(Math.sin(lac)), px = plat ? lw * Math.abs(Math.cos(lac)) + 12 : lw * (1 - tn) + lp * tn, py = plat ? 16 + lw * tn * .5 : lp * (1 - tn) + lw * tn; halo.scale.set(mix(px * .85, R * 1.28, s.pla), mix(py * .95, R * 1.28, s.pla), 1); halo.position.set(0, 0, .05); halo.material.opacity = mix(1, .6, s.pk);
    const el = borne(s.el + s.pose * (s.pit + s.svl), RAD, 89.5 * RAD), z = Math.exp(s.lz), co = Math.cos(s.rol), si = Math.sin(s.rol), vise = pivot.position.z - saut; cam.position.set(0, -Math.cos(el) * s.D, vise + Math.sin(el) * s.D); cam.up.set(-si, Math.sin(el) * co, Math.cos(el) * co); cam.lookAt(0, 0, vise);
    cam.zoom = z; cam.setViewOffset(etat.W, etat.H, z * (co * s.bx - si * s.by) - s.rx - s.px, z * (si * s.bx + co * s.by) - s.ry - s.py, etat.W, etat.H); pivot.updateMatrixWorld(true); cam.updateMatrixWorld(true); cotes(); if (fab) fab.apres();
  }
  /** Les gravures de la face qu'on ne voit pas sont retirées : leur pochoir perçait la face visible de petits points sombres. */
  function cotes() { const devant = face.worldToLocal(camL.copy(cam.position)).z > 0; for (const o of couches.values()) if (o.creux) o.m.visible = o.p.visible = (o.ou === face) === devant; }
  const rayon = () => Math.hypot(corps[1].x - corps[0].x, corps[1].y - corps[0].y) * .55;
  const ecran = (p) => { p.project(cam); return [(p.x + 1) / 2 * etat.W, (1 - p.y) / 2 * etat.H]; }, huit = ([a, b]) => [a.x, b.x].flatMap((x) => [a.y, b.y].flatMap((y) => [a.z, b.z].map((z) => V3(x, y, z))));
  /** Distance et décalage pour que l'objet (et son emballage) tienne dans le rectangle donné par la page. */
  function cadrage() {
    if (!cleObjet) return; base = reglages(etat.etape); const { W, H, cad } = etat, rw = Math.max(40, cad.w * W), rh = Math.max(40, cad.h * H), t = { ...c, ...base, pit: 0, rol: 0, lz: 0, px: 0, py: 0, rx: 0, ry: 0, bx: 0, by: 0, fl: 0, sou: 0, svl: 0, D: 400 }, dedans = base.pk && paquet && huit(base.fe ? paquet.clos : paquet.ouvert), R = rayon();
    const mesure = (l) => { t.lac = l; placer(t); const p = huit(corps).map((q) => ecran(objet.localToWorld(q))); if (base.pla) for (let i = 0; i < 24; i++) p.push(ecran(V3(Math.cos(i * .2618) * R * .93, Math.sin(i * .2618) * R * .93, 4))); if (dedans) p.push(...dedans.map((q) => ecran(emballage.localToWorld(q.clone())))); const b = boite(p); return [(b[0] + b[2]) / 2 - W / 2, (b[1] + b[3]) / 2 - H / 2, b[2] - b[0], b[3] - b[1]]; };
    const vues = etat.etape === "dessin" ? [base.lac, 0, ...(genre === "support" ? [-base.lac] : [])] : [base.lac]; for (let i = 0; i < 5; i++) t.D = borne(t.D * Math.max(...vues.map(mesure).map((q) => Math.max(q[2] / rw, q[3] / rh))) * 1.04, 60, 3600); const m = mesure(base.lac);
    for (const k in base) if (k !== "lac") c[k] = base[k]; Object.assign(c, { D: t.D, bx: m[0], by: m[1], rx: (cad.x + cad.w / 2 - .5) * W, ry: (cad.y + cad.h / 2 - .5) * H }); etat.demi = [m[2] / 2, m[3] / 2]; if (etat.premier) { c.lac = base.lac; Object.assign(v, c); } if (etat.vise) viser(etat.vise); borner(); reveiller();
  }
  const ZMIN = Math.log(.7), ZMAX = Math.log(7);
  /** Jusqu'où la vue peut glisser : à sa taille normale, l'objet reste entier à l'écran ; agrandi, il en couvre toujours le milieu. */
  function limites() { const z = Math.exp(c.lz), co = Math.abs(Math.cos(c.rol)), si = Math.abs(Math.sin(c.rol)), [a, b] = etat.demi, un = (l, t, r0) => borne(t / 2 - Math.abs(r0) - l, l * borne(z - 1, 0, .95), l); return [un(z * (a * co + b * si), etat.W, c.rx), un(z * (a * si + b * co), etat.H, c.ry)]; }
  function retenu(x, y) { const [A, B] = limites(), z = Math.exp(c.lz) * .95, co = Math.cos(c.rol), si = Math.sin(c.rol); x = borne(x, -A, A); y = borne(y, -B, B); const u = borne(co * x + si * y, -z * etat.demi[0], z * etat.demi[0]), w = borne(co * y - si * x, -z * etat.demi[1], z * etat.demi[1]); return [co * u - si * w, si * u + co * w]; }
  function borner() { c.lz = borne(c.lz, ZMIN, ZMAX); [c.px, c.py] = retenu(c.px, c.py); incliner(); }
  function incliner() { c.pit = c.pose < .5 ? borne(c.pit, -66 * RAD, 66 * RAD) : borne(c.pit, 3 * RAD - c.el, 88 * RAD - c.el); }

  /* ---------- images : seulement quand quelque chose bouge ---------- */
  const DPR = Math.min(devicePixelRatio || 1, 2); let dpr = DPR, dprPose = 0, rid = 0, avant = 0, visible = true, cache = false, images = 0, perdu = false, parti = false, compte = { n: 0, t: 0 };
  function reveiller() { if (!rid && etat.pret && visible && !cache && !perdu && !document.hidden && vive()) rid = requestAnimationFrame(tourner); }
  function finesse(x) { if (x !== dprPose) { dprPose = x; r.setPixelRatio(x); r.setSize(etat.W, etat.H, false); } }
  function rendre() { images++; r.render(scene, cam); }
  function taille() {
    const b = parent.getBoundingClientRect(), W = Math.round(b.width), H = Math.round(b.height); if (W < 2 || H < 2 || (W === etat.W && H === etat.H)) return; etat.W = W; etat.H = H; dprPose = 0; cadrage(); if (!etat.pret || perdu || !vive()) return;
    for (const k of ["D", "rx", "ry", "bx", "by", "px", "py"]) v[k] = c[k]; finesse(dpr); placer(v, etat.entree); rendre(); reveiller();   // dessiné tout de suite : pas d'image blanche ni étirée
  }
  function avancer(dt) {
    let b = false;
    if (elan) { for (const [i, k] of [[0, "lac"], [1, "pit"]]) { c[k] += elan[i] * dt; elan[i] *= Math.exp(-dt * 5.5); } incliner(); v.lac = c.lac; v.pit = c.pit; b = true; if (Math.hypot(...elan) < .06) elan = null; }
    for (const n of CLES) { const d = c[n] - v[n]; if (!d) continue; if (Math.abs(d) < (ASSEZ[n] || .0006)) v[n] = c[n]; else v[n] += d * (1 - Math.exp(-dt * (n === "pla" && !c.pla ? 34 : etat.doux && (n === "lac" || n === "pit" || n === "fl") ? 8 : DOUX[n] || 13))); b = true; }
    if (etat.entree < 1) { etat.entree = Math.min(1, etat.entree + dt / .4); b = true; }
    for (const o of couches.values()) if (o.t < 1) { o.t = Math.min(1, o.t + dt / .42); avancerRelief(o); b = true; }
    if (aTeindre) { aTeindre = false; for (const n of ["fond", "accent"]) { const a = teinte[n], z = but[n]; if (Math.abs(a.r - z.r) + Math.abs(a.g - z.g) + Math.abs(a.b - z.b) < .004) a.copy(z); else { a.lerp(z, 1 - Math.exp(-dt * 11)); aTeindre = b = true; } } for (const o of filaments()) if (unie(o)) o.material.color.copy(teinte[o.userData.coul]); }
    if (fab && fab.avancer(dt)) b = true; return b;
  }
  function tourner(t) {
    rid = 0; if (!vive() || perdu) return; const reel = avant ? (t - avant) / 1000 : 0, b = avancer(avant ? Math.min(.05, reel) : 1 / 60); avant = t; placer(v, etat.entree); finesse(b || doigts.size ? dpr : DPR); rendre(); dire();
    if (b && reel && reel < .5) { compte.n++; compte.t += reel; if (compte.n === 30) { const m = compte.t / 30; compte = { n: 0, t: 0 }; if (m > .03 && dpr > 1) dpr = Math.max(1, dpr * .75); else if (m > .11) { S.abandon("appareil trop lent"); return; } } }   // en mouvement on allège, à l'arrêt on rend toute la finesse
    if (b) reveiller(); else { avant = 0; etat.doux = false; }
  }
  async function demarrer() {
    if (parti) return; parti = true; taille(); try { placer(v); finesse(dpr); await r.compileAsync(scene, cam); if (perdu || !vive()) return; taille(); placer(v); rendre(); etat.premier = false; etat.pret = true; S.pret(); dire(); reveiller(); } catch { S.abandon("erreur 3D"); }
  }
  toile.addEventListener("webglcontextlost", (e) => { e.preventDefault(); perdu = true; cancelAnimationFrame(rid); rid = 0; S.abandon("carte graphique interrompue"); });
  new IntersectionObserver((e) => { visible = e[e.length - 1].isIntersecting; avant = 0; reveiller(); }).observe(parent); document.addEventListener("visibilitychange", () => { avant = 0; reveiller(); }); new ResizeObserver(taille).observe(parent);

  /* ---------- ce que la page écoute ---------- */
  let choix = () => {}, vue = () => {}, dernier = ""; const visibleFace = () => (Math.cos(c.lac + c.fl) >= 0 ? "recto" : "verso");
  /** bouge : la vue n'est plus la vue normale (la page peut montrer « Recentrer »). */
  function dire() { if (!base) return; const m = { bouge: !!etat.vise || Math.abs(c.lz) > .02 || Math.abs(c.pit) > .03 || Math.abs(c.rol) > .02 || Math.hypot(c.px, c.py) > 3 || Math.abs(Math.sin((c.lac - base.lac) / 2)) > .02, zoom: Math.round(Math.exp(c.lz) * 100) / 100, face: visibleFace() }, t = JSON.stringify(m); if (t !== dernier) { dernier = t; vue(m); } }

  /* ---------- viser, retourner, agrandir ---------- */
  function viser(id) {
    if (!vive() || !base) return; if (!id) { normale(); reveiller(); return; } const autre = etat.face === "recto" ? "verso" : "recto", f = [etat.face, autre].find((k) => plans[k] && plans[k].zones.some((q) => q.id === id)); if (!f) return; const z = plans[f].zones.find((q) => q.id === id), { cad, W, H } = etat;
    etat.face = f; elan = null; etat.vise = id; c.sou = c.svl = c.rol = c.lac = 0; c.fl = f === "verso" ? Math.PI : 0; v.lac = tours(v.lac, 0); v.rol = tours(v.rol, 0); c.pit = (c.pose < .5 ? 90 * RAD - c.til : (genre === "presentoir" ? (f === "verso" ? 3 : PRES.angle) : 86) * RAD) - c.el; incliner();
    placer({ ...c, lz: 0, px: 0, py: 0 }); const ou = f === "recto" ? face : dos, q = boite([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => ecran(ou.localToWorld(V3(z.x + i * z.w / 2, z.y + j * z.h / 2, 0)))));
    const k = borne(Math.min(.84 * cad.w * W / (q[2] - q[0]), .46 * cad.h * H / (q[3] - q[1])), 1, 5); c.lz = Math.log(k); c.px = k * ((cad.x + cad.w / 2) * W - (q[0] + q[2]) / 2); c.py = k * ((cad.y + cad.h / 2) * H - (q[1] + q[3]) / 2); borner(); placer(v, etat.entree); reveiller();
  }
  /** Zoom autour d'un point de la toile (par défaut : le milieu de la place libre). */
  function zoomer(f, x = etat.W / 2 + c.rx, y = etat.H / 2 + c.ry) { if (!(f > 0)) return; etat.vise = null; const a = c.lz; c.lz = borne(c.lz + Math.log(f), ZMIN, ZMAX); const k = Math.exp(c.lz - a), mx = x - etat.W / 2 - c.rx, my = y - etat.H / 2 - c.ry; c.px = mx - k * (mx - c.px); c.py = my - k * (my - c.py); borner(); reveiller(); }
  let minuterie = 0;
  function cacher(oui) { if (!!oui === !!toile.dataset.cachee) return; clearTimeout(minuterie); const s = toile.style; s.transition = "opacity .3s, visibility 0s linear " + (oui ? ".3s" : "0s"); s.opacity = oui ? "0" : ""; s.visibility = oui ? "hidden" : ""; if (oui) { toile.dataset.cachee = "1"; minuterie = setTimeout(() => { cache = true; }, 320); } else { delete toile.dataset.cachee; cache = false; avant = 0; reveiller(); } }
  function montrerFace(f) { if (!base) return; etat.face = f; normale(); reveiller(); }

  /* ---------- toucher ---------- */
  const ray = new T.Raycaster(), sv = new T.Vector2(), plan = new T.Plane(), pt = V3();
  /** Élément sous le doigt : celui qu'on touche, sinon le plus proche à portée de doigt (46 px au moins). */
  function sous(x, y, large = true) {
    const b = toile.getBoundingClientRect(); placer(v, etat.entree); sv.set((x - b.left) / etat.W * 2 - 1, 1 - (y - b.top) / etat.H * 2); ray.setFromCamera(sv, cam); const h = ray.intersectObjects(tour.visible ? [...PLAQUE, tour, pied] : PLAQUE, false)[0];
    const f = face.getWorldDirection(pt).dot(ray.ray.direction) < 0 ? "recto" : "verso", g = f === "recto" ? face : dos, rien = h ? ["fond", f] : null; if (!plans[f] || (h && (h.object === tour || h.object === pied))) return rien;
    g.getWorldPosition(pt); plan.setFromNormalAndCoplanarPoint(g.getWorldDirection(V3()), pt); if (!ray.ray.intersectPlane(plan, pt)) return rien; const l = g.worldToLocal(pt.clone()), px = (d) => ecran(g.localToWorld(l.clone().add(d))), o = px(V3()), sx = Math.hypot(...px(X).map((q, i) => q - o[i])), sy = Math.hypot(...px(Y).map((q, i) => q - o[i])); let dedans = null, pres = null, decor = null;
    for (const z of plans[f].zones) { if (z.id === "fond") continue; const ex = Math.max(0, Math.abs(l.x - z.x) - z.w / 2) * sx, ey = Math.max(0, Math.abs(l.y - z.y) - z.h / 2) * sy, s = z.w * z.h; if (z.id === "decor") { if (!ex && !ey) decor = z; } else if (!ex && !ey) { if (!dedans || s < dedans.s) dedans = { z, s }; } else if (large && ex <= Math.max(5, 23 - z.w * sx / 2) && ey <= Math.max(5, 23 - z.h * sy / 2) && (!pres || ex + ey < pres.s)) pres = { z, s: ex + ey }; }
    const z = (dedans || pres || {}).z || (h && decor); return z ? [z.id, f] : rien;
  }
  const doigts = new Map(); let geste = null, touche = null; toile.style.cursor = "grab"; toile.style.touchAction = "pan-y pinch-zoom"; if (!toile.hasAttribute("tabindex")) toile.tabIndex = 0;
  const deux = () => { const [a, b] = [...doigts.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(12, Math.hypot(a.x - b.x, a.y - b.y)), a: Math.atan2(b.y - a.y, b.x - a.x) }; };
  toile.addEventListener("pointerdown", (e) => {
    if (!etat.pret || !vive() || e.button > 1) return; doigts.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { toile.setPointerCapture(e.pointerId); } catch { /* doigt déjà levé */ } const s = e.pointerType === "mouse"; elan = null; c.sou = c.svl = 0; for (const k of ["lac", "pit", "lz", "rol", "px", "py"]) if (doigts.size > 1 || !etat.vise) c[k] = v[k];   // le doigt arrête tout mouvement
    if (doigts.size === 1) geste = { x0: e.clientX, y0: e.clientY, t0: e.timeStamp, seuil: s ? 5 : 9, souris: s, glisse: e.button === 1 || e.shiftKey, h: [] }; else if (doigts.size === 2 && etat.plein) geste = { p: deux(), tw: 0 };
  });
  toile.addEventListener("pointermove", (e) => {
    const d = doigts.get(e.pointerId); if (!d) { if (e.pointerType === "mouse" && etat.pret && vive()) survoler(e); return; } const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY; if (!geste) return;
    if (geste.p) {
      if (doigts.size < 2) return; etat.vise = null; const n = deux(), p = geste.p, b = toile.getBoundingClientRect(), cx = b.left + etat.W / 2 + c.rx, cy = b.top + etat.H / 2 + c.ry; let th = tours(n.a - p.a, 0), k = n.d / p.d; geste.tw += th; if (!geste.vire) { geste.vire = Math.abs(geste.tw) > .16; th = 0; }   // une légère torsion involontaire ne tourne rien
      const l = c.lz + Math.log(k); if (l > ZMAX || l < ZMIN) k **= .25; const co = Math.cos(th), si = Math.sin(th), mx = p.x - cx - c.px, my = p.y - cy - c.py;   // au bord, la vue résiste puis revient
      c.lz += Math.log(k); c.rol += th; const px = n.x - cx - k * (co * mx - si * my), py = n.y - cy - k * (si * mx + co * my), [A, B] = retenu(px, py); c.px = A + (px - A) * .3; c.py = B + (py - B) * .3; for (const s of ["lz", "rol", "px", "py"]) v[s] = c[s]; geste.p = n; reveiller(); return;
    }
    if (doigts.size > 1) return; if (!geste.tire) { if (Math.hypot(e.clientX - geste.x0, e.clientY - geste.y0) < geste.seuil) return; geste.tire = true; toile.style.cursor = "grabbing"; etat.vise = null; return; }
    if (geste.glisse) { c.px += dx; c.py += dy; borner(); v.px = c.px; v.py = c.py; } else { const s = .0105 / Math.max(1, Math.exp(c.lz) ** .6), co = Math.cos(c.rol), si = Math.sin(c.rol), ax = (co * dx + si * dy) * s, ay = etat.plein || geste.souris ? (co * dy - si * dx) * s * .8 : 0; c.lac += ax; c.pit += ay; incliner(); v.lac = c.lac; v.pit = c.pit; geste.h.push([e.timeStamp, ax, ay]); while (e.timeStamp - geste.h[0][0] > 90) geste.h.shift(); }
    reveiller();
  });
  function lever(e, annule) {
    if (!doigts.delete(e.pointerId)) return; const g = geste; reveiller(); if (doigts.size) { const [d] = doigts.values(); if (g && g.p) borner(); geste = { x0: d.x, y0: d.y, t0: -1e9, seuil: 9, h: [], suite: true }; return; } geste = null; toile.style.cursor = "grab"; if (!etat.plein && !etat.vise && !g?.tire) redresser(); if (!g) return;   // un toucher arrête le retour en cours : il reprend
    if (g.p || g.suite) { if (Math.abs(tours(c.rol, 0)) < 12 * RAD) { v.rol = tours(v.rol, 0); c.rol = 0; } borner(); }
    if (g.tire) { const n = g.h.length; if (!annule && n > 1 && e.timeStamp - g.h[n - 1][0] < 60) { const t = Math.max(.016, (e.timeStamp - g.h[0][0]) / 1000), s = (i) => g.h.reduce((a, q) => a + q[i], 0) / t; elan = [borne(s(1), -7, 7), borne(s(2), -5, 5)]; if (Math.hypot(...elan) < .4) elan = null; } if (!etat.plein) redresser(); return; }
    if (!annule && !g.p && !g.suite && e.timeStamp - g.t0 < 500) toucher(e);
  }
  toile.addEventListener("pointerup", (e) => lever(e, false)); toile.addEventListener("pointercancel", (e) => lever(e, true));
  function toucher(e) {
    if (fab?.actif()) return;
    const z = sous(e.clientX, e.clientY), d = touche, t = e.timeStamp;
    if (d && t - d.t < 340 && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 34) { touche = null; if (d.loin) montrerFace(etat.face); else if (d.z && d.z[0] !== "fond" && d.z[0] !== "decor") { etat.face = d.z[1]; viser(d.z[0]); } else { const b = toile.getBoundingClientRect(); zoomer(2.2, e.clientX - b.left, e.clientY - b.top); } return; }
    touche = { t, x: e.clientX, y: e.clientY, z, loin: c.lz > .2 }; if (z && etat.etape === "dessin") choix(z[0], z[1]);   // on répond tout de suite, sans attendre un éventuel second toucher
  }
  /** Souris : l'élément survolé montre ses coins, l'objet suit à peine le regard. */
  function survoler(e) {
    const z = etat.etape === "dessin" && !fab?.actif() ? sous(e.clientX, e.clientY, false) : null, id = z ? z[0] : null; toile.style.cursor = id ? "pointer" : "grab"; if (id !== survol) { survol = id; allumer(); reveiller(); }
    if (!etat.plein && !etat.vise) { const b = toile.getBoundingClientRect(); c.sou = ((e.clientX - b.left) / b.width - .5) * .14; c.svl = ((e.clientY - b.top) / b.height - .5) * .07; reveiller(); }
  }
  toile.addEventListener("pointerleave", () => { if (doigts.size) return; c.sou = c.svl = 0; if (survol) { survol = null; allumer(); } reveiller(); });
  // molette et pavé tactile : seulement en plein écran ; sinon la page défile et le zoom d'accessibilité reste à la personne
  toile.addEventListener("wheel", (e) => {
    if (!etat.plein || !etat.pret) return; e.preventDefault(); const b = toile.getBoundingClientRect(), cran = e.deltaMode || (!e.deltaX && Math.abs(e.wheelDeltaY || 0) >= 120 && e.wheelDeltaY % 120 === 0), dy = e.deltaY * (e.deltaMode ? 33 : 1);
    if (e.ctrlKey || cran) zoomer(Math.exp(-borne(dy, -160, 160) * (cran ? .0022 : .011)), e.clientX - b.left, e.clientY - b.top); else { etat.vise = null; c.px -= e.deltaX; c.py -= e.deltaY; borner(); reveiller(); }
  }, { passive: false });
  for (const n of ["touchstart", "touchmove", "gesturestart", "gesturechange"]) toile.addEventListener(n, (e) => { if (etat.plein && e.cancelable) e.preventDefault(); }, { passive: false });   // Safari : ni zoom de page, ni retour, ni rafraîchissement
  addEventListener("keyup", (e) => { if (!etat.plein && !etat.vise && document.activeElement === toile && /^Arrow(Left|Right)$/.test(e.key)) redresser(); });
  addEventListener("keydown", (e) => {
    const a = document.activeElement; if (!etat.pret || !vive() || e.ctrlKey || e.metaKey || e.altKey || (a !== toile && !(etat.plein && (!a || a === document.body)))) return; const f = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (f) { if (!etat.plein && f[1]) return; etat.vise = null; if (e.shiftKey) { c.px += f[0] * 48; c.py += f[1] * 48; } else { c.lac += f[0] * .26; c.pit += f[1] * .2; } borner(); } else if (e.key === "+" || e.key === "=") zoomer(1.3); else if (e.key === "-") zoomer(1 / 1.3); else if (e.key === "0" || e.key === "Home") normale(); else return; e.preventDefault(); reveiller();
  });

  return {
    montrer, viser, zoom: (f) => zoomer(f),
    etape(nom) { if (nom !== "photos") cacher(false); if (!vive() || nom === etat.etape) return; const sans = !v.pk; etat.etape = nom; etat.face = "recto"; allumer(); if (!cleObjet) return; base = reglages(nom); normale(); cadrage(); if (base.pk && sans && etat.pret) v.gl = 0; reveiller(); },
    cadrer(q) { if (["x", "y", "w", "h"].some((k) => k in q && Math.abs(q[k] - etat.cad[k]) > .001)) { etat.cad = { ...etat.cad, ...q }; cadrage(); } },
    face(f) { if (vive() && (f !== etat.face || visibleFace() !== f)) montrerFace(f); },
    plein(oui) { etat.plein = !!oui; toile.style.touchAction = oui ? "none" : "pan-y pinch-zoom"; doigts.clear(); geste = null; if (base && !oui) normale(); taille(); reveiller(); },
    recentrer() { montrerFace(visibleFace()); }, retourner() { montrerFace(visibleFace() === "recto" ? "verso" : "recto"); },
    /** Toile effacée en fondu (étape photos : la photo exacte prend la place), puis plus aucune image. cacher(false) la ramène. */
    cacher,
    surChoix(f) { choix = f; }, surVue(f) { vue = f; dernier = ""; if (etat.pret) dire(); },
    eclairer(id) { if (id !== eclaire) { eclaire = id; allumer(); reveiller(); } }, reperes(oui) { if (!!oui !== reperesOn) { reperesOn = !!oui; allumer(); reveiller(); } },
    /** L'objet seul, fond transparent, vu comme à l'étape du dessin. */
    image(large = 1000) {
      if (!etat.pret || perdu || !vive()) return ""; fab?.ranger(); const av = { e: { ...etat }, v: { ...v }, c: { ...c }, elan }; for (const o of couches.values()) { o.t = 1; avancerRelief(o); } for (const t of [...traits.values(), sol, halo]) t.visible = false;
      Object.assign(etat, { vise: null, etape: "dessin", face: "recto", W: large, H: Math.round(large * .75), cad: { x: .03, y: .03, w: .94, h: .94 } }); base = reglages("dessin"); normale(); cadrage(); r.setPixelRatio(1); r.setSize(etat.W, etat.H, false); placer(c); r.render(scene, cam); const d = toile.toDataURL("image/png");
      Object.assign(etat, av.e); Object.assign(v, av.v); Object.assign(c, av.c); elan = av.elan; base = reglages(etat.etape); for (const t of [...traits.values(), sol, halo]) t.visible = true; dprPose = 0; finesse(dpr); placer(v, etat.entree); rendre(); reveiller(); return d;
    },
    /** « Comment il est fait » : creer(outils) rend { vue, apres, avancer, ranger, actif } (voir fabrication.js). */
    brancher(creer) { fab = creer({ T, scene, lum, Tas, maille, rentrer, ranger, croiser, PLAQUE, face, dos, dessous, autour, objet, tour, pied, couches, extra, etat, c, habiller, placer, ecran, huit, lire, allumer, reveiller, base: () => base, corps: () => corps, genre: () => genre, posFace: () => ancre, chauffer: (g) => r.compileAsync(g, cam, scene).catch(() => {}) }); },
    mesure: () => ({ images, dpr: dprPose, vue: { ...c }, limites: limites(), demi: etat.demi, triangles: r.info.render.triangles }),   // pour les essais
  };
}
