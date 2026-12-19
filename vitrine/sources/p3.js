import { verso } from "./p3-carte.js";
import { T, filament, piece, puce, studio, soleil, moteur, rectangle, jalons, lisse, borne, mix } from "./commun.js";

(async () => {
  const toile = document.getElementById("toile"), etroit = matchMedia("(max-width:820px),(orientation:portrait)"), M = moteur(toile, { exposition: 1.04, etroit }), { scene, cam, r } = M, K = window.SHW.carte;
  scene.environment = studio(r, "#9a9a9c", [[[-60, -20, 55], [60, 50], "#ffffff", 4.5], [[62, -30, 18], [12, 90], "#ffffff", 9], [[0, 60, 30], [120, 30], "#ffffff", 3], [[0, -50, 65], [70, 8], "#ffffff", 7]]);
  scene.environmentIntensity = .72; const l = soleil("#fffaf2", 2.2, [-120, -120, 230], 110, 6); scene.add(l);
  const sol = new T.Mesh(new T.PlaneGeometry(2000, 2000), new T.ShadowMaterial({ opacity: .2 })); sol.receiveShadow = true; scene.add(sol);

  const plaque = (h, z, w, d, ray, trou, biseau = 0) => { const s = rectangle(w - 2 * biseau, d - 2 * biseau, ray - biseau); if (trou) { const t = new T.Path(); t.absarc(0, 0, 12.8, 0, Math.PI * 2, true); s.holes.push(t); }
    const g = new T.ExtrudeGeometry(s, { depth: h - (biseau || 0), bevelEnabled: !!biseau, bevelSize: biseau, bevelThickness: biseau, bevelSegments: 2, curveSegments: 24 }); g.translate(0, 0, z + (biseau ? 0 : 0)); if (biseau) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) < z) p.setZ(i, z); } return g; };
  const mF = filament("#efe6d2"), mA = filament("#6d1f2c"), carte = new T.Group(), bas = new T.Group(), milieu = new T.Group(), haut = new T.Group(); carte.add(bas, milieu, haut); scene.add(carte);
  bas.add(piece(plaque(1, 0, 85, 55, 3), mF)); milieu.add(piece(plaque(.4, 1, 85, 55, 3, true), mF)); haut.add(piece(plaque(.4, 1.4, 85, 55, 3), mF), piece(plaque(.2, 1.8, 85, 55, 3, false, .18), mF));
  const nfc = puce(); scene.add(nfc); carte.add(nfc);
  const cadre = rectangle(80.1, 50.1, 1.9), tr = new T.Path(rectangle(78.3, 48.3, 1.2).getPoints(12).reverse()); cadre.holes.push(tr);
  const EP = .4, relief = (s) => { const g = new T.ExtrudeGeometry(s, { depth: EP, bevelEnabled: false, curveSegments: 7 }); g.translate(0, 0, 2); return g; };
  haut.add(piece(relief(cadre), mA)); const decor = piece(new T.BufferGeometry(), mA); haut.add(decor);

  const formes = (lignes) => { const S = []; for (const t of lignes) { const sp = new T.ShapePath(); for (const c of t) for (const q of c) { if (q[0] === "M") sp.moveTo(q[1], q[2]); else if (q[0] === "L") sp.lineTo(q[1], q[2]); else if (q[0] === "Q") sp.quadraticCurveTo(...q.slice(1)); else sp.bezierCurveTo(...q.slice(1)); } S.push(...sp.toShapes(false)); } return S; };
  // le verso : les ondes et l'appel, dans la seconde couleur
  const gd = []; for (const R of [3, 6, 9, 12]) { const s = new T.Shape(); s.absarc(-6, 7, R + .9, -.85, .85); s.absarc(-6, 7, R - .9, .85, -.85, true); gd.push(s); } const gv = new T.ExtrudeGeometry([...gd, ...formes(verso())], { depth: .06, bevelEnabled: false, curveSegments: 16 }); gv.rotateY(Math.PI); gv.translate(0, 0, .01); bas.add(piece(gv, mA));
  const onde = [0, 1, 2].map(() => { const m = new T.Mesh(new T.RingGeometry(.95, 1, 80), new T.MeshBasicMaterial({ transparent: true, opacity: 0, side: T.DoubleSide, depthTest: false, toneMapped: false, color: "#ff8a45" })); m.position.z = 3; m.renderOrder = 5; carte.add(m); return m; }); let tOnde = 9;
  let dosV = 0, dosC = 0, pir = 0; window.SHW.dos = (r) => { dosC = r ? Math.PI : 0; }; window.SHW.pirouette = () => { pir = Math.PI * 2; }; window.SHW.onde = () => { tOnde = 0; };
  function refaire() {
    const k = K.composer(), S = [];
    S.push(...formes(k.textes));
    for (const g of k.picto) { const s = new T.Shape(g[0].map((p) => new T.Vector2(...p))); for (const t of g.slice(1)) s.holes.push(new T.Path(t.map((p) => new T.Vector2(...p)))); S.push(s); }
    decor.geometry.dispose(); decor.geometry = S.length ? relief(S) : new T.BufferGeometry(); decor.visible = !!S.length; saut = 1;
  }
  let saut = 0; const cf = new T.Color(), ca = new T.Color(), FIN = { unie: [0, .52], mate: [0, .78], soie: [.36, .36] };
  function teintes() { const [f, a] = K.couleurs(); cf.set(f.hex); ca.set(a.hex); for (const [m, c] of [[mF, f], [mA, a]]) [m.metalness, m.roughness] = FIN[c.fin]; }
  window.SHW.refaire = () => { refaire(); teintes(); }; refaire(); teintes(); mF.color.copy(cf); mA.color.copy(ca);

  const etapes = ["fiche", "relief", "coeur"].map((i) => document.getElementById(i)), pose = window.SHW_POSE;
  const cible = () => { const ht = etroit.matches ? innerHeight * .4 : 0; let p = 0; for (let i = 1; i < 3; i++) { const b = etapes[i].getBoundingClientRect(); p = Math.max(p, b.top <= ht ? i : b.top < innerHeight ? i - (b.top - ht) / (innerHeight - ht) : 0); } return Math.min(2, p); };
  let p = pose !== undefined ? +pose : cible(), tx = 0, ty = 0, X = 0, Y = 0, tenu = null, tour = 0, vTour = 0;
  addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") { tx = e.clientX / innerWidth - .5; ty = e.clientY / innerHeight - .5; } if (tenu !== null) { vTour = (e.clientX - tenu) * .01; tour += vTour; tenu = e.clientX; } });
  const ray = new T.Raycaster(), sv = new T.Vector2(), inv = new T.Matrix4(); let d0 = null;
  const zone = (e) => { if (p > .12) return null; const b = toile.getBoundingClientRect(); sv.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); ray.setFromCamera(sv, cam); const h = ray.intersectObject(haut.children[0], false)[0] || ray.intersectObject(bas.children[0], false)[0]; if (!h) return null; if (Math.abs(dosV) > 1.5) return "fond"; const q = h.point.clone().applyMatrix4(inv.copy(carte.matrixWorld).invert()); return Math.abs(q.x) > 38 || Math.abs(q.y) > 23.5 ? "fond" : q.y > 8.5 ? (Math.abs(q.x) < 9 ? "picto" : "fond") : q.y > -4.5 ? "nom" : q.y > -13 ? "l2" : "l3"; };
  toile.addEventListener("pointerdown", (e) => { tenu = e.clientX; d0 = [e.clientX, e.clientY]; toile.style.cursor = "grabbing"; });
  toile.addEventListener("pointermove", (e) => { if (tenu === null) toile.style.cursor = zone(e) ? "pointer" : ""; });
  toile.addEventListener("pointerup", (e) => { if (d0 && Math.hypot(e.clientX - d0[0], e.clientY - d0[1]) < 6) { const z = zone(e); if (z) window.SHW.zone(z); } d0 = null; }); for (const k of ["pointerup", "pointercancel"]) addEventListener(k, () => { tenu = null; toile.style.cursor = ""; });

  // [azimut, hauteur, distance, viseX, viseY, viseZ] + inclinaison de la carte ; large puis téléphone
  const LG = [[0, [0, 12, 300, 0, 0, 30]], [1, [-28, 32, 195, 0, 0, 2]], [2, [-28, 27, 335, 0, 0, 46]]], TL = [[0, [0, 12, 205, 0, 0, 31]], [1, [-20, 38, 205, 0, 0, 2]], [2, [-26, 24, 290, 0, 0, 44]]];
  const cad = [[0, [-.245, 0]], [1, [.19, .02]], [2, [.2, 0]]], cadT = [[0, [0, 0]], [1, [0, 0]], [2, [0, 0]]], v = new T.Vector3();
  await M.boucle((dt, t) => {
    const vif = pose === undefined; if (vif) p += (cible() - p) * (1 - Math.exp(-dt * 7)); X += (tx - X) * .06; Y += (ty - Y) * .06; if (tenu === null) { vTour *= .94; tour += vTour; tour *= .982; }
    saut *= Math.exp(-dt * 7); dosV += (dosC - dosV) * (1 - Math.exp(-dt * 6)); pir *= Math.exp(-dt * 4.2); tOnde += dt;
    onde.forEach((m, i) => { const f = tOnde * 1.1 - i * .22; m.visible = f > 0 && f < 1; m.scale.setScalar(6 + Math.max(0, f) * 52); m.material.opacity = 1 - f; }); const L = 1 - lisse(.15, .85, p), o = lisse(1.25, 1.95, p);
    carte.rotation.set(L * 1.33 + (vif ? Y * .16 * L : 0), 0, (vif ? (X * .5 + Math.sin(t * .7) * .07) * L : 0) - .16 * L + (tour + dosV + pir) * L, "ZXY"); carte.position.z = L * 33 + o * 14 + (vif ? Math.sin(t * 1.1) * .8 * L : 0);
    bas.position.z = -o * 12; milieu.position.z = o * 3; nfc.position.z = 1.19 + o * 21; nfc.rotation.z = o * .6; haut.position.z = o * 52; decor.scale.z = 1; decor.position.z = saut * 2.4;
    const k = vif ? 1 - Math.exp(-dt * 9) : 1; mF.color.lerp(cf, k); mA.color.lerp(ca, k); sol.material.opacity = .2 - .06 * L;
    const [az, el, di0, x, y, z] = jalons(M.portrait ? TL : LG, p), di = di0 * (M.portrait ? 1 : M.recul * mix(1, Math.max(1, 1.12 * M.recul), lisse(.3, 1, p) * (1 - lisse(1.2, 1.9, p)))), A = az * Math.PI / 180, E = el * Math.PI / 180; v.set(x, y, z);
    cam.position.set(x + Math.sin(A) * Math.cos(E) * di, y - Math.cos(A) * Math.cos(E) * di, z + Math.sin(E) * di); cam.lookAt(v); M.cadrer(...jalons(M.portrait ? cadT : cad, p));
  });
})();
