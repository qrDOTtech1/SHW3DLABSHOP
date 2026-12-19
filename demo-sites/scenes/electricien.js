import * as T from "three";
/** Électricien : séjour éteint, un disjoncteur baissé, pourquoi il resaute (coupe), le clou dans le câble, la lumière. */
export const fond = "#0d1330";
export default function (o) {
  const { sc, sol, M, bt, cy, c01, et } = o, PI = Math.PI, V = (x, y, z = 0) => new T.Vector3(x, y, z);
  const tube = (pts, r, m, g, n = 40) => { const t = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts, false, "catmullrom", .15), n, r, 12), m); t.castShadow = true; g.add(t); return t; };
  const extr = (s, d, m, g, b = 0) => { const e = new T.Mesh(new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelSegments: 2, curveSegments: 28 }), m); e.castShadow = e.receiveShadow = true; g.add(e); return e; };

  // --- Le séjour -------------------------------------------------------------------------------------------
  const blanc = M("#ece8df", .6), bois = M("#8a5a38", .55), mur = M("#41548f", .92), noir = M("#15171d", .5);
  bt(18, 9, .2, mur, 0, 2.2, -.1, .004); bt(18, .26, .05, blanc, 0, -2.07, .02, .015);
  for (let i = 0; i < 30; i++) bt(.585, .1, 9, M(["#9a6840", "#a5714a", "#915f3a"][i % 3], .6), -8.7 + i * .59, -2.25, 4.4, .008);
  bt(4.1, .05, 2.1, M("#c98a3c", 1), -.4, -2.19, 1.75, .02); bt(3.8, .052, 1.8, M("#e3b566", 1), -.4, -2.188, 1.75, .02);
  // Canapé, sous le tableau du salon
  const tissu = M("#d9d0bf", .95), tissu2 = M("#e8e0d0", .95), CX = -.98;
  bt(2.3, .34, .95, tissu, CX, -1.72, .72, .07); bt(2.3, .78, .26, tissu, CX, -1.3, .3, .1);
  for (const s of [-1, 1]) { bt(.24, .62, .98, tissu, CX + s * 1.2, -1.58, .72, .1); bt(1.04, .2, .78, tissu2, CX + s * .53, -1.48, .8, .08); for (const z of [.35, 1.1]) cy(.035, .025, .24, bois, CX + s * 1.15, -2.02, z); }
  const coussin = bt(.5, .42, .16, M("#ffb300", .9), CX - .82, -1.2, .62, .08); coussin.rotation.set(-.25, 0, -.12);
  // Console sous le tableau électrique, avec la box : son voyant reste allumé, son circuit n'a pas sauté
  bt(1.15, .07, .42, bois, .95, -1.2, .26, .02); for (const x of [.44, 1.46]) for (const z of [.1, .42]) bt(.05, .95, .05, bois, x, -1.7, z, .012);
  bt(.34, .07, .2, noir, .72, -1.13, .27, .02); for (let i = 0; i < 3; i++) bt(.018, .012, .01, new T.MeshBasicMaterial({ color: "#4dffa0" }), .64 + i * .06, -1.13, .372, .003);
  cy(.1, .075, .22, M("#d66a4a", .8), 1.27, -1.055, .26); const fe = new T.SphereGeometry(1, 16, 12); for (let i = 0; i < 11; i++) { const f = new T.Mesh(fe, M(i % 2 ? "#4f9a6a" : "#3b7d55", .7)); const a = i * 2.4; f.scale.set(.035, .17 + (i % 3) * .04, .012); f.position.set(1.27 + Math.cos(a) * .07, -.8 + (i % 4) * .03, .26 + Math.sin(a) * .06); f.rotation.set(Math.sin(a) * .5, a, -Math.cos(a) * .55); f.castShadow = true; sc.add(f); }
  // Suspension et applique : toutes deux sur le circuit « éclairage séjour »
  const ampM = new T.MeshStandardMaterial({ color: "#fff6e0", emissive: "#ffc868", emissiveIntensity: 0, roughness: .3 }), abatM = M("#ffb300", .55, 0, { side: 2, emissive: "#ff8a00", emissiveIntensity: 0 });
  const SX = -.1, SY = 1.78, SZ = 1; cy(.012, .012, 3, noir, SX, SY + 1.7, SZ); const ab = new T.Mesh(new T.LatheGeometry([[.05, .24], [.1, .23], [.3, .1], [.42, -.12]].map(([x, y]) => new T.Vector2(x, y)), 48), abatM); ab.position.set(SX, SY, SZ); ab.castShadow = true; sc.add(ab); const amp = new T.Mesh(new T.SphereGeometry(.11, 24, 18), ampM); amp.position.set(SX, SY - .02, SZ); sc.add(amp);
  const AX = -1.8, AY = 1.24; bt(.12, .2, .05, M("#c99a3a", .3, 1), AX, AY, .025, .02); const bras = cy(.016, .016, .2, M("#c99a3a", .3, 1), AX, AY, .14); bras.rotation.x = PI / 2; const ap = new T.Mesh(new T.CylinderGeometry(.11, .15, .3, 40, 1, true), M("#f3e6c8", .8, 0, { side: 2, emissive: "#ffb54a", emissiveIntensity: 0 })); ap.position.set(AX, AY + .03, .24); sc.add(ap); const amp2 = new T.Mesh(new T.SphereGeometry(.06, 20, 14), ampM); amp2.position.set(AX, AY + .02, .24); sc.add(amp2);
  const l1 = new T.PointLight("#ffd49a", 0, 16, 1.5); l1.position.set(SX, SY - .3, SZ + .1); const l2 = new T.PointLight("#ffbf70", 0, 5, 1.6); l2.position.set(AX, AY + .1, .5); sc.add(l1, l2);
  // Lampe frontale de l'électricien : elle suit le regard tant que la pièce est éteinte
  const front = new T.SpotLight("#eaf1ff", 0, 20, .3, .9, 1); sc.add(front, front.target);

  // --- Tableau électrique -----------------------------------------------------------------------------------
  const BX = .84, BY = .74, BW = 1.24, BH = 1.72, tab = new T.Group(); tab.position.set(BX, BY, 0); sc.add(tab);
  const plast = M("#f2f2ee", .45), gris = M("#c9ccd0", .5), modM = M("#e6e7e6", .42), manM = M("#2c3038", .4), manR = M("#ff5a2b", .4, 0, { emissive: "#ff3a10", emissiveIntensity: .25 });
  bt(BW, BH, .1, plast, 0, 0, .05, .03, tab);
  const noms = [["DIFF 30 mA", "Prises séjour", "Prises cuisine", "Four", "Plaques", "Lave-linge", "Box internet", "Volets", "Chaudière"], ["DIFF 30 mA", "Lumière cuisine", "Lumière bains", "Lumière séjour", "Lumière ch. 1", "Lumière ch. 2", "Prises ch. 1", "Prises ch. 2", "VMC"]], PASM = .112, mans = [];
  noms.forEach((rang, r) => { const y = .5 - r * .84; bt(1.15, .62, .02, gris, 0, y - .06, .102, .01, tab);
    const cv = document.createElement("canvas"); cv.width = 1100; cv.height = 250; const g = cv.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, 1100, 250); g.font = "600 34px system-ui,sans-serif"; g.textBaseline = "middle"; g.strokeStyle = "#c4c8cf";
    rang.forEach((n, i) => { const w = i ? 1 : 2, u = i ? i + 1.5 : 1, x = -.56 + u * PASM;                     // largeur en modules, position
      bt(w * PASM - .006, .46, .05, modM, x, y + .02, .135, .008, tab); bt(w * PASM - .006, .2, .05, modM, x, y + .02, .18, .01, tab);
      const m = new T.Group(); m.position.set(x, y + .02, .195); tab.add(m); const rouge = r === 1 && i === 3; bt(w * PASM * .6, .045, .085, rouge ? manR : i ? manM : M("#3a66b8", .4), 0, 0, .045, .012, m); m.rotation.x = -.62; mans.push(m); if (rouge) mans.cible = m;
      for (const s of [-1, 1]) cy(.017, .017, .012, M("#8b9097", .35, .9), x, y + .02 + s * .165, .16, tab, 16).rotation.x = PI / 2; if (!i) bt(.05, .035, .02, M("#ffd23c", .5), x + .045, y - .05, .2, .006, tab);
      const px = (u * PASM) / (10 * PASM) * 1100; g.save(); g.translate(px, 125); g.rotate(-PI / 2); g.fillStyle = rouge ? "#c5310c" : "#1d2333"; g.textAlign = "center"; const mots = n.split(" "), k = mots.length > 1 && i ? [mots[0], mots.slice(1).join(" ")] : [n]; k.forEach((t, j) => g.fillText(t, 0, (j - (k.length - 1) / 2) * 38)); g.restore(); g.strokeRect(px - w * 55, 1, w * 110, 248); });
    const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 8; const et1 = new T.Mesh(new T.PlaneGeometry(10 * PASM, .254), new T.MeshStandardMaterial({ map: tx, roughness: .7 })); et1.position.set(0, y - .365, .114); tab.add(et1); });
  // Portillon, charnière à droite
  const porte = new T.Group(); porte.position.set(BW / 2, 0, .1); tab.add(porte); bt(BW, BH, .035, plast, -BW / 2, 0, .212, .02, porte); bt(.03, BH - .02, .2, plast, -.015, 0, .105, .008, porte); for (const s of [-1, 1]) bt(BW, .025, .2, plast, -BW / 2, s * (BH / 2 - .013), .105, .008, porte);
  bt(.05, .2, .03, gris, -BW + .1, 0, .242, .012, porte); bt(BW - .34, BH - .34, .012, M("#dcdfe2", .35), -BW / 2, 0, .23, .004, porte);

  // --- Le disjoncteur en coupe. Repère : avant (manette) = +x, hauteur = y ------------------------------------
  const dj = new T.Group(); sc.add(dj); const coque = M("#dfe1e2", .5), cuivre = M("#d98245", .28, 1), acier = M("#dfe5ea", .28, .9), sombre = M("#3b4048", .6);
  const C = [[-1, -1.25], [.5, -1.25], [.5, -.58], [.85, -.58], [.85, .58], [.5, .58], [.5, 1.25], [-1, 1.25], [-1, .42], [-.86, .42], [-.86, -.42], [-1, -.42]];
  const fo = new T.Shape(C.map(([x, y]) => new T.Vector2(x, y))); extr(fo, .04, M("#aeb4bb", .75), dj).position.z = -.24;
  C.forEach(([x, y], i) => { const [a, b] = C[(i + 1) % C.length]; const mur = (x1, y1, x2, y2) => bt(Math.abs(x2 - x1) + .05, Math.abs(y2 - y1) + .05, .42, coque, (x1 + x2) / 2, (y1 + y2) / 2, -.03, .012, dj).castShadow = false; if (i === 3) { mur(x, -.58, x, -.36); mur(x, .36, x, .58); } else if (i === 0 || i === 6) { mur(x, y, -.73 + (i ? .16 : 0), y); mur(-.57 - (i ? .16 : 0), y, a, b); } else mur(x, y, a, b); });
  const vitre = new T.Mesh(new T.ShapeGeometry(fo), new T.MeshPhysicalMaterial({ color: "#cfe6ff", roughness: .06, transparent: true, opacity: .07, depthWrite: false })); vitre.position.z = .19; dj.add(vitre);
  // Bornes : le fil entre dans la cage, la vis se serre par l'avant
  for (const s of [-1, 1]) { bt(.36, .3, .3, M("#e2b04a", .3, 1), -.65, s * .98, 0, .03, dj); const v = cy(.07, .07, .14, acier, -.41, s * .98, 0, dj, 24); v.rotation.z = PI / 2; const tv = cy(.1, .1, .06, acier, -.34, s * .98, 0, dj, 24); tv.rotation.z = PI / 2; cy(.05, .05, .3, cuivre, -.65, s * 1.2, 0, dj, 20); cy(.095, .095, .42, M("#b5331f", .5), -.65, s * 1.46, 0, dj, 24); }
  // Circuit : borne haute, bobine, contact fixe, contact mobile, tresse, bilame, borne basse
  const QY = .29, P = V(.25, -.35), L = 1, RB = .38, FERME = 18 * PI / 180, bout = (a, r = L) => V(P.x - r * Math.sin(a), P.y + r * Math.cos(a));
  const TF = bout(FERME), gros = .032; bt(.06, .42, .12, cuivre, -.8, .67, 0, .015, dj);
  class Bob extends T.Curve { getPoint(t) { const a = PI / 2 + t * 2 * PI * 6; return V(-.78 + .5 * t, QY + .16 * Math.sin(a), .16 * Math.cos(a)); } } const bobC = new Bob(), bob = new T.Mesh(new T.TubeGeometry(bobC, 170, gros, 10), cuivre); bob.castShadow = true; dj.add(bob);
  const noyau = cy(.1, .1, .56, M("#f0eee6", .6), -.53, QY, 0, dj, 28); noyau.rotation.z = PI / 2; bt(.06, .2, .1, cuivre, -.28, .53, 0, .014, dj); bt(.2, .06, .12, cuivre, -.2, TF.y, 0, .014, dj); const pastF = cy(.065, .065, .035, acier, TF.x - .063, TF.y, 0, dj, 24); pastF.rotation.z = PI / 2; bt(.035, .16, .14, cuivre, TF.x - .098, TF.y, 0, .01, dj);
  for (let i = 0; i < 8; i++) bt(.014, .32, .28, acier, -.12 + i * .07, 1, -.03, .004, dj);                        // chambre de coupure
  tube([V(P.x, P.y, -.1), V(.16, -.66, -.06), V(-.06, -.72, 0), V(-.25, -.5)], .034, cuivre, dj); bt(.028, .56, .16, cuivre, -.236, -.75, 0, .008, dj); bt(.028, .56, .16, acier, -.264, -.75, 0, .008, dj); bt(.3, .05, .14, cuivre, -.38, -1.03, 0, .012, dj);
  // Manette et mécanisme. La bielle relie la manette au loquet ; le loquet tient le bras. Tout est calculé.
  const H0 = V(.62, 0), HAUT = 35 * PI / 180, RM = .15; const axeM = (t) => V(H0.x + RM * Math.cos(t + PI / 2), H0.y + RM * Math.sin(t + PI / 2)); const LB = axeM(HAUT).distanceTo(bout(FERME, RB));
  const suit = (t) => { const a = axeM(t), dx = a.x - P.x, dy = a.y - P.y, d = Math.hypot(dx, dy), u = (RB * RB - LB * LB + d * d) / (2 * d), h = Math.sqrt(Math.max(0, RB * RB - u * u)); const x = P.x + (u * dx - h * dy) / d, y = P.y + (u * dy + h * dx) / d; return { a, b: V(x, y), ang: Math.atan2(P.x - x, y - P.y) }; }, OUVERT = suit(-HAUT).ang;
  const rail = []; for (let i = 0; i <= 12; i++) rail.push(bout(OUVERT - .06 + (FERME - OUVERT + .12) * i / 12, RB).setZ(-.2)); tube(rail, .045, sombre, dj);
  const man = new T.Group(); man.position.copy(H0); dj.add(man); const manC = M("#ff6a2b", .4); const cd = cy(.19, .19, .22, manC, 0, 0, -.02, man); cd.rotation.x = PI / 2; bt(.46, .13, .22, manC, .25, 0, -.02, .04, man); const px1 = cy(.03, .03, .34, acier, 0, RM, 0, man, 16); px1.rotation.x = PI / 2;
  const bras2 = new T.Group(); bras2.position.copy(P); dj.add(bras2); bt(.085, L - .02, .1, cuivre, 0, L / 2, -.06, .02, bras2); const ax = cy(.075, .075, .24, acier, 0, 0, -.04, bras2, 24); ax.rotation.x = PI / 2; const pastM = cy(.065, .065, .05, acier, .022, L, 0, bras2, 24); pastM.rotation.z = PI / 2; pastM.position.x = -.02; bt(.06, .12, .12, cuivre, .02, L, -.02, .012, bras2);
  const loq = new T.Group(); loq.position.set(0, .55, .05); bras2.add(loq); const ls = new T.Shape([[-.045, .17], [.03, .17], [.035, -.02], [-.02, -.13], [-.02, -.2], [-.075, -.2], [-.075, -.1], [-.045, 0]].map(([x, y]) => new T.Vector2(x, y))); extr(ls, .07, M("#3f7fe0", .35, .3), loq, .006); const al = cy(.026, .026, .12, acier, -.005, 0, .05, loq, 16); al.rotation.x = PI / 2;
  const bielle = new T.Group(); dj.add(bielle); const bl = cy(.02, .02, 1, acier, 0, 0, .15, bielle, 14); const pB = cy(.03, .03, .34, acier, 0, 0, 0, dj, 16); pB.rotation.x = PI / 2;
  const pous = new T.Group(); dj.add(pous); const tg = cy(.028, .028, .5, acier, 0, 0, 0, pous, 16); tg.rotation.z = PI / 2; const tt = cy(.05, .05, .05, acier, .25, 0, 0, pous, 20); tt.rotation.z = PI / 2;
  class Hx extends T.Curve { getPoint(t) { const a = t * PI * 18; return V(Math.cos(a) * .045, t, Math.sin(a) * .045); } } const ress = new T.Mesh(new T.TubeGeometry(new Hx(), 150, .011, 6), acier); dj.add(ress); const ANC = V(.74, -.43, -.13); const anc = cy(.03, .03, .16, acier, ANC.x, ANC.y, -.16, dj, 14); anc.rotation.x = PI / 2;
  const eclat = []; const arcM = new T.MeshBasicMaterial({ color: "#d7ecff", toneMapped: false }); for (let i = 0; i < 9; i++) { const a = new T.Mesh(new T.CylinderGeometry(.013, .013, 1, 6), arcM); dj.add(a); eclat.push(a); } const arcL = new T.PointLight("#9cc8ff", 0, 3, 1.5); dj.add(arcL);
  // Le courant : des grains le long du vrai trajet
  const route = (a) => { const t = bout(a), p = [V(-.65, 1.6), V(-.65, .98), V(-.8, .86), V(-.8, .47)]; for (let i = 0; i <= 48; i++) p.push(bobC.getPoint(i / 48)); p.push(V(-.28, .6), V(-.18, TF.y), t, V(P.x, P.y), V(.14, -.68), V(-.06, -.72), V(-.25, -.5), V(-.25, -1.03), V(-.65, -1.03), V(-.65, -1.6)); return p; };
  const RT = route(FERME), cum = [0]; for (let i = 1; i < RT.length; i++) cum.push(cum[i - 1] + RT[i].distanceTo(RT[i - 1])); const LT = cum.at(-1), lieu = (s, v) => { s = ((s % LT) + LT) % LT; let i = 1; while (cum[i] < s) i++; return v.lerpVectors(RT[i - 1], RT[i], (s - cum[i - 1]) / (cum[i] - cum[i - 1])); };
  const NG = 64, grM = new T.MeshBasicMaterial({ color: "#ff4a20", toneMapped: false }), grains = new T.InstancedMesh(new T.SphereGeometry(.034, 10, 8), grM, NG); grains.frustumCulled = false; dj.add(grains); const mat4 = new T.Matrix4(), vv = V(0, 0);

  // --- Le tableau du salon, son clou, et le câble dans la cloison -----------------------------------------------
  const FX = -.98, FY = 1, cadre = new T.Group(); sc.add(cadre); { bt(.78, .66, .05, M("#d9a441", .4, .6), 0, 0, 0, .015, cadre); bt(.68, .56, .02, M("#f4ead6", .9), 0, 0, .022, .004, cadre); const s = cy(.12, .12, .012, M("#ff7a3d", .8), .08, .08, .034, cadre); s.rotation.x = PI / 2; const h = new T.Shape(); h.moveTo(-.3, -.24); h.lineTo(.3, -.24); h.lineTo(.3, -.06); h.quadraticCurveTo(.12, .1, -.04, -.03); h.quadraticCurveTo(-.17, -.12, -.3, -.02); extr(h, .012, M("#2c6e74", .85), cadre).position.z = .03; const h2 = new T.Shape(); h2.moveTo(-.3, -.24); h2.lineTo(.3, -.24); h2.lineTo(.3, -.17); h2.quadraticCurveTo(.02, -.02, -.3, -.15); extr(h2, .012, M("#183f52", .85), cadre).position.z = .036; }
  const clouM = M("#b9c0c7", .3, 1), clouMur = new T.Group(); sc.add(clouMur); { const a = cy(.013, .013, .16, clouM, 0, 0, 0, clouMur, 12); a.rotation.x = PI / 2; const b = cy(.03, .03, .012, clouM, 0, 0, .08, clouMur, 16); b.rotation.x = PI / 2; }
  const trouMur = cy(.015, .015, .004, noir, FX, FY + .24, .002); trouMur.rotation.x = PI / 2;
  // Échantillon de cloison : plaque devant, gaine ouverte derrière, conducteurs. Axe du câble = x, la pièce est vers +z
  const ech = new T.Group(); sc.add(ech); const LG = 2.5, X0 = -LG / 2, X1 = LG / 2;
  bt(LG, .62, .13, M("#efece4", .95), 0, -.2, .46, .004, ech); bt(LG, .62, .012, mur, 0, -.2, .532, .004, ech); bt(LG, .62, .012, M("#b9a58a", .95), 0, -.2, .39, .004, ech);
  const gaineM = M("#79818c", .6, 0, { side: 2 }), demi = []; for (let i = 0; i <= 28; i++) { const a = PI - .05 + i * (PI + .1) / 28; demi.push([Math.cos(a), Math.sin(a)]); }   // demi-gaine annelée, ouverte vers le haut
  { const n = 150, v = [], id = []; for (let i = 0; i <= n; i++) { const r = .27 + .016 * Math.sin(i / n * LG / .1 * 2 * PI); for (const [c, d] of demi) v.push(X0 + LG * i / n, d * r, c * r); } for (let i = 0; i < n; i++) for (let j = 0; j < 28; j++) { const a = i * 29 + j; id.push(a, a + 1, a + 29, a + 1, a + 30, a + 29); } const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(v, 3)); g.setIndex(id); g.computeVertexNormals(); const m = new T.Mesh(g, gaineM); m.castShadow = m.receiveShadow = true; ech.add(m); }
  const cols = [["#c2391f", 0, .1], ["#2f66d0", 0, -.1], ["#4fa83d", -.14, 0]], brul = M("#17110d", .95), fils = cols.map(([c, y, z], k) => { const mk = (r, m) => { const b = cy(r, r, 1, m, 0, y, z, ech, 22); b.rotation.z = PI / 2; return b; }; const iso = M(c, .45); return { a: mk(.072, iso), b: mk(.072, iso), cu: mk(.036, cuivre), n: mk(.072, iso), cuN: mk(.036, cuivre), br: k < 2 ? [mk(.0745, brul), mk(.0745, brul)] : [], k }; });
  const poser1 = (m, a, b) => { a = Math.max(X0 - .06, a); b = Math.min(X1 + .06, b); m.visible = b - a > .004; if (m.visible) { m.scale.y = b - a; m.position.x = (a + b) / 2; } };
  const ruban = cy(.185, .185, .26, M("#16181c", .55), 0, -.04, 0, ech, 28); ruban.rotation.z = PI / 2;
  const clou = new T.Group(); ech.add(clou); { const a = cy(.028, .028, .98, clouM, 0, 0, .31, clou, 18); a.rotation.x = PI / 2; const p = cy(.0, .028, .1, clouM, 0, 0, -.23, clou, 18); p.rotation.x = -PI / 2; const t = cy(.085, .085, .03, clouM, 0, 0, .81, clou, 24); t.rotation.x = PI / 2; }

  const A = V(0, 0), B = V(0, 0), pos = V(0, 0), vise = V(0, 0), bleu = new T.Color("#8fa8ff"), chaud = new T.Color("#fff0d8"), Yq = V(0, 1), dir = V(0, 0);
  function poser(q) {
    const tact = o.tact(), loin = tact ? 1.42 : 1;
    const zoom = et(q, .06, .18), ouvre = et(q, .12, .2) * (1 - et(q, .89, .94)), dSort = et(q, .215, .3), dRentre = et(q, .49, .53), versCadre = et(q, .5, .57), eSort = et(q, .575, .64), eRentre = et(q, .775, .815), versTab = et(q, .795, .845), recul = et(q, .885, .975);
    const dx = dSort * (1 - dRentre), ex = eSort * (1 - eRentre);
    // Manette : montée (le contact se ferme en bout de course), déclenchement, retombée. Puis remise en service.
    const monte = et(q, .345, .405), choc = et(q, .42, .428), libre = et(q, .428, .442), chute = et(q, .447, .475), remise = et(q, .852, .868);
    const th = -HAUT + 2 * HAUT * Math.min(monte, 1 - chute), tb = remise > 0 ? -HAUT + 2 * HAUT * remise : th; mans.cible.rotation.x = -tb * 1.02;
    const k = suit(th), declenche = libre > 0 && chute < 1, ang = declenche ? k.ang + (OUVERT - k.ang) * Math.max(libre, chute) : k.ang, ferme = !declenche && FERME - k.ang < .004;
    const lum = remise >= .995 ? et(q, .867, .872) : 0;
    // Ambiance
    const noirci = Math.max(zoom, 0) * (1 - lum); sc.environmentIntensity = .075 - .045 * noirci + lum * .2 + (dx + ex) * .2; sol.color.copy(bleu).lerp(chaud, Math.max(lum, dx, ex)); sol.intensity = .34 - .3 * noirci + lum * .75 + (dx + ex) * .9; l1.intensity = lum * (7 + 7 * et(q, .885, .975)); l2.intensity = lum * 3.2; ampM.emissiveIntensity = lum * 2.6; abatM.emissiveIntensity = lum * .35; ap.material.emissiveIntensity = lum * .9; o.assombrir(Math.max(dx, ex));
    porte.rotation.y = ouvre * 1.95;
    // Caméra
    pos.set(.75, .2, 9.6 * loin); vise.set(.12, .02, 0); if (tact) { pos.set(.15, -.1, 9.6 * loin); vise.set(-.15, -.32, 0); }
    A.set(BX + .3, BY + .04, tact ? 6.5 : 4.1); B.set(BX + .02, BY - (tact ? .16 : .02), .1); pos.lerp(A, zoom); vise.lerp(B, zoom);
    A.set(FX + .1, FY + .1, 4.7 * loin); B.set(FX - .02, FY - .12, 0); pos.lerp(A, versCadre); vise.lerp(B, versCadre);
    A.set(BX + .3, BY + .04, tact ? 6.5 : 4.1); B.set(BX + .02, BY - (tact ? .16 : .02), .1); pos.lerp(A, versTab); vise.lerp(B, versTab);
    tact ? (A.set(.15, -.1, 9.6 * loin), B.set(-.15, -.32, 0)) : (A.set(.75, .2, 9.6), B.set(.12, .02, 0)); pos.lerp(A, recul); vise.lerp(B, recul); o.regarder(pos, vise);
    front.position.copy(pos).add(A.set(.3, .5, 0)); front.target.position.copy(vise); front.angle = .1 + .13 * Math.max(zoom, 0); front.intensity = (1 - lum) * (5 + 2 * zoom) * (1 - .6 * Math.max(dx, ex)) * (tact ? 1.4 : 1); if (zoom < 1) front.target.position.lerp(B.set(BX, BY, 0), 1 - zoom);
    // Objets présentés : à distance fixe de l'œil, donc même taille à l'écran partout
    dir.copy(vise).sub(pos).normalize(); const D = tact ? 3.4 : 2.45, hv = 2 * D * Math.tan(16 * PI / 180);

    // Disjoncteur
    dj.visible = dx > .002; if (dj.visible) {
      A.set(BX - .56 + 4.5 * PASM, BY - .32, .2); B.copy(pos).addScaledVector(dir, D); if (tact) B.y += hv * .035; dj.position.lerpVectors(A, B, dx); dj.scale.setScalar((.16 + (hv * (tact ? .168 : .262) - .16) * dx)); dj.rotation.set(dx * .1, -PI / 2 * (1 - dx) + dx * (-.32 + o.tour() + o.souris.x * .25), 0);
      man.rotation.z = th; bras2.rotation.z = ang; loq.rotation.z = -1.0 * Math.max(choc * (1 - et(q, .475, .485)), 0);
      pB.position.copy(k.b); bielle.position.copy(k.a).add(k.b).multiplyScalar(.5); bielle.rotation.z = Math.atan2(k.b.y - k.a.y, k.b.x - k.a.x) - PI / 2; bl.scale.y = LB;
      pous.position.set(-.385 + .17 * choc * (1 - et(q, .445, .46)), QY, 0); const ba = bout(ang, .2).setZ(-.13); ress.position.copy(ANC); ress.scale.y = ba.distanceTo(ANC); ress.quaternion.setFromUnitVectors(Yq, vv.copy(ba).sub(ANC).normalize());
      // arc électrique : entre les deux pastilles, puis soufflé vers la chambre de coupure
      const arc = declenche ? Math.sin(PI * c01((q - .43) / .022)) : 0, m = bout(ang), n = vv.set(TF.x - .04, TF.y, 0), f = c01((q - .43) / .022); let pr = n.clone(); eclat.forEach((a, i) => { const t = (i + 1) / eclat.length, p2 = new T.Vector3().lerpVectors(n, m, t); p2.y += Math.sin(PI * t) * .34 * f + (i < 8 ? Math.sin(i * 7.3 + q * 4000) * .03 : 0); p2.z = i < 8 ? Math.cos(i * 5.1 + q * 3000) * .03 : 0; a.visible = arc > .01; if (a.visible) { a.position.copy(pr).add(p2).multiplyScalar(.5); a.scale.set(.6 + arc, pr.distanceTo(p2), .6 + arc); a.quaternion.setFromUnitVectors(Yq, p2.clone().sub(pr).normalize()); } pr = p2; }); arcL.position.set(.1, TF.y + .2, .25); arcL.intensity = arc * 2.2;
      grains.visible = ferme; if (ferme) { const s0 = q * 60 + o.temps() * 2.4; for (let i = 0; i < NG; i++) { lieu(s0 + i * LT / NG, vv); mat4.makeTranslation(vv.x, vv.y, vv.z + .06); grains.setMatrixAt(i, mat4); } grains.instanceMatrix.needsUpdate = true; }
    }

    // Tableau du salon : décroché, posé sur le canapé, raccroché plus haut
    const leve = et(q, .535, .55), bas = et(q, .548, .585), haut = et(q, .915, .965), pose = et(q, .96, .975), dY = .3, av = Math.min(leve, 1 - pose);
    const yp = -1.04; cadre.position.set(FX, FY + (yp - FY) * bas * (1 - haut) + dY * haut + .03 * (leve - bas) * (1 - haut) + .03 * haut * (1 - pose), .1 + av * .16 + (bas * (1 - haut)) * .28); cadre.rotation.x = -.2 * bas * (1 - haut);
    const enMur = et(q, .825, .84); clouMur.visible = q < .6 || q > .82; clouMur.position.set(FX, FY + .24 + (q > .7 ? dY : 0), -.02 + (q > .7 ? (1 - enMur) * .5 : 0)); trouMur.visible = q > .6;

    // Câble dans la cloison
    ech.visible = ex > .002; if (ech.visible) {
      A.set(FX, FY + .24, -.1); B.copy(pos).addScaledVector(dir, D); if (tact) B.y += hv * .07; ech.position.lerpVectors(A, B, ex); ech.scale.setScalar(.1 + (hv * (tact ? .163 : .262) - .1) * ex); ech.rotation.set(.82 * ex, ex * (-.34 + o.tour() + o.souris.x * .25), 0);
      const sortC = et(q, .665, .695), tir = et(q, .7, .765) * (LG + .5); clou.position.z = sortC * 1.5; clou.visible = sortC < 1;
      const J = X0 - .25 + tir; ruban.position.x = J; ruban.visible = J > X0 + .1 && J < X1 - .1;
      for (const w of fils) { const g = w.k < 2 ? .075 : 0; poser1(w.a, J, tir - g); poser1(w.b, tir + g, X1 + .06); poser1(w.cu, J, X1 + .1); poser1(w.n, X0 - .06, J); poser1(w.cuN, X0 - .1, J); w.cu.scale.y += .05; if (w.br.length) { poser1(w.br[0], tir - g - .05, tir - g + .002); poser1(w.br[1], tir + g - .002, tir + g + .05); } }
    }
    return { ferme, ang, lum };
  }
  return poser;
}
