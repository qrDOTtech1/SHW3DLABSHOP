// La pièce cassée, puis sa remplaçante imprimée couche par couche. Le curseur (0 à 1) pilote tout.
import { T, filament, piece, studio, soleil, moteur, coupeLibre, lisse, mix } from "./commun.js";

export function roue(dents, r0, r1, trou, casse = []) {
  const s = new T.Shape(), pas = Math.PI * 2 / dents, pts = [];
  for (let i = 0; i < dents; i++) { const a = i * pas, R = casse.includes(i) ? r0 - 1.2 - (i % 2) * .9 : r1; if (casse.includes(i)) { pts.push([r0 - .4, a - pas * .3], [R, a - pas * .1], [R + .7, a + pas * .14], [r0 - .6, a + pas * .3]); continue; } pts.push([r0, a - pas * .31], [R, a - pas * .17], [R, a + pas * .17], [r0, a + pas * .31]); }
  pts.forEach(([r, a], k) => s[k ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r)); s.closePath();
  const t = new T.Path(); t.absarc(0, 0, trou, 0, Math.PI * 2, true); s.holes.push(t);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + .3, p = new T.Path(); p.absarc(Math.cos(a) * 12, Math.sin(a) * 12, 3.6, 0, Math.PI * 2, true); s.holes.push(p); }
  return new T.ExtrudeGeometry(s, { depth: 8, bevelEnabled: false, curveSegments: 32 });
}
export async function atelier(S) {
  const M = moteur(document.getElementById("toile"), { exposition: 1.05, S }), { scene, cam, r } = M, cur = document.getElementById("curseur");
  scene.environment = studio(r, "#4a4642", [[[-60, -30, 55], [60, 46], "#fff3e4", 5], [[60, -30, 20], [12, 90], "#ffffff", 8], [[0, 60, 30], [120, 20], "#ffb27a", 3]]); scene.environmentIntensity = .7;
  scene.add(soleil("#fff6ea", 2.2, [-110, -100, 220], 110, 6)); const sol = new T.Mesh(new T.PlaneGeometry(2000, 2000), new T.ShadowMaterial({ opacity: .34 })); sol.receiveShadow = true; scene.add(sol);
  const vieux = new T.Group(); vieux.add(piece(roue(18, 19, 23.5, 5, [2, 3, 4]), filament("#8a8d91"))); scene.add(vieux);
  const coupe = coupeLibre(); coupe.uCoupe.value = 1; const neuf = new T.Group(); neuf.add(piece(roue(18, 19, 23.5, 5), filament("#ff6410", "unie", coupe))); scene.add(neuf);
  const eclats = [0, 1, 2].map((i) => { const s = new T.Shape(); s.moveTo(-1.5, -2); s.lineTo(1.6, -1.6); s.lineTo(1, 2.2); s.lineTo(-1.1, 1.9); const m = piece(new T.ExtrudeGeometry(s, { depth: 3 + i, bevelEnabled: false }), filament("#8a8d91")); m.position.set(-1 + i * 6.4, -29 - (i % 2) * 4, 0); m.rotation.z = i * 1.3; vieux.add(m); return m; });
  let v = +cur.value, auto = true, t0 = 0; const stop = () => { auto = false; }; cur.addEventListener("pointerdown", stop); for (const k of ["keydown", "input", "focus"]) cur.addEventListener(k, stop);
  const dit = document.getElementById("stade");
  await M.boucle((dt, t) => {
    if (auto) { t0 += dt; cur.value = Math.min(1, Math.max(0, (t0 - 1) / 6)); if (t0 > 7.2) auto = false; }
    v += (+cur.value - v) * (1 - Math.exp(-dt * 8)); const h = Math.max(.02, lisse(.08, .78, v) * 8), n = Math.min(40, Math.ceil(h / .2)), fini = v > .79, pt = M.portrait || M.w < 520;
    coupe.uCoupe.value = fini ? 0 : 1; coupe.uHaut.value = fini ? 1e4 : n * .2; neuf.visible = v > .06; coupe.uDir.value.set(.7071, n % 2 ? .7071 : -.7071);
    const a = lisse(.8, 1, v), e = pt ? 25 : 29; vieux.position.set(mix(-e, -e * 1.35, a), mix(0, 16, a), 0); neuf.position.set(mix(e, 4, a), mix(0, -6, a), a * 8); neuf.rotation.set(a * .5, 0, a * t * .25); vieux.rotation.z = .5;
    const txt = v < .07 ? "La pièce est cassée." : fini ? "Refaite, à l'unité." : "Couche " + n + " sur 40"; if (dit.textContent !== txt) { dit.textContent = txt; cur.setAttribute("aria-valuetext", txt); }
    cam.position.set(0, -165 * M.recul * (pt ? 1.25 : 1), 118 * M.recul * (pt ? 1.25 : 1)); cam.lookAt(0, 0, 2); M.cadrer(0, 0);
  });
}
