import * as T from "three";
/** Carreleur : deux axes au cordeau, colle peignée rangée par rangée, carreaux qui écrasent les sillons, coupes au bord, plinthes, joints en diagonale, puis le bain. */
export const fond = "#7a3a2b";
export default function (o) {
  const { sc, rd, M, bt, cy, c01, et } = o, m = T.MathUtils.lerp; rd.localClippingEnabled = true;
  // Pièce et calepinage : 8 x 6 carreaux entiers centrés sur les axes, coupes égales de chaque côté (plus d'un demi-carreau)
  const W = 4.3, XG = -W / 2, ZF = -1.9, D = 3.3, ZC = ZF + D / 2, Y0 = -1.35, C = .42, J = .025, P = C + J, NX = 8, NZ = 6, EP = .045, HR = .05, HC = .024, BORD = .02;
  const cx = (W - NX * P + J) / 2 - J - BORD, cz = (D - NZ * P + J) / 2 - J - BORD, DESSUS = Y0 + HC + EP;
  const colX = [], colZ = []; for (const [t, n, c, o0] of [[colX, NX, cx, 0], [colZ, NZ, cz, ZC]]) { const a = o0 - (n * P - J) / 2; t.push([a - J - c / 2, c]); for (let i = 0; i < n; i++) t.push([a + C / 2 + i * P, C]); t.push([a + n * P + c / 2, c]); }

  // Textures dessinées ici
  let graine = 7; const al = () => (graine = (graine * 16807) % 2147483647) / 2147483647;
  const toile = (n, f, rep) => { const c = document.createElement("canvas"); c.width = c.height = n; f(c.getContext("2d"), n); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...rep); } return t; };
  const chape = toile(512, (x, n) => { x.fillStyle = "#a39c92"; x.fillRect(0, 0, n, n); for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${al() > .5 ? "255,250,240" : "60,52,46"},${al() * .1})`; const r = al() * al() * 26 + 1; x.beginPath(); x.ellipse(al() * n, al() * n, r, r * (.4 + al() * .6), al() * 3, 0, 7); x.fill(); } });
  const motif = toile(512, (x, n) => { x.fillStyle = "#efe5d1"; x.fillRect(0, 0, n, n); for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { for (const [r, c] of [[.44, "#2b5b78"], [.3, "#efe5d1"], [.15, "#cf6a45"]]) { x.fillStyle = c; x.beginPath(); x.arc(a * n, b * n, r * n, 0, 7); x.fill(); } }
    x.translate(n / 2, n / 2); x.fillStyle = "#2b5b78"; for (let k = 0; k < 4; k++) { x.rotate(Math.PI / 2); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(n * .09, -n * .13, 0, -n * .25); x.quadraticCurveTo(-n * .09, -n * .13, 0, 0); x.fill(); } x.fillStyle = "#e2a13b"; x.beginPath(); x.arc(0, 0, n * .05, 0, 7); x.fill(); });

  // Murs (la pièce est ouverte devant et au-dessus, comme une maquette)
  const mur = M("#e3bfa4", .92), tr = M("#f3e7d8", .9), HM = 2.75;
  bt(W + .28, HM, .14, mur, 0, Y0 + HM / 2 - .1, ZF - .07, .004); for (const s of [-1, 1]) { const b = bt(.14, HM, D, mur, s * (W / 2 + .07), Y0 + HM / 2 - .1, ZC, .004); b.castShadow = s < 0; }
  bt(W + .29, .02, .15, tr, 0, Y0 + HM - .09, ZF - .07, .004); for (const s of [-1, 1]) bt(.15, .02, D, tr, s * (W / 2 + .07), Y0 + HM - .09, ZC, .004).castShadow = false;
  const sol = new T.Mesh(new T.BoxGeometry(W + .28, .2, D), M("#ffffff", .95, 0, { map: chape })); sol.position.set(0, Y0 - .1, ZC); sol.receiveShadow = true; sc.add(sol); bt(W + .28, .22, .02, M("#8f877c", .95), 0, Y0 - .11, ZC + D / 2 - .005, .002).position.y = Y0 - .115;
  const ombre = new T.Mesh(new T.PlaneGeometry(30, 20), new T.ShadowMaterial({ opacity: .28 })); ombre.rotation.x = -Math.PI / 2; ombre.position.set(0, Y0 - .23, 0); ombre.receiveShadow = true; sc.add(ombre);
  // Arrivées d'eau en attente, là où viendront la baignoire et le meuble
  const cuivre = M("#b8693c", .35, 1), pvc = M("#b9bcbd", .6), laiton = M("#d0a045", .24, 1), attente = new T.Group(); sc.add(attente);
  for (const [x, y, r, mt] of [[.98, Y0 + .62, .022, cuivre], [1.22, Y0 + .62, .022, cuivre], [1.1, Y0 + .5, .045, pvc], [-.95, Y0 + 1.18, .022, cuivre]]) { const t = cy(r, r, .14, mt, x, y, ZF + .07, attente, 20); t.rotation.x = Math.PI / 2; const b = cy(r * 1.35, r * 1.35, .04, mt, x, y, ZF + .14, attente, 20); b.rotation.x = Math.PI / 2; }

  // Cordeau à tracer : le fil se tend, on le pince, il claque et laisse la poudre
  const bleu = M("#2f6fb0", .9), axes = [[W - .06, 0], [D - .06, 1]].map(([L, v]) => { const g = new T.Group(); g.position.set(0, Y0, ZC); g.rotation.y = v * Math.PI / 2; sc.add(g); const trait = new T.Mesh(new T.BoxGeometry(L, .002, .016), new T.MeshBasicMaterial({ color: "#2867ab" })); trait.position.y = .002; g.add(trait); const fil = [-1, 1].map((s) => { const p = new T.Group(); p.position.set(s * L / 2, .012, 0); const f = new T.Mesh(new T.CylinderGeometry(.007, .007, 1, 8), bleu); f.rotation.z = Math.PI / 2; f.position.x = -s * .5; f.castShadow = true; p.add(f); g.add(p); return p; }); return { trait, fil, L }; });

  // Carreaux : la découpe garde le bon morceau du motif (bord d'usine côté joint, coupe côté mur)
  const carreauM = M("#ffffff", .42, 0, { map: motif });
  const tuile = (w, d, ox, oz) => { const b = new T.BoxGeometry(w, EP, d, 1, 1, 1), p = b.attributes.position, u = b.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, (p.getX(i) + ox) / C + .5, .5 - (p.getZ(i) + oz) / C); return b; };
  const cel = []; colZ.forEach(([z, d], j) => colX.forEach(([x, w], i) => cel.push({ x, z, w, d, i, j, bord: i === 0 || j === 0 || i > NX || j > NZ })));
  const dec = (i, n, c) => (i === 0 ? (C - c) / 2 : i > n ? -(C - c) / 2 : 0), groupes = {}; for (const c of cel) { const k = [c.i === 0 ? 0 : c.i > NX ? 2 : 1, c.j === 0 ? 0 : c.j > NZ ? 2 : 1].join(); (groupes[k] ??= []).push(c); }
  for (const k in groupes) { const l = groupes[k], c = l[0], im = new T.InstancedMesh(tuile(c.w, c.d, dec(c.i, NX, cx), dec(c.j, NZ, cz)), carreauM, l.length); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; sc.add(im); l.forEach((c, n) => { c.im = im; c.n = n; }); }
  // Sillons : vraie section peignée, dix crêtes par rangée
  const NS = 10, fs = new T.Shape(); fs.moveTo(-.5, 0); for (let i = 0; i < NS; i++) { const a = -.5 + i / NS; for (const [x, y] of [[.0, .16], [.22, .16], [.32, .86], [.42, 1], [.6, 1], [.7, .86], [.8, .16]]) fs.lineTo(a + x / NS, y); } fs.lineTo(.5, .16); fs.lineTo(.5, 0); fs.closePath();
  const gs = new T.ExtrudeGeometry(fs, { depth: 1, bevelEnabled: false }); gs.rotateY(-Math.PI / 2); gs.translate(1, 0, 0);                         // x de 0 à 1, z de -0,5 à 0,5
  const colle = new T.InstancedMesh(gs, M("#d9d3c6", .85, 0, { side: 2 }), cel.length); colle.castShadow = colle.receiveShadow = true; colle.frustumCulled = false; sc.add(colle);
  // Croisillons
  const croix = [[.13, J * .84], [J * .84, .13]].map(([a, b]) => { const im = new T.InstancedMesh(new T.BoxGeometry(a, .075, b), M("#ff8a2a", .5), (NX + 1) * (NZ + 1)); im.castShadow = true; im.frustumCulled = false; sc.add(im); return im; });
  const noeuds = []; for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) noeuds.push({ i, j, x: colX[i][0] + colX[i][1] / 2 + J / 2, z: colZ[j][0] + colZ[j][1] / 2 + J / 2, bord: i === 0 || j === 0 || i === NX || j === NZ });

  // Truelle crantée (platoir) : dents au même pas que les sillons. Avance vers +x
  const platoir = new T.Group(); sc.add(platoir); const acier = M("#dfe4e6", .25, .9), bois = M("#a5652f", .55), fl = new T.Shape(); fl.moveTo(-.5 * P, .3); for (let i = 0; i < NS; i++) { const a = (-.5 + i / NS) * P, u = P / NS; fl.lineTo(a, .004); fl.lineTo(a + u * .24, .004); fl.lineTo(a + u * .3, HR); fl.lineTo(a + u * .72, HR); fl.lineTo(a + u * .78, .004); } fl.lineTo(.5 * P, .004); fl.lineTo(.5 * P, .3); fl.closePath();
  const lame = new T.Mesh(new T.ExtrudeGeometry(fl, { depth: .012, bevelEnabled: false }), acier); lame.rotation.y = Math.PI / 2; lame.castShadow = true; const incl = new T.Group(); incl.rotation.z = -.5; incl.add(lame); platoir.add(incl); const man = cy(.035, .035, .34, bois, .12, .22, 0, incl, 20); man.rotation.x = Math.PI / 2; for (const z of [-.11, .11]) bt(.12, .02, .03, acier, .06, .22, z, .005, incl);
  const tas = new T.Mesh(new T.SphereGeometry(1, 28, 16), colle.material); tas.castShadow = true; sc.add(tas);

  // Coupe-carreaux, présenté devant la pièce
  const coupe = new T.Group(); sc.add(coupe); const gris = M("#2f3a40", .5, .3), rougeM = M("#d84a2c", .45), XC = C / 2 - (C - cx);                    // trait de coupe dans le repère du carreau entier
  bt(.74, .03, .72, gris, 0, -.05, 0, .01, coupe); bt(.7, .012, .5, M("#59656b", .9), 0, -.03, 0, .004, coupe); bt(.6, .05, .03, acier, 0, 0, -.235, .005, coupe);
  for (const s of [-1, 1]) { const r = cy(.012, .012, .7, acier, XC + s * .035, .12, 0, coupe, 16); r.rotation.x = Math.PI / 2; } for (const z of [-.335, .335]) bt(.13, .17, .035, rougeM, XC, .04, z, .01, coupe);
  const chariot = new T.Group(); coupe.add(chariot); bt(.12, .05, .1, rougeM, XC, .12, 0, .012, chariot); const roue = cy(.022, .022, .006, acier, XC, EP / 2 - .026 + .048, 0, chariot, 24); roue.rotation.z = Math.PI / 2; bt(.012, .07, .02, acier, XC, .075, 0, .002, chariot); const lev = cy(.014, .014, .3, gris, XC, .22, .09, chariot, 14); lev.rotation.x = .7; cy(.024, .024, .13, rougeM, XC, .31, .165, chariot, 18).rotation.x = .7;
  const gA = new T.Mesh(tuile(cx, C, -(C - cx) / 2, 0), carreauM), gB = new T.Mesh(tuile(C - cx, C, cx / 2, 0), carreauM); for (const g of [gA, gB]) { g.castShadow = g.receiveShadow = true; } coupe.add(gB); sc.add(gA);
  const rayure = new T.Mesh(new T.BoxGeometry(.005, .002, 1), new T.MeshBasicMaterial({ color: "#3a2d25" })); coupe.add(rayure);

  // Plinthes, joints, voile de ciment, outils
  const plinthes = [], bl = M("#1f4a66", .4); const pl = (w, d, x, z, n) => { const b = bt(w, .17, d, bl, x, DESSUS + .088, z, .006); plinthes.push({ b, x, z, n }); };
  colX.forEach(([x, w], i) => pl(w, .03, x, ZF + .015, i)); colZ.forEach(([z, d], j) => { pl(.03, d - (j ? 0 : .015), XG + .015, z + (j ? 0 : .0075), NZ + 2 - j); pl(.03, d - (j ? 0 : .015), -XG - .015, z + (j ? 0 : .0075), NX + 2 + j); });
  const pG = new T.Plane(), pH = new T.Plane(), pH2 = new T.Plane(), RC = Math.SQRT1_2, jointM = M("#d8d2c8", .95, 0, { clippingPlanes: [pG] }), dalle = new T.Mesh(new T.BoxGeometry(W - 2 * BORD - .012, HC + EP - .006, D - 2 * BORD - .012), jointM); dalle.position.set(0, Y0 + (HC + EP - .006) / 2, ZC); dalle.receiveShadow = true; sc.add(dalle);
  const voileC = new T.Mesh(new T.PlaneGeometry(W - .06, D - .06), M("#dcd6cc", 1, 0, { transparent: true, opacity: .62, clippingPlanes: [pH, pH2], depthWrite: false })); voileC.rotation.x = -Math.PI / 2; voileC.position.set(0, DESSUS + .002, ZC); voileC.receiveShadow = true; sc.add(voileC);
  const taloche = new T.Group(); sc.add(taloche); bt(.62, .035, .22, M("#3b7a4b", .8), 0, .018, 0, .006, taloche); bt(.6, .02, .2, M("#e9e4d8", .5), 0, .045, 0, .004, taloche); for (const x of [-.12, .12]) bt(.03, .09, .04, M("#e9e4d8", .5), x, .09, 0, .006, taloche); const pt = cy(.03, .03, .34, rougeM, 0, .14, 0, taloche, 20); pt.rotation.z = Math.PI / 2;
  const eponge = bt(.36, .13, .22, M("#f0c24a", .98), 0, 0, 0, .04);

  // ---------- La salle de bains finie
  const email = M("#fbf8f2", .18), bain = new T.Group(); sc.add(bain); const pr = [[0, .06], [.3, .06], [.36, .09], [.42, .3], [.47, .6], [.5, .645], [.49, .665], [.455, .66], [.43, .6], [.385, .34], [.33, .16], [.25, .125], [0, .12]].map(([x, y]) => new T.Vector2(x, y));
  const cuve = new T.Mesh(new T.LatheGeometry(pr, 64), email); cuve.material.side = 2; cuve.scale.x = 1.85; cuve.castShadow = cuve.receiveShadow = true; bain.add(cuve); bt(1, .07, .46, M("#1f4a66", .5), 0, .035, 0, .03, bain); bain.position.set(-.95, 0, -1.1);
  const eau = new T.Mesh(new T.CircleGeometry(1, 64), M("#7fc4cf", .08, 0, { transparent: true, opacity: .82 })); eau.rotation.x = -Math.PI / 2; eau.receiveShadow = true; sc.add(eau);
  const canard = new T.Group(); sc.add(canard); const jaune = M("#ffc928", .4), bo = (r, x, y, z, sx, sy, sz, mt) => { const b = new T.Mesh(new T.SphereGeometry(r, 28, 20), mt); b.position.set(x, y, z); b.scale.set(sx, sy, sz); b.castShadow = true; canard.add(b); return b; }; bo(.1, 0, .05, 0, 1.25, .8, .95, jaune); bo(.065, .075, .155, 0, 1, 1, 1, jaune); bo(.03, .145, .145, 0, 1.2, .5, 1, rougeM); bo(.04, -.115, .085, 0, 1.2, .8, .8, jaune); for (const z of [-.038, .038]) bo(.01, .12, .175, z, 1, 1, 1, M("#1a1a1a", .3));
  const bec = new T.Group(); sc.add(bec); const b1 = cy(.055, .055, .02, laiton, 0, 0, .012, bec, 28); b1.rotation.x = Math.PI / 2; const b2 = cy(.026, .026, .36, laiton, 0, 0, .18, bec, 20); b2.rotation.x = Math.PI / 2; cy(.026, .022, .08, laiton, 0, -.035, .36, bec, 20); const cr = cy(.04, .04, .05, laiton, 0, .05, .1, bec, 24); cr.position.y = .045; bec.position.set(-.95, Y0 + 1.18, ZF);
  const filet = cy(.013, .016, 1, M("#bfe6ec", .05, 0, { transparent: true, opacity: .7 }), -.95, 0, ZF + .36, sc, 14);
  const meuble = new T.Group(); sc.add(meuble); const noyer = M("#9a6238", .55); bt(1.2, .42, .5, noyer, 0, 0, .25, .015, meuble); for (const x of [-.295, .295]) { bt(.57, .36, .02, M("#a86d40", .5), x, 0, .51, .01, meuble); bt(.2, .018, .03, laiton, x, .12, .53, .008, meuble); } bt(1.26, .05, .54, email, 0, .235, .27, .015, meuble);
  const vas = new T.Mesh(new T.LatheGeometry([[0, .03], [.14, .03], [.2, .1], [.22, .15], [.205, .15], [.17, .075], [0, .06]].map(([x, y]) => new T.Vector2(x, y)), 48), email); vas.position.set(0, .255, .28); vas.castShadow = true; meuble.add(vas); cy(.02, .02, .3, laiton, 0, .4, .07, meuble, 18); const bv = cy(.018, .018, .18, laiton, 0, .54, .15, meuble, 18); bv.rotation.x = Math.PI / 2; meuble.position.set(1.1, Y0 + .68, ZF);
  const miroir = new T.Group(); sc.add(miroir); const md = cy(.42, .42, .03, laiton, 0, 0, .02, miroir, 64); md.rotation.x = Math.PI / 2; const mg = cy(.39, .39, .01, M("#d3e0e0", .1, .3), 0, 0, .04, miroir, 64); mg.rotation.x = Math.PI / 2; miroir.position.set(1.1, Y0 + 1.78, ZF);
  const tabou = new T.Group(); sc.add(tabou); cy(.21, .21, .04, noyer, 0, .5, 0, tabou); for (let i = 0; i < 3; i++) { const a = i * 2.1 + .4, p = cy(.016, .02, .5, noyer, Math.cos(a) * .15, .245, Math.sin(a) * .15, tabou, 12); p.rotation.set(Math.sin(a) * .12, 0, -Math.cos(a) * -.12); } for (let i = 0; i < 3; i++) bt(.29 - i * .01, .06, .22, M(["#f4ece0", "#d9825f", "#f4ece0"][i], .98), 0, .552 + i * .062, 0, .026, tabou); tabou.position.set(.38, 0, -1.1);
  const tapis = new T.Group(); sc.add(tapis); cy(.46, .46, .025, M("#f2e8d8", 1), 0, .0125, 0, tapis, 56); cy(.36, .36, .027, M("#d9825f", 1), 0, .0135, 0, tapis, 56); tapis.position.set(-.95, 0, -.05);
  const plante = new T.Group(); sc.add(plante); cy(.17, .12, .32, M("#1f4a66", .5), 0, .16, 0, plante); cy(.15, .15, .01, M("#3a2a1e", 1), 0, .318, 0, plante); for (let i = 0; i < 11; i++) { const a = i * 2.4, s = new T.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(.1, .28, 0, .7); s.quadraticCurveTo(-.1, .28, 0, 0); const g = new T.ShapeGeometry(s, 8), Q = g.attributes.position; for (let k = 0; k < Q.count; k++) Q.setZ(k, Q.getY(k) ** 2 * .7); g.computeVertexNormals(); const f = new T.Mesh(g, M(i % 2 ? "#4f8f5a" : "#3b7748", .6, 0, { side: 2 })); f.position.y = .31; f.rotation.y = a; f.rotateX(.12 + (i % 4) * .12); f.castShadow = true; plante.add(f); } plante.position.set(1.72, 0, .75);

  // Fondu vers la couleur de fond sous le texte (à gauche sur ordinateur, en haut sur téléphone)
  const fonduM = new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { c: { value: new T.Color(fond) }, a: { value: 0 }, v: { value: 0 } }, vertexShader: "varying vec2 p;void main(){p=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: "uniform vec3 c;uniform float a,v;varying vec2 p;void main(){float k=mix(1.-smoothstep(.33,.5,p.x),smoothstep(.56,.68,p.y),v);gl_FragColor=vec4(c,k*a);\n#include <colorspace_fragment>\n}" }), fondu = new T.Mesh(new T.PlaneGeometry(2, 2), fonduM); fondu.frustumCulled = false; fondu.renderOrder = 999; sc.add(fondu);
  // ---------- Déroulé
  const R0 = .2, RD = .057, X0 = XG + cx + BORD + J / 2 - .0, XL = NX * P, mat = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), S = new T.Vector3(), A = new T.Vector3(), B = new T.Vector3(), pos = new T.Vector3(), vise = new T.Vector3(), XD = -(NX * P) / 2;
  const bords = cel.filter((c) => c.bord), vedette = cel.find((c) => c.i === NX + 1 && c.j === 4);
  // Ordre des coupes : fond, côtés, puis devant, vers la sortie. La pièce vedette passe en premier
  bords.sort((a, b) => a.j - b.j || a.i - b.i).forEach((c, n) => { c.t = .648 + n / bords.length * .066; });
  function place(im, n, x, y, z, rx = 0, sx = 1, sy = 1, sz = 1) { mat.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, 0, 0)), S.set(sx, sy, sz)); im.setMatrixAt(n, mat); }
  const diag = (pl, s, sens) => { const c = s + XG + ZF; pl.normal.set(-RC * sens, 0, -RC * sens); pl.constant = c * RC * sens; };
  const surLigne = (s, r) => { const a = Math.max(0, s - D), b = Math.min(W, s), x = m(a + .25, b - .25, r); return b - a < .6 ? [XG + T.MathUtils.clamp((a + b) / 2, .3, W - .3), ZF + T.MathUtils.clamp(s - (a + b) / 2, .3, D - .3)] : [XG + x, ZF + s - x]; };
  const va = (x) => .5 - .5 * Math.cos(x * Math.PI * 2);
  return function poser(q) {
    const tact = o.tact(), loin = tact ? 1.75 : 1;
    // 1. traçage
    axes.forEach(({ trait, fil, L }, k) => { const a = .085 + k * .045, tend = et(q, a, a + .018), pin = et(q, a + .018, a + .03), cla = q > a + .0315, part = et(q, a + .036, a + .046), h = cla ? 0 : pin * .28; trait.visible = cla; fil.forEach((p, i) => { p.visible = tend > 0 && part < 1; const s = i ? 1 : -1, l = Math.hypot(L / 2, h); p.scale.x = Math.max(.001, l * tend); p.rotation.z = -s * Math.atan2(h, L / 2); p.position.y = .012 + part * 2.6; }); });
    // 2. colle et carreaux entiers : le platoir va et vient, une rangée à la fois, du fond vers la sortie
    const av = (q - R0) / RD, rang = Math.min(NZ - 1, Math.max(0, Math.floor(av))), f = c01(av - rang), peigne = c01(f / .5), tn = rang % 2 ? -1 : 1, xt = XD + XL * (tn > 0 ? peigne : 1 - peigne);
    for (const c of cel) { const k = c.j * (NX + 2) + c.i; let y, rx = 0, gx = 0, gh = HR;
      if (!c.bord) { const r = c.j - 1, sens = r % 2 ? -1 : 1, ordre = sens > 0 ? c.i - 1 : NX - c.i, t0 = R0 + RD * (r + .14 + ordre * .06), u = c01((q - t0) / (RD * .38)), chute = et(u, 0, .72), presse = et(u, .72, 1);
        y = Y0 + m(HR, HC, presse) + (1 - chute) * 4.2; rx = (1 - et(u, .45, .9)) * .34; y += Math.sin(rx) * C / 2; if (u <= 0) y = 50;
        gx = r < rang || q > R0 + RD * (r + .5) ? 1 : r > rang || av < 0 ? 0 : sens > 0 ? c01((xt - (c.x - P / 2)) / P) : c01((c.x + P / 2 - xt) / P); if (av < r) gx = 0; gh = m(HR, HC, presse);
        place(colle, k, sens > 0 ? c.x - P / 2 : c.x + P / 2 - gx * P, gx > 0 ? Y0 + .001 : -50, c.z, 0, Math.max(.001, gx) * P, gh, P);
      } else { // coupes : la colle est mise au dos du carreau, la truelle ne passe pas au bord
        const u = c01((q - c.t) / .022), chute = et(u, 0, .75), presse = et(u, .75, 1); gh = m(HR, HC, presse); y = Y0 + gh + (1 - chute) * 4.2; if (u <= 0 || c === vedette) y = c === vedette && q >= .64 ? Y0 + HC : 50;
        if (c === vedette) gh = HC; place(colle, k, c.x - c.w / 2, y - gh, c.z, 0, c.w, gh * .98, c.d); }
      place(c.im, c.n, c.x, y + EP / 2, c.z, -rx); }
    for (const k in groupes) groupes[k][0].im.instanceMatrix.needsUpdate = true; colle.instanceMatrix.needsUpdate = true;
    // platoir : attend dans la bande du bord entre deux rangées, puis repart dans l'autre sens
    const entreeP = et(q, R0 - .03, R0 - .004), sortieP = et(q, R0 + RD * (NZ - .42), R0 + RD * NZ), dz = et(f, .56, .9) * (rang < NZ - 1 ? 1 : 0); platoir.visible = q > R0 - .03 && q < R0 + RD * NZ;
    const saut = Math.sin(Math.PI * c01((f - .5) / .5)) * (av > 0 ? .12 : 0); platoir.position.set(xt + tn * .12 * c01((f - .5) / .08) * (av > 0 ? 1 : 0), Y0 + (1 - entreeP) * 3.2 + saut + sortieP * 3.4, colZ[rang + 1][0] + dz * P); platoir.rotation.y = (tn > 0 ? 0 : Math.PI) + dz * Math.PI;
    tas.visible = av > 0 && peigne > 0 && peigne < 1; const gr = Math.sqrt(Math.max(.02, 1 - peigne)); tas.scale.set(.1 * gr + .02, .075 * gr, P * .42); tas.position.set(xt + tn * (.1 + .05 * gr), Y0 + .02, colZ[rang + 1][0]);
    // croisillons : posés quand les quatre carreaux voisins sont en place, retirés avant les joints
    noeuds.forEach((n, k) => { const t0 = n.bord ? .718 + (n.i + n.j) * .0006 : R0 + RD * (n.j + .99) + (n.j % 2 ? NX - n.i : n.i) * .0012, a = et(q, t0, t0 + .012), b = et(q, .765 + (n.i + n.j) * .0008, .785 + (n.i + n.j) * .0008), vis = a > 0 && b < 1, y = vis ? Y0 + HC + .0375 + (1 - a) * .5 + b * 4 : -50; croix.forEach((im) => place(im, k, n.x, y, n.z)); }); croix.forEach((im) => { im.instanceMatrix.needsUpdate = true; });
    // 3. la coupe : on raye, on casse, le bon morceau part à sa place
    const ar = et(q, .548, .575), ray = et(q, .583, .603), casse = et(q, .606, .616), dep = et(q, .62, .642), hors = et(q, .622, .65), s = tact ? 2.35 : 2.75; coupe.visible = ar > 0 && hors < 1; o.assombrir(et(q, .55, .572) * (1 - et(q, .618, .64)));
    coupe.position.set((tact ? -.05 : -.12) + hors * 6, -.25 - (1 - ar) * 5, 2.9); coupe.rotation.set(.62, -.42 + o.tour() + o.souris.x * .2, 0); coupe.scale.setScalar(s); coupe.updateMatrixWorld();
    chariot.position.z = m(.26, -.24, ray) + et(q, .604, .612) * .0; rayure.visible = ray > 0 && casse <= 0; rayure.scale.z = Math.max(.001, Math.min(C, .26 + C / 2 - .0 - (.26 - chariot.position.z) < C ? C / 2 - chariot.position.z : C) * 1); rayure.scale.z = c01((C / 2 - chariot.position.z) / C) * C || .001; rayure.position.set(XC, EP / 2 + .001, C / 2 - rayure.scale.z / 2);
    const xa = -C / 2 + cx / 2; gA.visible = ar > 0 && q < .642; gB.position.set(C / 2 - (C - cx) / 2 + casse * .07, -casse * .0, 0); gB.rotation.z = -casse * .12; gB.position.y = casse * .006;
    A.set(xa - casse * .012, 0, 0); coupe.localToWorld(A); B.set(vedette.x, DESSUS - EP / 2, vedette.z); gA.position.lerpVectors(A, B, dep); gA.position.y += Math.sin(dep * Math.PI) * 1.1; E.set(.62, coupe.rotation.y, 0); Q.setFromEuler(E); gA.quaternion.copy(Q).slerp(new T.Quaternion(), dep); gA.scale.setScalar(m(s, 1, dep));
    // 4. plinthes
    for (const { b, x, z, n } of plinthes) { const t0 = .728 + n * .0012, a = et(q, t0, t0 + .018); b.visible = a > 0; const r = 1 - et(a, .55, 1); b.position.set(x - Math.sign(x) * (Math.abs(x) > W / 2 - .02 ? r * .25 : 0), DESSUS + .088 + (1 - et(a, 0, .75)) * 2.6, z + (z < ZF + .02 ? r * .25 : 0)); }
    // 5. joints en diagonale : la taloche remplit, l'éponge nettoie derrière
    const sj = m(-.2, W + D + .2, c01((q - .795) / .066)), se = m(-.2, W + D + .2, c01((q - .815) / .068)); diag(pG, sj, 1); diag(pH, sj, 1); diag(pH2, se, -1); dalle.visible = q > .795; voileC.visible = q > .795 && q < .884;
    const eT = et(q, .783, .797), xT = et(q, .86, .874), [tx, tz] = surLigne(T.MathUtils.clamp(sj - .12, .1, W + D - .1), va(sj * 1.15)); taloche.visible = eT > 0 && xT < 1; taloche.position.set(tx, DESSUS + (1 - eT + xT) * 3.4, tz); taloche.rotation.y = Math.PI / 4;
    const eE = et(q, .803, .817), xE = et(q, .882, .896), [ex, ez] = surLigne(T.MathUtils.clamp(se, .1, W + D - .1), va(se * .95 + .5)); eponge.visible = eE > 0 && xE < 1; eponge.position.set(ex, DESSUS + .065 + (1 - eE + xE) * 3.4, ez); eponge.rotation.y = Math.PI / 4;
    // 6. la pièce se meuble par le haut, puis le bain coule
    const tombe = (g, a, y, h = 4) => { const u = et(q, a, a + .035); g.visible = u > 0; g.position.y = y + (1 - u) * h; return u; };
    tombe(bain, .888, DESSUS); tombe(meuble, .896, Y0 + .68); tombe(miroir, .904, Y0 + 1.78); tombe(bec, .9, Y0 + 1.18); tombe(tabou, .908, DESSUS); tombe(tapis, .912, DESSUS); tombe(plante, .916, DESSUS); attente.visible = q < .93;
    const eauN = et(q, .95, .99), ny = DESSUS + .14 + eauN * .36, ry = .35 + .1 * eauN; eau.visible = canard.visible = q > .948; eau.position.set(-.95, ny, -1.1); eau.scale.set(ry * 1.85, ry, 1); const t = o.temps(); canard.position.set(-.62, ny - .02 + .006 * Math.sin(t * 2.2), -.98); canard.rotation.set(.04 * Math.sin(t * 1.7), -.5 + .12 * Math.sin(t * .6), .04 * Math.sin(t * 2.1)); canard.scale.setScalar(1.1);
    const hf = Y0 + 1.105 - ny; filet.visible = q > .947 && q < .991; filet.scale.y = hf; filet.position.y = ny + hf / 2;
    // caméra
    pos.set(.45, tact ? 5.4 : 3.3, 9.3 * loin); vise.set(tact ? 0 : -.02, tact ? -.75 : -.3, 0); const go = (a, x, y, z, vx, vy, vz) => { pos.lerp(A.set(x, y, z), a); vise.lerp(B.set(vx, vy, vz), a); };
    go(et(q, .06, .12), .3, 5.2 * (tact ? 1.35 : 1), 8.2 * (tact ? 1.65 : 1), tact ? 0 : .05, -.95, -.1);
    go(et(q, .18, .22), tact ? .9 : 1.1, tact ? 2.6 : 1.5, tact ? 7.6 : 3.9, tact ? .1 : -.3, -1.1, -.95); go(et(q, .26, .38), .45, 4.2 * (tact ? 1.4 : 1), 8.4 * (tact ? 1.65 : 1), tact ? 0 : .05, -.85, -.1);
    go(et(q, .54, .57) * (1 - et(q, .62, .645)), .1, 2.2, 9 * loin, .05, -.25, 2); go(et(q, .78, .81) * (1 - et(q, .875, .9)), .8, 3.6 * (tact ? 1.5 : 1), 7.8 * (tact ? 1.72 : 1), tact ? 0 : .05, -.95, 0);
    go(et(q, .88, .93), .5, 2.7 * (tact ? 1.4 : 1), 9 * loin, 0, tact ? -.6 : -.3, -.2); go(et(q, .94, 1) * (tact ? .15 : .4), .3, 1.8, 7.2, .05, -.4, -.6);
    fonduM.uniforms.v.value = tact ? 1 : 0; fonduM.uniforms.a.value = et(q, .05, .12) * .96 * (1 - .9 * et(q, .548, .57) * (1 - et(q, .62, .65)));
    o.regarder(pos, vise);
  };
}
