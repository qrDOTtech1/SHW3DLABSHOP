import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
/** Plombier : le robinet goutte. On coupe l'eau, on démonte la tête, on change le joint, on remonte, l'eau coule quand on veut. */
export const fond = "#16382f";
export default function (o) {
  const { sc, sol, M, bt, cy, c01, et } = o, PI = Math.PI, V = (x, y, z = 0) => new T.Vector3(x, y, z), lin = (q, a, b) => c01((q - a) / (b - a)), v2 = (l) => l.map(([x, y]) => new T.Vector2(x, y));
  const tour = (l, m, g, n = 56, a = 0, b = 2 * PI, vif = 0) => { const lg = new T.LatheGeometry(v2(l), n, a, b), t = new T.Mesh(vif ? toCreasedNormals(lg, vif) : lg, m); t.castShadow = t.receiveShadow = true; g.add(t); return t; };
  const tube = (pts, r, m, g, n = 60) => { const t = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), n, r, 24), m); t.castShadow = t.receiveShadow = true; g.add(t); return t; };
  const chrome = M("#e6ebed", .22, .72), laiton = M("#d7a548", .28, 1), coupe = M("#e9bd62", .42, .75, { side: 2 }), cuivre = M("#cf7d4c", .3, 1), email = M("#f5f2ea", .22), bois = M("#a8703f", .55);

  // --- Mur carrelé, plan, vasque ---------------------------------------------------------------------------
  bt(18, 12, .2, M("#17392f", .9), 0, 2.5, -.16, .004); { const g = new RoundedBoxGeometry(.318, .918, .06, 1, .014), n = 52 * 10, t = new T.InstancedMesh(g, M("#fff", .5), n), m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), c = new T.Color(), al = (i) => { const v = Math.sin(i * 127.1) * 43758.5453; return v - Math.floor(v); }; for (let i = 0; i < n; i++) { const x = (i % 52) - 26, y = Math.floor(i / 52); q.setFromEuler(e.set((al(i) - .5) * .012, (al(i + 999) - .5) * .016, 0)); m.compose(V(x * .33 + .1, -1.75 + y * .93, -.04), q, V(1, 1, 1)); t.setMatrixAt(i, m); t.setColorAt(i, c.set("#275f4e").offsetHSL((al(i + 55) - .5) * .012, 0, (al(i + 7) - .5) * .035)); } t.receiveShadow = true; sc.add(t); }
  bt(18, .2, 10, M("#c9bda6", .8), 0, -2.36, 4.9, .01);
  const PLAN = -.5, XR = 1, Z = .98; bt(3.36, .14, 1.9, bois, .1, PLAN - .07, .97, .025); for (const x of [-1.3, 1.45]) { bt(.07, .5, .07, M("#20282a", .5, .6), x, -.89, .05, .01); bt(.07, .07, 1.4, M("#20282a", .5, .6), x, -.675, .72, .01); }
  const XV = -.4, lis = (l) => new T.SplineCurve(v2(l)).getPoints(26).map((p) => [p.x, p.y]);
  const vas = tour([...lis([[.001, -.5], [.5, -.5], [.64, -.44], [.9, -.16], [1.03, .01]]), [1.04, .035], [1.02, .05], [.99, .045], ...lis([[.97, .02], [.84, -.2], [.62, -.37], [.35, -.425], [.1, -.44]])], email, sc, 80); vas.position.set(XV, 0, Z); vas.scale.z = .82; vas.material.side = 2;
  cy(.1, .1, .02, chrome, XV, -.432, Z); cy(.075, .075, .02, M("#2c3335", .5, .6), XV, -.425, Z);
  cy(.07, .07, .4, chrome, XV, -.82, Z); cy(.17, .17, .42, email, XV, -1.18, Z); cy(.19, .19, .05, email, XV, -.98, Z); const ev = cy(.06, .06, .98, email, XV, -1.08, Z - .49); ev.rotation.x = PI / 2;
  // Savon, verre
  cy(.13, .13, .42, M("#ff9d76", .5), 1.5, PLAN + .21, .5); cy(.04, .04, .12, chrome, 1.5, PLAN + .48, .5); bt(.2, .035, .05, chrome, 1.43, PLAN + .55, .5, .015);

  // --- Arrivée d'eau : tuyau et robinet d'arrêt quart de tour -------------------------------------------------
  const VY = -1.2; cy(.055, .055, .55, cuivre, XR, -.86, Z); tube([V(XR, VY - .05, Z), V(XR, -1.62, Z), V(XR, -1.8, Z - .14), V(XR, -1.83, .5), V(XR, -1.83, 0)], .055, cuivre, sc); cy(.13, .13, .04, chrome, XR, -1.83, .02).rotation.x = PI / 2;
  for (const s of [-1, 1]) cy(.095, .095, .13, chrome, XR, VY + s * .16, Z, sc, 6); { const b = new T.Mesh(new T.SphereGeometry(.13, 32, 24), chrome); b.position.set(XR, VY, Z); b.castShadow = true; sc.add(b); } cy(.045, .045, .16, chrome, XR, VY, Z + .16).rotation.x = PI / 2;
  const levier = new T.Group(); levier.position.set(XR, VY, Z + .25); sc.add(levier); const levM = M("#2f7fd6", .4); cy(.07, .07, .04, levM, 0, 0, 0, levier).rotation.x = PI / 2; bt(.11, .46, .035, levM, 0, -.24, .01, .017, levier);

  // --- Le robinet. Axe vertical x=0, cotes réelles de hauteur. Moitié avant escamotable ------------------------
  const rob = new T.Group(); rob.position.set(XR, 0, Z); sc.add(rob); const SIEGE = .95, P0 = 1.06, P1 = 1.2;
  const ext = [[.33, -.5], [.33, -.455], [.24, -.4], [.205, -.3], [.2, .1], [.2, .62], [.215, .7], [.25, .78], [.25, 1.36], [.275, 1.39], [.275, 1.45]], inn = [[.17, 1.45], [.17, 1.22], [.152, 1.2], [.152, .88], [.118, .88], [.108, SIEGE], [.08, SIEGE], [.07, .935], [.07, .8], [.1, .74], [.1, -.5]];
  const arrM = [chrome.clone(), laiton.clone()]; arrM.forEach((m) => { m.side = 2; }); const avM = arrM.map((m) => { const c = m.clone(); c.transparent = true; return c; });
  tour(ext, arrM[0], rob, 40, PI / 2, PI, .7); tour(inn, arrM[1], rob, 40, PI / 2, PI, .7); const avant = new T.Group(); rob.add(avant); tour(ext, avM[0], avant, 40, -PI / 2, PI, .7); tour(inn, avM[1], avant, 40, -PI / 2, PI, .7);
  const faces = new T.Group(); rob.add(faces); const plaque = (l) => { const f = new T.Mesh(new T.ShapeGeometry(new T.Shape(v2(l))), coupe); f.receiveShadow = true; faces.add(f); }; plaque([...ext, ...inn]);
  plaque([...ext.slice(0, 8), [.25, P0], [.152, P0], ...inn.slice(3)].map(([x, y]) => [-x, y])); plaque([[.25, P1], ...ext.slice(8), ...inn.slice(0, 2), [.152, P1]].map(([x, y]) => [-x, y]));
  const bague = new T.Mesh(new T.CylinderGeometry((P1 - P0) / 2, (P1 - P0) / 2, .12, 30, 1, true), arrM[1]); bague.rotation.z = PI / 2; bague.position.set(-.205, (P0 + P1) / 2, 0); rob.add(bague);
  // Bec : sort du corps au-dessus du siège, retombe au-dessus de la vasque
  const XB = -1.12, YB = .84, PY = (P0 + P1) / 2; tube([V(-.235, PY), V(-.45, PY + .06), V(-.75, PY + .12), V(-1.0, PY + .02), V(XB, PY - .16), V(XB, YB + .04)], .085, chrome, rob, 80); const col = cy(.105, .105, .06, chrome, -.27, PY, 0, rob); col.rotation.z = PI / 2; cy(.1, .1, .07, chrome, XB, YB + .035, 0, rob); cy(.062, .062, .012, M("#20282a", .6), XB, YB - .003, 0, rob);
  // Eau immobile sous le siège, visible en coupe
  const eauM = new T.MeshPhysicalMaterial({ color: "#3fb4ea", emissive: "#0e5f8c", roughness: .08, transparent: true, opacity: .85, depthWrite: false }); const eauCol = new T.Mesh(new T.PlaneGeometry(.196, 1.2), eauM); eauCol.position.set(0, .12, -.004); rob.add(eauCol);

  // Tête : filetage, six pans, presse-étoupe
  const tete = new T.Group(); rob.add(tete); { const f = [[.064, 1.2], [.15, 1.2]]; for (let i = 0; i < 9; i++) f.push([.168, 1.225 + i * .026], [.152, 1.238 + i * .026]); f.push([.168, 1.45], [.064, 1.45]); tour(f, laiton, tete, 40, 0, 2 * PI, .5); cy(.265, .265, .15, laiton, 0, 1.525, 0, tete, 6); tour([[.2, 1.6], [.145, 1.63], [.135, 1.78], [.12, 1.8], [.062, 1.8]], laiton, tete, 40, 0, 2 * PI, .7); }
  // Tige et porte-joint
  const tige = new T.Group(); rob.add(tige); { const f = [[.001, 1.07], [.058, 1.07]]; for (let i = 0; i < 16; i++) f.push([.06, 1.2 + i * .02], [.05, 1.21 + i * .02]); f.push([.052, 1.56], [.052, 2], [.001, 2]); tour(f, M("#c99240", .26, 1), tige, 32); tour([[.001, 1.02], [.128, 1.02], [.128, 1.055], [.11, 1.07], [.001, 1.07]], laiton, tige, 40); cy(.022, .022, .1, laiton, 0, .975, 0, tige, 16); }
  const ecrou = new T.Group(); rob.add(ecrou); cy(.05, .05, .03, laiton, 0, .936, 0, ecrou, 6);
  // Croisillon
  const croi = new T.Group(); rob.add(croi); cy(.085, .1, .17, chrome, 0, 1.935, 0, croi); for (let i = 0; i < 4; i++) { const a = new T.Group(); a.rotation.y = i * PI / 2 + PI / 4; croi.add(a); const b = cy(.03, .04, .24, chrome, .19, 1.95, 0, a, 24); b.rotation.z = -PI / 2; const s = new T.Mesh(new T.SphereGeometry(.055, 24, 18), chrome); s.position.set(.32, 1.95, 0); s.castShadow = true; a.add(s); }
  const pastille = cy(.075, .075, .03, M("#2f7fd6", .35), 0, 2.03, 0, rob);
  // Joints : même diamètre. L'usé porte l'empreinte du siège et une fente, le neuf est plein.
  const JR = .118, JH = .07, usM = M("#6d6660", .85, 0, { side: 2 }), neufM = M("#ff8a5f", .55, 0, { side: 2 });
  const use = new T.Group(), neuf = new T.Group(); sc.add(use, neuf); { const p = [[.026, JH], [JR, JH], [JR, .014], [.114, .004], [.1095, 0], [.107, .018], [.101, .03], [.088, .031], [.081, .02], [.079, .002], [.072, 0], [.026, 0], [.026, JH]], F = .3; const c = usM.clone(); c.color.set("#4a4440"); tour(p, usM, use, 72, F / 2, 2 * PI - F, .6); for (const s of [-1, 1]) { const f = new T.Mesh(new T.ShapeGeometry(new T.Shape(v2(p))), c); f.rotation.y = s * F / 2 - PI / 2; use.add(f); } const marque = new T.Mesh(new T.RingGeometry(.083, .104, 60, 1, PI / 2 + F / 2, 2 * PI - F), M("#2f2a27", 1, 0, { side: 2 })); marque.rotation.x = PI / 2; marque.position.y = .0285; use.add(marque); for (const [a, l] of [[.9, .016], [1.9, .011], [3.4, .018], [4.4, .01], [5.3, .015]]) { const k = bt(.0035, .004, l, M("#2a2522", 1), Math.sin(a) * .074, .0005, Math.cos(a) * .074, .001, use); k.rotation.y = a + .25; } }
  tour([[.026, JH], [.112, JH], [JR, JH - .006], [JR, .006], [.112, 0], [.026, 0], [.026, JH]], neufM, neuf, 72, 0, 2 * PI, .6);
  // Voile derrière le joint présenté
  const voile = new T.Mesh(new T.PlaneGeometry(30, 20), new T.MeshBasicMaterial({ color: "#081a15", transparent: true, opacity: 0, depthWrite: false })); sc.add(voile); const spot = new T.PointLight("#fff3dd", 0, 6, 1.2); sc.add(spot);

  // --- L'eau : goutte, jet, ondes ---------------------------------------------------------------------------
  const XE = XR + XB, FONDV = -.405, gM = new T.MeshPhysicalMaterial({ color: "#bfe9f7", roughness: .04, transparent: true, opacity: .85, envMapIntensity: 2.2 }); const goutte = tour([[.001, .075], [.012, .05], [.03, .012], [.036, -.012], [.028, -.032], [.001, -.042]], gM, sc, 24);
  const CH = YB - FONDV, prof = []; for (let i = 0; i <= 24; i++) { const t = i / 24; prof.push([.05 * Math.pow(1 + 7 * t, -.2), -t]); } const jet = tour(prof, new T.MeshPhysicalMaterial({ color: "#a9e2f6", roughness: .05, transparent: true, opacity: .74, envMapIntensity: 2 }), sc, 28); jet.castShadow = false;
  const onde = [0, 1, 2].map(() => { const r = new T.Mesh(new T.TorusGeometry(1, .035, 8, 48), new T.MeshBasicMaterial({ color: "#8fd6ee", transparent: true, depthWrite: false })); r.rotation.x = PI / 2; sc.add(r); return r; }); const flaque = new T.Mesh(new T.CircleGeometry(1, 56), new T.MeshPhysicalMaterial({ color: "#7fd0ec", roughness: .05, transparent: true, opacity: .6, depthWrite: false })); flaque.rotation.x = -PI / 2; sc.add(flaque);

  const A = V(0, 0), B = V(0, 0), pos = V(0, 0), vise = V(0, 0), dir = V(0, 0), q1 = new T.Quaternion(), q2 = new T.Quaternion(), eu = new T.Euler(), PAS = .133;
  function poser(q) {
    const tact = o.tact();
    const bas = et(q, .07, .14), zoom = et(q, .235, .315), gros = et(q, .45, .51) * (1 - et(q, .665, .71)), recul = et(q, .79, .86);
    const coupeEau = et(q, .135, .19) * (1 - et(q, .855, .885)), eauOuverte = q < .17 || q > .87;
    // croisillon : purge, remontage bec ouvert, fermeture, puis l'eau
    const ouv = et(q, .205, .235) * (1 - et(q, .815, .84)) + et(q, .905, .95), lev = ouv * .75 * PAS;
    const cr = et(q, .315, .355) - et(q, .775, .805), dev = lin(q, .355, .405) - lin(q, .735, .775), sep = et(q, .403, .448) - et(q, .695, .737), vis = et(q, .295, .32) - et(q, .8, .815);
    const couv = et(q, .255, .3) - et(q, .805, .835);
    levier.rotation.z = coupeEau * PI / 2; sol.intensity = 2.2; sc.environmentIntensity = .42;
    // corps en coupe
    avM.forEach((m) => { m.opacity = 1 - couv; m.depthWrite = couv < .5; }); avant.visible = couv < .99; avant.children.forEach((m) => { m.castShadow = couv < .3; }); faces.visible = eauCol.visible = couv > .01;
    // démontage : la tête monte d'un pas par tour, puis se dégage
    const YT = .25 * dev + .85 * sep, YG = .25 * dev + .53 * sep + lev; tete.position.y = YT; tete.rotation.y = 4.2 * 2 * PI * dev; tige.position.y = YG; tige.rotation.y = tete.rotation.y + ouv * 1.5 * PI + sep * .32 / PAS * 2 * PI;
    ecrou.position.y = YG - .24 * sep; ecrou.rotation.y = tige.rotation.y + sep * 6; croi.position.y = lev * (1 - cr) + 1.14 * cr + lev * cr; croi.rotation.y = ouv * 1.5 * PI; pastille.position.y = 2.03 + lev + 1.14 * cr + .14 * vis; 
    // joint : sous le porte-joint, ou présenté face à nous
    const yj = SIEGE + YG - .17 * sep;
    // caméra
    tact ? (pos.set(.6, 1.0, 14), vise.set(.06, -.38, .3)) : (pos.set(.7, 1.5, 9.4), vise.set(.12, .18, .3));
    tact ? (A.set(.7, .5, 13.2), B.set(.16, -.3, .6)) : (A.set(.9, .6, 8.5), B.set(.16, .1, .6)); pos.lerp(A, bas); vise.lerp(B, bas);
    tact ? (A.set(1.25, 2.3, 10.2), B.set(.92, 1.74, Z)) : (A.set(1.4, 2.4, 7.3), B.set(.86, 2.06, Z)); pos.lerp(A, zoom); vise.lerp(B, zoom);
    tact ? (A.set(.6, 1.0, 14), B.set(.06, -.38, .3)) : (A.set(.7, 1.5, 9.4), B.set(.12, .18, .3)); pos.lerp(A, recul); vise.lerp(B, recul); pos.x += o.tour() * 1.5 * (1 - gros); o.regarder(pos, vise);
    dir.copy(vise).sub(pos).normalize(); const D = 2.4, hv = 2 * D * Math.tan(16 * PI / 180); voile.position.copy(pos).addScaledVector(dir, D + .75); voile.lookAt(pos); voile.material.opacity = gros * .84; voile.visible = gros > .01; spot.position.copy(pos).add(A.set(-.9, .9, -.6)); spot.intensity = gros * 5;
    // le joint quitte l'axe à plat, entre la vis et l'écrou, puis seulement se tourne vers nous
    const pose = (g, e0, dx, dy) => { const e = et(e0, .2, 1); A.set(XR, yj, Z + .42 * c01(e0 / .22)); B.copy(pos).addScaledVector(dir, D); B.y += hv * (tact ? .05 : 0) + dy * hv; B.x += dx * hv; g.position.lerpVectors(A, B, e); g.scale.setScalar(1 + (hv * (tact ? .155 : .27) / JR - 1) * e); q1.setFromEuler(eu.set(0, tige.rotation.y, 0)); q2.setFromEuler(eu.set(-1.2, -.15 + o.souris.x * .4 + o.tour(), 0, "YXZ")); eu.order = "XYZ"; g.quaternion.slerpQuaternions(q1, q2, e); };
    const part = et(q, .585, .625), vient = 1 - et(q, .61, .655); use.visible = q < .625; neuf.visible = q > .611; pose(use, gros, part * 1.3, -part * .5); pose(neuf, gros, vient * 1.3, vient * .5);
    // eau
    const t = o.temps() / 1.35 % 1, fuit = q < .175, g0 = c01(t / .55), ch = Math.max(0, t - .55) * 1.35, yg = YB - .03 - 5.2 * ch * ch; goutte.visible = fuit && yg > FONDV; goutte.position.set(XE, yg, Z); goutte.scale.setScalar(t < .55 ? .15 + .85 * g0 : 1); if (t < .55) goutte.position.y = YB + .03 - .06 * g0;
    const purge = et(q, .212, .222) * (1 - et(q, .228, .25)), deb = Math.max(purge * .4, q > .9 ? c01((lev / PAS / .75 - .06) / .5) : 0), chute = q > .9 ? lin(q, .908, .922) : 1; jet.visible = deb > .01; const ep = Math.sqrt(deb) * (1 + .03 * Math.sin(o.temps() * 23)); jet.scale.set(ep, CH * chute, ep); jet.position.set(XE, YB, Z);
    const imp = deb > .01 && chute > .98; flaque.visible = imp; flaque.position.set(XE - .1, FONDV - .0, Z); const rf = .12 + .2 * deb; flaque.scale.set(rf * 1.25, rf, 1);
    onde.forEach((r, i) => { const ph = imp ? (o.temps() * 1.3 + i / 3) % 1 : (t - .55) * 1.35 - .48 - i * .07, u = imp ? ph : ph / .13; r.visible = imp ? true : fuit && u > 0 && u < 1; const k = .03 + (imp ? .24 * Math.sqrt(deb) : .1) * u; r.scale.set(k, k, .25); r.position.set(XE, FONDV + .006, Z); r.material.opacity = .75 * (1 - u); });
    return { eauOuverte, lev };
  }
  return poser;
}
