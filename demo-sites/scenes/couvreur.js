import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
/** Couvreur : la maison en coupe, la fuite, les couches du toit, la pièce d'écran, puis la tuile glissée sous celle du dessus. */
export const fond = "#4a6072";
export default function (o) {
  const { sc, sol, M, bt, cy, c01, et } = o;
  // Repère d'un pan : s descend la pente, n s'éloigne du toit. Tout le reste s'en déduit.
  const TH = 38 * Math.PI / 180, cs = Math.cos(TH), sn = Math.sin(TH), Y0 = 2;          // pente, hauteur de l'écran au faîtage
  const E = .34, EP = .035, NB = .09, TETE = .05, QUEUE = .37, K = 4, NR = 9, NC = 7, LZ = .3, ZF = 1;   // pureau, épaisseur, dessus du liteau, tuile, rang manquant
  const si = (i) => .12 + i * E, DELTA = Math.atan(EP / E);                             // la queue d'une tuile repose sur la tête de la suivante
  const xy = (s, n) => [s * cs + n * sn, Y0 - s * sn + n * cs];
  const alea = (i) => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

  // Terrain, ciel
  const herbe = M("#5d8357", .95); bt(40, .3, 24, herbe, 0, -2.5, -4, .01);
  const brume = []; for (let i = 0; i < 7; i++) { const c = new T.Mesh(new T.SphereGeometry(1, 32, 16), M("#56755a", 1)); c.scale.set(3.4 + alea(i) * 2, 1 + alea(i + 9) * .9, 1); c.position.set(-13 + i * 4.2, -2.4, -11); sc.add(c); brume.push(c); }
  const nuageM = M("#8b98a3", 1); nuageM.envMapIntensity = .6; const nuages = [];
  for (let i = 0; i < 6; i++) { const g = new T.Group(); for (let j = 0; j < 6; j++) { const b = new T.Mesh(new T.SphereGeometry(1, 24, 16), nuageM), r = .55 + alea(i * 7 + j) * .5; b.scale.set(r * 1.35, r * .75, r); b.position.set((j - 2.5) * .75, alea(i + j * 3) * .35 - Math.abs(j - 2.5) * .12, alea(j * 5 + i) * .6); g.add(b); } sc.add(g); nuages.push(g); }

  // Maison coupée en façade
  const enduit = M("#efe2c8", .9), coupe = M("#c9b393", .9), bois = M("#b98249", .7), boisF = M("#8d5c33", .75), int = M("#e2b06f", .9), prof = 2.1, zm = ZF - prof / 2;
  for (const s of [-1, 1]) { bt(.2, 2.52, prof, enduit, s * 1.95, -.98, zm, .01); bt(.2, 2.5, .012, coupe, s * 1.95, -.98, ZF + .004, .005); }
  const pignon = new T.Shape(); pignon.moveTo(-2.05, -2.2); pignon.lineTo(2.05, -2.2); pignon.lineTo(2.05, .28); pignon.lineTo(0, 1.86); pignon.lineTo(-2.05, .28); pignon.closePath();
  const pg = new T.Mesh(new T.ExtrudeGeometry(pignon, { depth: .1, bevelEnabled: false }), int); pg.position.z = ZF - prof - .1; pg.receiveShadow = true; sc.add(pg);
  bt(3.72, 1.8, .03, M("#2f6f7a", .9), 0, -1.3, ZF - prof + .02, .005);                  // mur du séjour
  bt(3.72, .12, prof, bois, 0, -.31, zm, .01); bt(3.72, .05, prof, M("#f5ead6", .9), 0, -.395, zm, .005); bt(4.3, .14, prof + .3, M("#a89a86", .9), 0, -2.27, zm, .01); bt(3.72, .05, prof, M("#a9713f", .6), 0, -2.18, zm, .005);
  for (let i = 1; i < 9; i++) bt(.012, .01, prof, boisF, -1.86 + i * .413, -.246, zm, .003);
  // Séjour
  const tissu = M("#d9634a", .9), creme = M("#f4ead8", .7); bt(1.35, .3, .6, tissu, -.75, -1.9, -.3, .08); bt(1.35, .55, .2, tissu, -.75, -1.62, -.62, .08); for (const x of [-1.43, -.07]) bt(.2, .46, .66, tissu, x, -1.86, -.28, .08); bt(.34, .3, .12, M("#f2b632", .9), -1.05, -1.62, -.44, .05).rotation.z = .2;
  bt(.95, .7, .05, creme, .85, -1.18, -1.05, .01); const vitreM = M("#9fb4c2", .4); bt(.83, .58, .03, vitreM, .85, -1.18, -1.02, .005); bt(.035, .58, .05, creme, .85, -1.18, -1.01, .005);
  bt(.8, .05, .4, bois, 1.1, -1.75, -.5, .02); for (const x of [.78, 1.42]) bt(.05, .4, .05, boisF, x, -1.97, -.5, .01); cy(.06, .05, .2, M("#f2b632"), 1.2, -1.62, -.5); bt(1.9, .02, 1.1, M("#ecd9b4", 1), -.5, -2.15, .2, .01);
  // Grenier
  bt(.7, .42, .45, boisF, -.95, -.04, -.35, .03); bt(.74, .05, .49, bois, -.95, .19, -.35, .02); bt(.08, .12, .02, M("#d9a63c", .3, 1), -.95, .1, -.11, .01); bt(.42, .36, .4, M("#caa06b", .95), -.28, -.07, -.55, .01); bt(.1, .365, .41, M("#e8cfa2", .9), -.28, -.07, -.55, .005); bt(.34, .28, .34, M("#b98d58", .95), -.3, .255, -.55, .01);
  for (let i = 0; i < 4; i++) { const z = ZF - .3 - i * .56; bt(1.5, .1, .06, bois, 0, 1.2, z, .01); }    // entraits retroussés
  bt(.1, .22, prof - .05, boisF, 0, 1.72, zm, .01);                                       // panne faîtière

  // Tuile à emboîtement : origine sur l'arête haute du liteau, nez (tenon) derrière le liteau
  const onde = (u) => .03 * Math.pow(Math.abs(Math.cos(Math.PI * u)), 5) + .016 * Math.pow(Math.sin(Math.PI * u), 8), prT = new T.Shape(), U = 16;
  for (let i = 0; i <= U; i++) { const u = i / U, x = (u - .5) * (LZ - .004); i ? prT.lineTo(x, onde(u)) : prT.moveTo(x, onde(u)); } for (let i = U; i >= 0; i--) { const u = i / U; prT.lineTo((u - .5) * (LZ - .004), onde(u) + EP - .001); } prT.closePath();
  const gT = new T.ExtrudeGeometry(prT, { depth: TETE + QUEUE, bevelEnabled: false }); gT.rotateY(Math.PI / 2); gT.translate(-TETE, 0, 0); const tenon = new T.BoxGeometry(.018, .034, .08).toNonIndexed(); tenon.translate(-TETE + .01, -.013, 0); const gTuile = mergeGeometries([gT, tenon]);
  const terre = ["#c4603c", "#b95535", "#cd6b45", "#ad4d30", "#c05a3b"], tuileM = M("#ffffff", .72), neuveM = M("#f08a3c", .6);
  const ecranM = M("#7fa9c4", .85, 0, { side: 2 }), latteM = M("#dcb57a", .75), contreM = M("#c08d4f", .75);

  function pan(sens) {
    const miroir = new T.Group(); miroir.scale.x = sens; sc.add(miroir); const g = new T.Group(); g.position.y = Y0; g.rotation.z = -TH; miroir.add(g);
    const couche = {}; for (const n of ["ecran", "contre", "liteau", "tuile"]) { couche[n] = new T.Group(); g.add(couche[n]); }
    for (let i = 0; i < 4; i++) { const z = ZF - .3 - i * .56; bt(3.02, .16, .07, bois, 1.55, -.082, z, .008, g); bt(3.02, .04, .05, contreM, 1.55, .03, z, .005, couche.contre); }
    for (let i = 0; i < NR; i++) bt(.05, .04, prof, latteM, si(i), NB - .02, zm, .004, couche.liteau);
    // Écran sous toiture ; côté droit, une déchirure sous la tuile absente
    const f = new T.Shape(), a = si(K); f.moveTo(0, ZF - prof); f.lineTo(3.08, ZF - prof); f.lineTo(3.08, ZF);
    if (sens > 0) for (const [s, z] of [[a + .225, 0], [a + .2, .07], [a + .215, .12], [a + .17, .2], [a + .14, .245], [a + .12, .19], [a + .085, .13], [a + .1, .06], [a + .075, 0]]) f.lineTo(s, ZF - z);
    f.lineTo(0, ZF); f.closePath(); const ec = new T.Mesh(new T.ExtrudeGeometry(f, { depth: .009, bevelEnabled: false }), ecranM); ec.rotation.x = Math.PI / 2; ec.position.y = .0095; ec.castShadow = ec.receiveShadow = true; couche.ecran.add(ec);
    if (sens > 0) for (const [s, z, r, w] of [[a + .085, .05, -1.15, .07], [a + .212, .06, 1.2, .06]]) { const l = new T.Mesh(new T.PlaneGeometry(w, .09), ecranM); l.geometry.translate(r < 0 ? w / 2 : -w / 2, 0, 0); l.geometry.rotateX(-Math.PI / 2); l.position.set(s, .003, ZF - z); l.rotation.z = r; couche.ecran.add(l); }
    const libres = [], liste = []; for (let i = 0; i < NR; i++) for (let c = 0; c < NC; c++) (sens > 0 && c === 0 && i >= K - 2 && i <= K ? libres : liste).push([i, c]);
    const im = new T.InstancedMesh(gTuile, tuileM, liste.length), m = new T.Object3D(), col = new T.Color(); im.castShadow = im.receiveShadow = true; m.rotation.z = DELTA;
    liste.forEach(([i, c], n) => { m.position.set(si(i), NB, ZF - LZ * (c + .5)); m.updateMatrix(); im.setMatrixAt(n, m.matrix); im.setColorAt(n, col.set(terre[Math.floor(alea(i * 13 + c * 7 + sens) * 5)])); }); im.frustumCulled = false; couche.tuile.add(im);
    const seules = {}; for (const [i] of libres) { const t = new T.Mesh(gTuile, i === K ? neuveM : M(terre[i % 5], .72)); t.castShadow = t.receiveShadow = true; t.position.set(si(i), NB, ZF - LZ / 2); t.rotation.z = DELTA; couche.tuile.add(t); seules[i] = t; }
    return { g, couche, seules };
  }
  pan(-1); const D = pan(1);
  const faite = new T.Group(); sc.add(faite); for (let i = 0; i < 6; i++) { const c = new T.Mesh(new T.CylinderGeometry(.2 - .012 * (i % 2), .2 - .012 * (i % 2), .37, 24, 1, true, -Math.PI / 2, Math.PI), M(terre[i % 5], .72, 0, { side: 2 })); c.rotation.x = -Math.PI / 2; c.position.set(0, Y0 + .055, ZF - .17 - i * .352); c.castShadow = true; faite.add(c); }
  const bout = new T.Mesh(new T.CircleGeometry(.186, 24, 0, Math.PI), M("#d8c9ad", .95)); bout.position.set(0, Y0 + .055, ZF - .01); faite.add(bout);
  // Gouttières et descente
  const zinc = M("#aeb9c0", .35, .8, { side: 2 }), [xe, ye] = xy(si(NR - 1) + QUEUE, NB);
  for (const s of [-1, 1]) { const g = new T.Mesh(new T.CylinderGeometry(.11, .11, prof + .08, 24, 1, true, -Math.PI / 2, Math.PI), zinc); g.rotation.x = Math.PI / 2; g.position.set(s * (xe + .035), ye - .03, zm); g.castShadow = true; sc.add(g);
    cy(.045, .045, 2.2, zinc, s * 2.12, -1.3, -.95); const b = cy(.045, .045, .62, zinc, s * 2.37, -.1, -.95); b.rotation.z = -s * 1.02; }

  // Pièce d'écran et seau
  const piece = bt(.21, .007, .29, M("#ffd23f", .6), 0, 0, ZF - .146, .003, D.g);
  const [XG, YG] = xy(si(K - 1) + QUEUE, NB + QUEUE * EP / E), ZG = ZF - .16, YS = -.25;       // la goutte tombe de la queue de la tuile du dessus : à l'aplomb, il y a la déchirure
  const seau = new T.Group(); seau.position.set(XG, YS, ZG - .05); sc.add(seau); const tole = M("#c3ccd1", .3, .85, { side: 2 }); const par = new T.Mesh(new T.CylinderGeometry(.2, .145, .34, 40, 1, true), tole); par.position.y = .17; par.castShadow = true; seau.add(par); cy(.145, .145, .012, tole, 0, .007, 0, seau);
  for (const [y, r] of [[.338, .2], [.12, .167]]) { const t = new T.Mesh(new T.TorusGeometry(r, .008, 8, 40), tole); t.rotation.x = Math.PI / 2; t.position.y = y; seau.add(t); } const anse = new T.Mesh(new T.TorusGeometry(.2, .007, 8, 30, Math.PI), tole); anse.position.y = .33; anse.rotation.x = 1.25; seau.add(anse);
  const eauM = new T.MeshStandardMaterial({ color: "#6fb9dc", roughness: .08, metalness: .1 }), eau = new T.Mesh(new T.CircleGeometry(1, 40), eauM); eau.rotation.x = -Math.PI / 2; seau.add(eau); const ride = new T.Mesh(new T.RingGeometry(.86, 1, 40), new T.MeshBasicMaterial({ color: "#e8f7ff", transparent: true })); ride.rotation.x = -Math.PI / 2; seau.add(ride);
  const gM = new T.MeshStandardMaterial({ color: "#bfe6fa", roughness: .05, emissive: "#5fb4de", emissiveIntensity: .55 }), gouttes = [0, 1, 2].map(() => { const g = new T.Mesh(new T.SphereGeometry(.02, 16, 12), gM); sc.add(g); return g; });

  // Pluie : chaque trait s'arrête sur le toit ou au sol, jamais dans la maison (le plan de coupe est en z = ZF)
  const NP = 300, traitM = new T.MeshBasicMaterial({ color: "#dcecf6", transparent: true, opacity: .5 }), pluie = new T.InstancedMesh(new T.BoxGeometry(.008, .26, .008), traitM, NP), P = []; pluie.frustumCulled = false; sc.add(pluie);
  for (let i = 0; i < NP; i++) { const x = -7.5 + alea(i) * 11.5, z = ZF - .1 - alea(i + 500) * 4.4, a = Math.abs(x); P.push({ x, z, f: a < 2.75 && z > ZF - prof - .1 ? Y0 + .2 - a * Math.tan(TH) + .13 : -2.22, v: 6.5 + alea(i + 90) * 2, p: alea(i + 7) }); }
  const NF = 70, filM = new T.MeshStandardMaterial({ color: "#d6effb", roughness: .05, transparent: true, opacity: .85 }), fil = new T.InstancedMesh(new T.SphereGeometry(.017, 10, 8), filM, NF); fil.frustumCulled = false; sc.add(fil); const ob = new T.Object3D();

  // Noms des couches
  const noms = [["Tuiles", "tuile", .16], ["Liteaux", "liteau", NB], ["Contre-lattes", "contre", .04], ["Écran", "ecran", 0], ["Chevrons", null, -.12]].map(([t, c, n]) => { const k = document.createElement("canvas"); k.width = 512; k.height = 96; const x = k.getContext("2d"); const dessin = () => { x.clearRect(0, 0, 512, 96); x.font = "700 64px 'Bricolage Grotesque',system-ui,sans-serif"; x.fillStyle = "#fff"; x.textAlign = "right"; x.textBaseline = "middle"; x.fillText(t, 500, 50); tx.needsUpdate = true; }; const tx = new T.CanvasTexture(k); tx.colorSpace = T.SRGBColorSpace; dessin(); document.fonts?.load("700 64px 'Bricolage Grotesque'").then(dessin, () => {}); const s = new T.Sprite(new T.SpriteMaterial({ map: tx, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); s.center.set(1, .5); s.renderOrder = 9; sc.add(s); return { s, c, n }; });

  const A = new T.Vector3(), V = new T.Vector3(), pos = new T.Vector3(), vise = new T.Vector3(), gris = new T.Color(fond), bleu = new T.Color("#2f86c0"), nG = new T.Color("#8796a2"), nB = new T.Color("#ffffff");
  const etape = (x, p, v) => { pos.lerp(A.set(...p), x); vise.lerp(V.set(...v), x); };
  const ECART = { ecran: .28, contre: .56, liteau: .84, tuile: 1.16 };
  function poser(q) {
    const tact = o.tact(), t = o.temps();
    const averse = Math.max(1 - et(q, .26, .32), et(q, .8, .84) * (1 - et(q, .9, .95))), beau = et(q, .91, 1), ecl = et(q, .31, .39) * (1 - et(q, .42, .48));
    // ciel
    sc.background.copy(gris).lerp(bleu, beau); nuageM.color.copy(nG).lerp(nB, beau); sol.intensity = .95 + beau * 1.75 + (1 - averse) * .35; sc.environmentIntensity = .42 - beau * .08;
    nuages.forEach((g, i) => tact ? g.position.set(-9 + i * 3.4 + beau * 3, 5 + (i % 2) * .7 + beau * 6, -7 - (i % 3)) : g.position.set(-11 + i * 3.6 + beau * (4.6 - i * .4), 2.95 + (i % 2) * .5 + beau * .15 + ecl * 3, -7 - (i % 3)));
    vitreM.color.copy(nG).lerp(bleu, beau * .6);
    // couches
    for (const n in ECART) D.couche[n].position.y = ecl * ECART[n]; faite.position.y = ecl * 1.75;
    noms.forEach(({ s, c, n }) => { const [x, y] = xy(.02, n + (c ? ecl * ECART[c] : 0)); s.position.set(x - .1, y + (c ? .03 : -.02), ZF); const z = tact ? 1.5 : 1; s.scale.set(1.07 * z, .2 * z, 1); s.material.opacity = et(ecl, .75, 1); s.visible = ecl > .7; });
    // pièce collée sur la déchirure : elle passe entre les deux liteaux, par l'ouverture laissée par la tuile
    const colle = et(q, .47, .575); piece.visible = q > .455; piece.position.set(si(K) + .15, .0135 + (1 - colle) * 3.2, ZF - .146); piece.rotation.set((1 - colle) * .5, 0, 0); if (colle > .9) piece.rotation.x = 0;
    // tuile : on soulève celle du dessus, la neuve glisse, passe son tenon derrière le liteau, se pose, puis on rabat
    const souleve = et(q, .6, .65) * (1 - et(q, .765, .795)), d = (1 - et(q, .61, .74)) * 2.9, chute = et(q, .742, .765), n = D.seules[K];
    D.seules[K - 1].rotation.z = DELTA + souleve * .19; D.seules[K - 2].rotation.z = DELTA + souleve * .02;
    n.visible = q > .605; n.position.set(si(K) + d, NB + (1 - chute) * .045 + EP / E * d + .35 * d * d, ZF - LZ / 2);
    const trou = chute < .5;
    // pluie
    pluie.visible = fil.visible = averse > .01; traitM.opacity = .5 * averse; filM.opacity = .85 * averse;
    if (pluie.visible) {
      for (let i = 0; i < NP; i++) { const p = P[i], h = 5.2 - p.f; let k = (t * p.v / h + p.p) % 1; ob.position.set(p.x, p.f + .13 + (1 - k) * h, p.z); ob.scale.set(1, 1, 1); ob.updateMatrix(); pluie.setMatrixAt(i, ob.matrix); } pluie.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < NF; i++) { const g = i % 2 ? -1 : 1, c = Math.floor(alea(i + 40) * NC), fin = g > 0 && c === 0 && trou ? si(K - 1) + QUEUE : si(NR - 1) + QUEUE, deb = .3, s = deb + (fin - deb) * ((t * (.35 + alea(i) * .25) * 2.9 / (fin - deb) + alea(i + 3)) % 1); let r = Math.min(NR - 1, Math.floor((s - .12 - .03) / E)); if (r < 0) r = 0; const nn = NB + EP * (1 + (s - si(r)) / E) + .004 + onde(.22), [x, y] = xy(s, nn); ob.position.set(g * x, y, ZF - LZ * (c + .22 + .56 * (i % 3 > 1))); ob.scale.set(1, 1, 1); ob.updateMatrix(); fil.setMatrixAt(i, ob.matrix); } fil.instanceMatrix.needsUpdate = true;
    }
    // fuite et seau : le niveau ne baisse jamais tout seul
    const niv = .07 + .13 * et(q, 0, .3), ySol = YS + niv, T1 = Math.sqrt(2 * (YG - ySol) / 5.2), cyc = 1.5; eau.position.y = niv; eau.scale.setScalar(.145 + .055 * niv / .34 - .004); let choc = 9;
    gouttes.forEach((g, i) => { const k = ((t / cyc + i / 3) % 1) * cyc - .35; g.visible = trou && averse > .05; g.position.set(XG, k < 0 ? YG - .012 : YG - .5 * 5.2 * k * k, ZG); const e = k < 0 ? (1 + k / .35) : 1; g.scale.set(e, e * (k > 0 ? 1.5 : 1.1), e); if (k > T1) { g.visible = false; choc = Math.min(choc, k - T1); } });
    ride.visible = trou && averse > .05 && choc < .6; ride.position.set(0, niv + .002, .05); ride.scale.setScalar(.015 + choc * .2); ride.material.opacity = 1 - choc / .6;
    // caméra
    const L = tact ? 2.15 : 1.2; pos.set(3.6 * L, 1.9 * L, 9.3 * L); vise.set(0, -.15, 0);
    const pres = tact ? 1.25 : 1;
    etape(et(q, .07, .19), [XG + 1.2 * pres, .75 + .5 * pres, ZF + 4.6 * pres], [XG - .15, .52, ZF - .3]);
    etape(et(q, .27, .37), [tact ? 2.6 : 2.3, 3.2, tact ? 15 : 8.8], [tact ? .35 : .45, tact ? 1.05 : 1.3, 0]);
    const [hx, hy] = xy(si(K) + .1, .06);
    etape(et(q, .42, .52), [hx + 1.15 * pres, hy + 1.35 * pres, ZF + 2.5 * pres], [hx, hy + .05, ZF - .15]);
    etape(et(q, .59, .65), [hx + .55 * pres, hy + .5 * pres, ZF + 2.7 * pres], [hx, hy + .08, ZF - .1]);
    etape(et(q, .79, .9), [3.6 * L, 1.9 * L, 9.3 * L], [0, -.15, 0]);
    o.rd.domElement.parentNode?.style.setProperty('--ombre', et(q, .07, .16) * (1 - et(q, .84, .9)));   // voile de lecture sous le texte (css de la version 2D)
    o.regarder(pos, vise); return { d, trou, averse };
  }
  return poser;
}
