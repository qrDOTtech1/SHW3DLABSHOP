import * as T from "three";
/** Serrurier : la porte, la serrure en coupe, la clé neuve qui aligne les goupilles, l'intérieur. */
export const fond = "#17444d";
export default function (o) {
  const { sc, sol, M, bt, cy, c01, et } = o;
  const dedans = new T.PointLight("#ffc97a", 0, 14, 1.4); dedans.position.set(.2, 1.1, -2); sc.add(dedans);

  // Façade, sol, encadrement
  const mur = M("#24606b", .9), blanc = M("#f1e7d4", .65), laiton = M("#d9a63c", .26, 1), acier = M("#eef2f4", .3, .55);
  for (const [w, h, x, y] of [[7, 8, -4.75, 1], [7, 8, 4.75, 1], [2.5, 3, 0, 3.75]]) bt(w, h, .3, mur, x, y, -.15, .005);
  for (let y = -2; y < 5; y += .46) for (const x of [-4.75, 4.75]) bt(6.98, .025, .02, M("#1c505a", .9), x, y, .005, .004);
  bt(16, .2, 8, M("#b9a78b", .9), 0, -2.33, 4, .01);
  for (const x of [-1.22, 1.22]) bt(.28, 4.6, .42, blanc, x, .06, .02); bt(2.72, .28, .46, blanc, 0, 2.38, .02); bt(2.9, .14, .7, M("#8f8573", .9), 0, -2.17, .3);
  bt(1.9, .05, .9, M("#54402f", 1), 0, -2.2, 1.2);
  const pot = cy(.34, .25, .72, M("#e6d6ba", .8), 2.15, -1.86, .7); const feuille = new T.SphereGeometry(1, 20, 14); for (let i = 0; i < 15; i++) { const f = new T.Mesh(feuille, M(i % 2 ? "#3f8a5e" : "#2f7050", .6)); f.scale.set(.085, .5 + (i % 4) * .09, .025); const a = i * 2.4; f.position.set(2.15 + Math.cos(a) * .2, -1.1 + (i % 5) * .13, .7 + Math.sin(a) * .2); f.rotation.set(Math.sin(a) * .5, a, -Math.cos(a) * .5); f.castShadow = true; sc.add(f); }
  bt(.2, .42, .2, M("#1c1c1c", .5, .6), 1.95, 1.45, .14); const glob = new T.Mesh(new T.SphereGeometry(.15, 24, 18), new T.MeshStandardMaterial({ color: "#fff2cf", emissive: "#ffcf7a", emissiveIntensity: 1.4 })); glob.position.set(1.95, 1.2, .3); sc.add(glob);

  // Intérieur, visible quand la porte s'ouvre
  const chaud = M("#f0c98c", .9); bt(5, 5.2, .1, chaud, 0, .3, -5, .01); bt(.1, 5.2, 5, M("#e9bd7c", .9), -1.9, .3, -2.6, .01); bt(.1, 5.2, 5, M("#e9bd7c", .9), 1.9, .3, -2.6, .01); bt(5, .1, 5, M("#f6e6c8", .9), 0, 2.7, -2.6, .01);
  for (let i = 0; i < 10; i++) bt(.4, .1, 5, M(i % 2 ? "#a56c3f" : "#b67b4a", .55), -1.75 + i * .39, -2.28, -2.6, .01);
  bt(1.5, .1, .5, M("#6b432a", .5), .4, -1.15, -4.5); for (const x of [-.25, 1.05]) bt(.08, 1.1, .08, M("#6b432a", .5), x, -1.7, -4.5, .02);
  bt(1, 1.3, .06, M("#2b6470", .7), .4, .45, -4.92); bt(1.14, 1.44, .04, blanc, .4, .45, -4.95); const soleil = cy(.26, .26, .03, M("#ffc533", .6), .4, .55, -4.86); soleil.rotation.x = Math.PI / 2;
  cy(.04, .04, 1, M("#222"), -.4, 2.2, -3); const abat = cy(.16, .46, .36, M("#c8452f", .6, 0, { side: 2 }), -.4, 1.6, -3); cy(.13, .18, .3, M("#e6d6ba"), .9, -.95, -4.5);

  // Porte, charnière à gauche
  const porte = new T.Group(); porte.position.set(-1.07, 0, -.02); sc.add(porte); const rouge = M("#c03a26", .42), creux = M("#a02c1b", .5);
  bt(2.15, 4.44, .16, rouge, 1.07, .03, 0, .02, porte);
  for (const [x, y, w, h] of [[.56, 1.25, .72, 1.5], [1.54, 1.25, .72, 1.5], [.56, -1.35, .72, 1.1], [1.54, -1.35, .72, 1.1]]) { bt(w, h, .05, creux, x, y, .075, .02, porte); bt(w - .16, h - .16, .06, rouge, x, y, .09, .03, porte); }
  bt(.62, .13, .04, laiton, .95, -.42, .1, .02, porte);
  const heurtoir = new T.Mesh(new T.TorusGeometry(.16, .03, 16, 40), laiton); heurtoir.position.set(1.06, 1.3, .16); heurtoir.castShadow = true; porte.add(heurtoir); cy(.05, .05, .1, laiton, 1.06, 1.46, .13, porte).rotation.x = Math.PI / 2;
  const X = 1.9; bt(.2, .78, .05, laiton, X, -.1, .1, .025, porte); cy(.045, .045, .2, laiton, X, .1, .2, porte).rotation.x = Math.PI / 2;
  const bequille = new T.Group(); bequille.position.set(X, .1, .3); porte.add(bequille); bt(.5, .075, .075, laiton, -.2, 0, 0, .035, bequille);   // tourne autour de son axe
  const trou = cy(.065, .065, .05, M("#17120a", .8), X, -.25, .105, porte); trou.rotation.x = Math.PI / 2;

  // Cylindre européen simplifié, vu en coupe. Axe = x local, hauteur = y.
  const cyl = new T.Group(); sc.add(cyl); const R = .42, PAS = .36, N = 5, px = (i) => -.72 + i * PAS;
  const H = [-.1, .1, -.16, .05, -.04], REPOS = -.3;                              // hauteurs taillées dans la clé
  const corpsM = M("#c9952f", .3, 1, { side: 2 }), verre = new T.MeshPhysicalMaterial({ color: "#ffe2a0", roughness: .08, metalness: 0, transparent: true, opacity: .13, side: 2, depthWrite: false });
  const rotor = new T.Group(); cyl.add(rotor);
  const arr = new T.Mesh(new T.CylinderGeometry(R + .16, R + .16, 2.3, 56, 1, true, Math.PI / 2, Math.PI), corpsM); arr.rotation.set(0, 0, Math.PI / 2); arr.rotation.order = "ZYX"; cyl.add(arr);
  const av = new T.Mesh(new T.CylinderGeometry(R + .16, R + .16, 2.3, 56, 1, true), verre); av.rotation.z = Math.PI / 2; cyl.add(av);
  bt(2.3, 1.05, .07, corpsM, 0, 1.02, -.25, .03, cyl); bt(2.3, .07, .5, corpsM, 0, 1.56, -.02, .03, cyl); const vitre = bt(2.3, 1.05, .03, verre, 0, 1.02, .22, .01, cyl); vitre.castShadow = false; av.castShadow = false;
  const barillet = new T.Mesh(new T.CylinderGeometry(R, R, 2.36, 56, 1, true, Math.PI / 2, Math.PI), M("#e8c067", .28, 1, { side: 2 })); barillet.rotation.z = Math.PI / 2; rotor.add(barillet);
  const tore = new T.Mesh(new T.TorusGeometry(R + .08, .085, 16, 56), laiton); tore.rotation.y = Math.PI / 2; tore.position.x = 1.16; cyl.add(tore);
  // Ligne de césure : rouge, puis verte quand tout est aligné
  const ligneM = new T.MeshBasicMaterial({ color: "#ff4a30" }); const ligne = new T.Mesh(new T.BoxGeometry(2.3, .016, .016), ligneM); ligne.position.set(0, R, .2); cyl.add(ligne);
  const gM = M("#e9b23c", .22, 1), cM = M("#c8472f", .3, .7), ressortM = M("#e8edf0", .25, 1);
  const pins = H.map((h, i) => { const Lg = R - h; const g = new T.Group(); const b = new T.Mesh(new T.CylinderGeometry(.1, .1, Lg - .07, 28), gM); b.position.y = .035 + Lg / 2; const pt = new T.Mesh(new T.CylinderGeometry(.1, .035, .07, 28), gM); pt.position.y = .035; g.add(b, pt); g.position.x = px(i); rotor.add(g);
    const d = new T.Mesh(new T.CylinderGeometry(.1, .1, .4, 28), cM); d.position.x = px(i); cyl.add(d);
    class Hx extends T.Curve { getPoint(t) { const a = t * Math.PI * 12; return new T.Vector3(Math.cos(a) * .075, t, Math.sin(a) * .075); } } const r = new T.Mesh(new T.TubeGeometry(new Hx(), 120, .014, 6), ressortM); r.position.x = px(i); cyl.add(r); for (const o of [b, pt, d, r]) o.castShadow = true; return { g, d, r, Lg }; });
  // La clé : profil taillé, pointe vers -x
  const cle = new T.Group(); rotor.add(cle); const pts = [[-1.08, -.3]]; H.forEach((h, i) => pts.push([px(i) - .07, h], [px(i) + .07, h], ...(i < N - 1 ? [[px(i) + PAS / 2, Math.max(h, H[i + 1]) + .07]] : []))); pts.push([1.02, .16], [1.22, .16]);
  const profil = (x) => { if (x < pts[0][0]) return -9; for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [a, b] = pts[i - 1], [c, d] = pts[i]; return b + (d - b) * (x - a) / (c - a); } return .16; };
  const fo = new T.Shape(); fo.moveTo(-1.08, -.3); pts.slice(1).forEach(([x, y]) => fo.lineTo(x, y)); fo.lineTo(1.5, .16); fo.lineTo(1.5, -.36); fo.lineTo(-1, -.36); fo.closePath();
  const lame = new T.Mesh(new T.ExtrudeGeometry(fo, { depth: .07, bevelEnabled: true, bevelSize: .008, bevelThickness: .008, bevelSegments: 2 }), acier); lame.position.z = -.035; lame.castShadow = true; cle.add(lame);
  const tf = new T.Shape(); tf.absarc(1.98, -.1, .56, 0, Math.PI * 2); const tr = new T.Path(); tr.absarc(2.2, -.1, .17, 0, Math.PI * 2, true); tf.holes.push(tr); const tete = new T.Mesh(new T.ExtrudeGeometry(tf, { depth: .13, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 4, curveSegments: 48 }), M("#ffc533", .45)); tete.position.z = -.065; tete.castShadow = true; cle.add(tete);

  const A = new T.Vector3(), B = new T.Vector3(), pos = new T.Vector3(), vise = new T.Vector3(), rouge3 = new T.Color("#ff4a30"), vert3 = new T.Color("#35e07c");
  function poser(q) {
    const tact = o.tact(), loin = tact ? 1.42 : 1;
    const zoom = et(q, .04, .2), sort = et(q, .16, .34), entre = et(q, .42, .6), tourne = et(q, .63, .72), rentre = et(q, .74, .83), appuie = et(q, .815, .85) * (1 - et(q, .91, .95)), ouvre = et(q, .85, .96), avance = et(q, .9, 1) * (tact ? .06 : 1);
    const ex = sort * (1 - rentre); o.assombrir(ex);
    // porte
    bequille.rotation.z = appuie * .6; porte.rotation.y = ouvre * 1.75; dedans.intensity = ouvre * 26; sol.intensity = 2.3 - ex * .7;
    // cylindre : du trou de serrure jusqu'au centre, de face puis de profil
    cyl.visible = q > .13 && q < .835; A.set(porte.position.x + X, -.25, .1); B.set(tact ? .27 : .42, -.1, 2.6); cyl.position.lerpVectors(A, B, ex);
    const s = .15 + ex * (tact ? .25 : .36); cyl.scale.setScalar(s); cyl.rotation.set(ex * .16, -Math.PI / 2 * (1 - ex) + ex * (-.3 + o.tour() + o.souris.x * .25), 0);
    trou.visible = true;
    // clé et goupilles : la hauteur vient vraiment du profil de la clé
    const dx = (1 - entre) * 3.2; cle.position.x = dx; cle.visible = q > .38; let ok = true;
    pins.forEach((k, i) => { const x = px(i) - dx; const y = cle.visible ? Math.max(REPOS, profil(x)) : REPOS; k.g.position.y = y; const haut = y + k.Lg; if (Math.abs(haut - R) > .012) ok = false; const bas = tourne > 0 ? R : haut; k.d.position.y = bas + .2; k.r.position.y = bas + .4; k.r.scale.y = 1.53 - bas - .4; });
    rotor.rotation.x = tourne * Math.PI / 2; ligneM.color.copy(ok || tourne > 0 ? vert3 : rouge3);
    // caméra
    pos.set(.9, .25, 9.6 * loin).lerp(A.set(.95, -.1, 6.2 * loin), zoom); vise.set(0, .05, 0).lerp(B.set(.5, .12, .6), zoom);
    pos.lerp(A.set(.5, .2, 8.6 * loin), rentre); vise.lerp(B.set(0, .05, 0), rentre); pos.lerp(A.set(.25, .05, 5.2 * loin), avance);
    o.regarder(pos, vise); return ok;
  }
  return poser;
}
