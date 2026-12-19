import * as T from "three";
/** Garage : la voiture monte sur le pont, la roue sort, l'étrier bascule, les plaquettes usées laissent la place aux neuves, la voiture redescend. */
export const fond = "#2b3b50";
export default function (o) {
  const { sc, sol, M, bt, cy, c01, et } = o;
  // Cotes en mètres, sol en y = 0, avant de la voiture vers +z. L'axe des roues est x.
  const S = 1.42, G = new T.Group(); G.scale.setScalar(S); G.position.set(0, -2.25, -.35); sc.add(G);
  const b = (w, h, d, m, x, y, z, r = .02, g = G) => bt(w, h, d, m, x, y, z, r, g), c = (r1, r2, h, m, x, y, z, g = G, n = 32) => cy(r1, r2, h, m, x, y, z, g, n), cx = (r1, r2, h, m, x, y, z, g = G, n = 32) => { const k = c(r1, r2, h, m, x, y, z, g, n); k.rotation.z = -Math.PI / 2; return k; };
  const noir = M("#1d2126", .7), gomme = M("#23262a", .88), alu = M("#d5dade", .28, .85), acier = M("#b9c0c6", .32, .9), fonte = M("#7d838a", .5, .75), sombre = M("#33383f", .7, .3);

  const d = (w, h, e, m, x, y, z, _r, g = G) => { const k = new T.Mesh(new T.BoxGeometry(w, h, e), m); k.position.set(x, y, z); k.receiveShadow = true; g.add(k); return k; };
  // Atelier
  const mur = M("#33475f", .92), plinthe = M("#26364a", .9); d(16, 6, .2, mur, 0, 3, -3.1, .005); d(16, .9, .03, plinthe, 0, .45, -2.985, .005);
  d(16, .2, 16, M("#8e969c", .55), 0, -.1, 3, .005); for (const s of [-1, 1]) d(.07, .006, 6.4, M("#f2b72f", .7), s * 1.82, .003, .3, .002); d(3.71, .006, .07, M("#f2b72f", .7), 0, .003, -2.9, .002);
  const porteM = M("#d9dde0", .6), portail = new T.Group(); G.add(portail); for (let i = 0; i < 6; i++) d(2.5, .4, .05, porteM, -.1, .24 + i * .42, -2.96, .02, portail); for (let i = 0; i < 4; i++) { d(.42, .22, .02, M("#8fb4cb", .2), -1 + i * .6, 1.92, -2.93, .02, portail); }
  for (const s of [-1, 1]) d(.1, 2.7, .12, noir, -.1 + s * 1.32, 1.35, -2.95, .01); d(2.74, .12, .12, noir, -.1, 2.7, -2.95, .01);
  const bois = M("#b98a55", .75); for (const y of [1.25, 1.75, 2.25]) d(1.3, .04, .32, bois, 2.35, y, -2.8, .005); for (const x of [1.72, 2.98]) d(.05, 1.6, .3, noir, x, 1.55, -2.8, .005);
  ["#d8452f", "#f2b72f", "#3f86c9", "#e8e4da", "#4d9a6a", "#d8452f", "#3f86c9"].forEach((k, i) => { const x = 1.86 + (i % 4) * .27, y = [1.27, 1.77][i > 3 ? 1 : 0]; d(.15, .24, .12, M(k, .5), x, y + .12, -2.8, .02); c(.025, .025, .05, noir, x + .04, y + .265, -2.8); });
  for (let i = 0; i < 2; i++) { const p = new T.Mesh(new T.TorusGeometry(.21, .085, 16, 40), gomme); p.position.set(2.1 + i * .5, 2.56, -2.78); G.add(p); }
  const neonM = new T.MeshStandardMaterial({ color: "#fff", emissive: "#f4f8ff", emissiveIntensity: 1.6 }); for (const x of [-1.2, 1.2]) { d(.14, .05, 2.6, noir, x, 3.42, -.6, .01); d(.09, .03, 2.5, neonM, x, 3.385, -.6, .01); }

  // Carrosserie : sections le long de z, arrondies, puis passages de roue ouverts au rayon exact
  const lire = (t, z) => { if (z <= t[0][0]) return t[0][1]; for (let i = 1; i < t.length; i++) if (z <= t[i][0]) { const [a, va] = t[i - 1], [d, vd] = t[i], k = (z - a) / (d - a), p0 = i > 1 ? (vd - t[i - 2][1]) / (d - t[i - 2][0]) : (vd - va) / (d - a), p1 = i < t.length - 1 ? (t[i + 1][1] - va) / (t[i + 1][0] - a) : (vd - va) / (d - a), h = d - a, k2 = k * k, k3 = k2 * k; return (2 * k3 - 3 * k2 + 1) * va + (k3 - 2 * k2 + k) * h * p0 + (3 * k2 - 2 * k3) * vd + (k3 - k2) * h * p1; } return t[t.length - 1][1]; };
  const RW = .32, ZW = 1.22, RA = .385, YA = .34;
  const tl = [[-1.97, .56], [-1.93, .7], [-1.8, .79], [-1.4, .85], [0, .862], [1.3, .85], [1.65, .815], [1.85, .74], [1.94, .64], [1.98, .5]], tb = [[-1.97, .4], [-1.9, .3], [-1.6, .22], [-1, .19], [1, .19], [1.6, .2], [1.88, .24], [1.98, .33]], th = [[-1.97, .7], [-1.92, .84], [-1.8, .91], [-1, .93], [.2, .92], [.9, .895], [1.4, .83], [1.7, .765], [1.88, .69], [1.95, .61], [1.98, .52]];
  const peinture = new T.MeshPhysicalMaterial({ color: "#f3b52c", roughness: .34, metalness: .05, clearcoat: .7, clearcoatRoughness: .12, side: T.DoubleSide });
  peinture.onBeforeCompile = (s) => { s.vertexShader = "varying vec3 vP;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvP=position;"); s.fragmentShader = "varying vec3 vP;\n" + s.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
    float dz=abs(vP.z)-${ZW.toFixed(3)};if(abs(vP.x)>.43&&length(vec2(dz,vP.y-${YA.toFixed(3)}))<${RA.toFixed(3)})discard;if(abs(vP.x)>.43&&abs(dz)<${RA.toFixed(3)}&&vP.y<${(YA - .06).toFixed(3)})discard;
    float e=fwidth(vP.y)+.001,e2=fwidth(vP.z)+.001;float noirB=1.-smoothstep(.285-e,.285+e,vP.y);
    float flanc=step(.6,abs(vP.x))*step(.3,vP.y)*step(vP.y,.915);float jz=min(min(abs(vP.z-.76),abs(vP.z+.2)),abs(vP.z+.98)+step(vP.y,.72)*9.);float joint=flanc*(1.-smoothstep(.004,.004+e2,jz));
    float cap=step(.74,vP.y)*step(.98,vP.z)*step(vP.z,1.8)*(1.-smoothstep(.004,.004+e2,abs(abs(vP.x)-(.69-.1*(vP.z-1.)))));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.02,.024),max(noirB,max(joint,cap)*.8));`); };
  const loft = (zs, sec, n, ferme) => { const pos = [], k = [], idx = [], L = ferme ? n : n + 1; for (const z of zs) for (let i = 0; i < L; i++) { const p = sec(z, i / n); pos.push(p[0], p[1], z); k.push(p[2] ?? 0); } const m = zs.length; for (let j = 0; j < m - 1; j++) for (let i = 0; i < n; i++) { const a = j * L + i, d = j * L + (i + 1) % L, e = a + L, f = d + L; idx.push(a, d, e, d, f, e); } for (const [j, s] of [[0, 1], [m - 1, -1]]) { let x = 0, y = 0; for (let i = 0; i < L; i++) { x += pos[(j * L + i) * 3] / L; y += pos[(j * L + i) * 3 + 1] / L; } const ci = pos.length / 3; pos.push(x, y, zs[j]); k.push(0); for (let i = 0; i < (ferme ? n : n); i++) s > 0 ? idx.push(ci, j * L + (i + 1) % L, j * L + i) : idx.push(ci, j * L + i, j * L + (i + 1) % L); } const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("aK", new T.Float32BufferAttribute(k, 1)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  const etages = (a, z, n) => [...Array(n + 1)].map((_, i) => a + (z - a) * i / n), sg = (x, e) => Math.sign(x) * Math.pow(Math.abs(x), e);
  const caisse = new T.Group(); G.add(caisse);
  const zc = [-1.97, -1.955, -1.93, -1.89, ...etages(-1.83, 1.8, 64), 1.85, 1.89, 1.92, 1.945, 1.965, 1.98];
  const bas = new T.Mesh(loft(zc, (z, u) => { const a = u * Math.PI * 2, w = lire(tl, z), y0 = lire(tb, z), y1 = lire(th, z); return [w * sg(Math.cos(a), .42), (y0 + y1) / 2 + (y1 - y0) / 2 * sg(Math.sin(a), .5)]; }, 72, true), peinture); bas.castShadow = bas.receiveShadow = true; caisse.add(bas);
  // Habitacle : une seule coque, vitres dessinées entre les montants
  const tt = [[-1.8, .86], [-1.7, 1.02], [-1.45, 1.3], [-1.15, 1.45], [-.6, 1.5], [-.1, 1.485], [.2, 1.42], [.5, 1.21], [.95, .87]], habitM = new T.MeshPhysicalMaterial({ color: "#f3b52c", roughness: .34, metalness: .05, clearcoat: .7, clearcoatRoughness: .12, side: T.DoubleSide });
  habitM.onBeforeCompile = (s) => { s.vertexShader = "attribute float aK;varying float vK;varying vec3 vP;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvP=position;vK=aK;"); s.fragmentShader = "varying float vK;varying vec3 vP;float bd(float a,float b,float x){float e=fwidth(x)+1e-4;return smoothstep(a-e,a+e,x)*(1.-smoothstep(b-e,b+e,x));}\n" + s.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
    float haut=bd(.955,9.,vP.y);float cote=bd(-1.,.43,vK)*haut*(bd(-.17,.66,vP.z)+bd(-1.32,-.24,vP.z));float pb=bd(.56,2.,vK)*bd(.925,9.,vP.y)*(bd(.24,2.,vP.z)+bd(-3.,-1.24,vP.z));float vit=clamp(cote+pb,0.,1.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.02,.034,.045),vit);`).replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.06,vit);"); };
  const hab = new T.Mesh(loft(etages(-1.8, .95, 46), (z, u) => { const a = u * Math.PI, y1 = Math.max(.87, lire(tt, z)), y = .84 + (y1 - .84) * Math.pow(Math.sin(a), .42), w = .805 - .175 * c01((y - .86) / .62) - .05 * Math.max(0, z - .3); return [w * sg(Math.cos(a), .36), y, Math.min(u, 1 - u) * 2]; }, 60, false), habitM); hab.castShadow = true; caisse.add(hab);
  // Passages de roue, calandre, optiques, rétroviseurs
  const creux = M("#343b44", .95, 0, { side: T.DoubleSide });
  for (const s of [-1, 1]) for (const z of [-ZW, ZW]) { const p = new T.Mesh(new T.CylinderGeometry(RA - .004, RA - .004, .37, 40, 1, true, -.35, Math.PI + .7), creux); p.rotation.z = Math.PI / 2; p.rotation.order = "ZYX"; p.position.set(s * .625, YA, z); caisse.add(p); const fs = new T.Shape(); fs.absarc(0, 0, RA, -.36, Math.PI + .36); const f = new T.Mesh(new T.ShapeGeometry(fs, 32), creux); f.rotation.y = Math.PI / 2; f.position.set(s * .44, YA, z); caisse.add(f); const l = new T.Mesh(new T.TorusGeometry(RA + .004, .019, 10, 48, Math.PI + .5), noir); l.rotation.y = Math.PI / 2; l.rotation.z = 0; l.geometry.rotateZ(-.25); l.position.set(s * .842, YA, z); l.castShadow = true; caisse.add(l); p.userData.p = 1; }
  b(.92, .1, .06, noir, 0, .5, 1.955, .03, caisse); b(1.06, .085, .07, noir, 0, .315, 1.925, .03, caisse); b(.4, .085, .02, M("#f5f6f4", .5), 0, .405, 1.985, .008, caisse); for (const y of [.478, .5, .522]) d(.86, .006, .01, alu, 0, y, 1.985, .002, caisse);
  const phareM = new T.MeshStandardMaterial({ color: "#eef4f7", roughness: .08, metalness: .2, emissive: "#fff0c9", emissiveIntensity: 0 }), halos = []; { const k = document.createElement("canvas"); k.width = k.height = 128; const x = k.getContext("2d"), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, "rgba(255,246,220,1)"); g.addColorStop(.18, "rgba(255,236,190,.6)"); g.addColorStop(.5, "rgba(255,225,160,.14)"); g.addColorStop(1, "rgba(255,225,160,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); const tx = new T.CanvasTexture(k);
    for (const s of [-1, 1]) { const ph = new T.Mesh(new T.SphereGeometry(1, 32, 20), phareM); ph.scale.set(.125, .07, .07); ph.position.set(s * .53, .635, 1.885); ph.rotation.y = s * .42; caisse.add(ph); const tr = new T.Mesh(new T.TorusGeometry(1, .13, 12, 40), noir); tr.scale.set(.122, .068, .1); tr.position.set(s * .533, .635, 1.895); tr.rotation.y = s * .42; caisse.add(tr); const h = new T.Sprite(new T.SpriteMaterial({ map: tx, transparent: true, blending: T.AdditiveBlending, depthWrite: false })); h.position.set(s * .55, .635, 2.02); h.scale.setScalar(.95); caisse.add(h); halos.push(h); } }
  for (const s of [-1, 1]) { const r = new T.Mesh(new T.SphereGeometry(1, 24, 16), peintureSimple()); r.scale.set(.085, .06, .05); r.position.set(s * .93, .985, .6); r.castShadow = true; caisse.add(r); b(.1, .025, .04, noir, s * .85, .955, .6, .008, caisse); for (const z of [-.06, -.86]) b(.02, .022, .13, noir, s * .862, .8, z, .008, caisse); const f = b(.1, .1, .05, M("#c22f24", .3), s * .62, .74, -1.9, .02, caisse); f.rotation.y = s * -.3; }
  function peintureSimple() { return M("#f3b52c", .34, .05); }
  const sp = new T.SpotLight("#ffedc4", 0, 9, .5, .7, 1.2); sp.position.set(0, .7, 1.9); sp.target.position.set(0, -.3, 5); caisse.add(sp, sp.target);

  // Roues
  const pneuG = new T.LatheGeometry([[.222, -.088], [.27, -.096], [.305, -.09], [.319, -.07], [.32, 0], [.319, .07], [.305, .09], [.27, .096], [.222, .088]].map(([r, y]) => new T.Vector2(r, y)), 56); pneuG.rotateZ(-Math.PI / 2);
  const jante = new T.LatheGeometry([[.2, -.085], [.222, -.09], [.222, -.084], [.207, -.07], [.205, .04], [.212, .07], [.222, .084], [.224, .09], [.214, .09]].map(([r, y]) => new T.Vector2(r, y)), 56); jante.rotateZ(-Math.PI / 2); const janteM = M("#cfd5da", .3, .8, { side: T.DoubleSide });
  const roue = () => { const g = new T.Group(); for (const [a, m] of [[pneuG, gomme], [jante, janteM]]) { const k = new T.Mesh(a, m); k.castShadow = k.receiveShadow = true; g.add(k); } for (let i = 0; i < 3; i++) { const t = new T.Mesh(new T.TorusGeometry(.3195, .0035, 6, 56), noir); t.rotation.y = Math.PI / 2; t.position.x = (i - 1) * .04; g.add(t); }
    cx(.075, .075, .022, janteM, -.009, 0, 0, g); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + Math.PI / 2, h = new T.Group(); h.rotation.x = -a + Math.PI / 2; const f = new T.Shape(); f.moveTo(-.034, .055); f.lineTo(-.021, .212); f.lineTo(.021, .212); f.lineTo(.034, .055); f.closePath(); const k = new T.Mesh(new T.ExtrudeGeometry(f, { depth: .022, bevelEnabled: true, bevelSize: .005, bevelThickness: .005, bevelSegments: 2 }), janteM); k.rotation.y = Math.PI / 2; k.rotation.z = 0; k.geometry.translate(0, 0, 0); k.position.x = -.005; k.castShadow = true; const p = k.geometry.attributes.position; for (let j = 0; j < p.count; j++) p.setZ(j, p.getZ(j) + c01((p.getY(j) - .07) / .13) * .058); k.geometry.computeVertexNormals(); h.add(k); g.add(h); }
    cx(.027, .03, .02, noir, .012, 0, 0, g); return g; };
  const XR = .748, roues = []; for (const [s, z] of [[-1, ZW], [-1, -ZW], [1, -ZW]]) { const r = roue(); r.position.set(s * XR, RW, z); if (s < 0) r.rotation.y = Math.PI; G.add(r); roues.push(r); } const rav = roue(); G.add(rav);
  const visM = M("#9aa2a9", .3, .9), vis = [...Array(5)].map(() => { const g = new T.Group(); cx(.0105, .0105, .026, visM, .013, 0, 0, g, 6); cx(.0065, .0065, .045, visM, -.02, 0, 0, g, 12); G.add(g); return g; });

  // Frein avant gauche (x > 0). r, angle a : 0 = vers l'avant (+z), positif vers le haut.
  const train = new T.Group(); G.add(train); const XD = .665, ED = .013, RD = .165, P = .007, NEUF = .02, USE = .003;
  const sect = (r1, r2, a0, a1, e, m, g, x = 0, trou) => { const f = new T.Shape(), n = 16; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; i ? f.lineTo(-r2 * Math.cos(a), r2 * Math.sin(a)) : f.moveTo(-r2 * Math.cos(a), r2 * Math.sin(a)); } for (let i = n; i >= 0; i--) { const a = a0 + (a1 - a0) * i / n; f.lineTo(-r1 * Math.cos(a), r1 * Math.sin(a)); } f.closePath(); const bv = Math.min(.0025, e * .2), G2 = new T.ExtrudeGeometry(f, { depth: e - 2 * bv, bevelEnabled: true, bevelSize: bv, bevelThickness: bv, bevelOffset: -bv, bevelSegments: 2 }); G2.rotateY(Math.PI / 2); G2.translate(bv, 0, 0); const k = new T.Mesh(G2, m); k.position.x = x; k.castShadow = k.receiveShadow = true; g.add(k); return k; };
  const disqueM = M("#c9ced2", .24, .95); for (const s of [-1, 1]) { const k = cx(RD, RD, .009, disqueM, XD + s * (ED - .0045), 0, 0, train, 64); } for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2, k = d(.009, .05, .005, fonte, XD, Math.sin(a) * .135, Math.cos(a) * .135, 0, train); k.rotation.x = Math.PI / 2 - a; } cx(.11, .11, .01, fonte, XD, 0, 0, train);
  for (const r of [.105, .118, .13, .142, .153]) { const t = new T.Mesh(new T.TorusGeometry(r, .0009, 4, 64), fonte); t.rotation.y = Math.PI / 2; t.position.x = XD + ED; train.add(t); }
  const XM = XR - .02; cx(.078, .078, XM - XD - ED, fonte, (XM + XD + ED) / 2, 0, 0, train, 48); cx(.03, .032, .02, acier, XM + .008, 0, 0, train); for (let i = 0; i < 5; i++) { const a = (i + .5) / 5 * Math.PI * 2 + Math.PI / 2; cx(.0075, .0075, .002, noir, XM + .0005, Math.sin(a) * .05, Math.cos(a) * .05, train, 16); }
  b(.1, .2, .11, sombre, .55, 0, -.01, .03, train); cx(.05, .05, .1, sombre, .6, 0, 0, train); c(.026, .026, .4, sombre, .53, .25, -.03, train); const ress = new T.Mesh(new T.TubeGeometry(new (class extends T.Curve { getPoint(t) { const a = t * Math.PI * 10; return new T.Vector3(Math.cos(a) * .055, t * .26, Math.sin(a) * .055); } })(), 140, .008, 8), M("#d8452f", .45, .3)); ress.position.set(.53, .17, -.03); ress.castShadow = true; train.add(ress); const bras = b(.3, .035, .08, sombre, .47, -.12, -.02, .015, train);
  const fr = new T.Group(); fr.rotation.x = -.16; train.add(fr);                         // l'ensemble étrier, légèrement vers le haut
  const A = 26 * Math.PI / 180, B = 31 * Math.PI / 180, C = 39 * Math.PI / 180;
  for (const s of [-1, 1]) sect(.168, .192, s > 0 ? B : -C, s > 0 ? C : -B, .124, fonte, fr, .598); for (const s of [-1, 1]) sect(.088, .19, s > 0 ? B : -C, s > 0 ? C : -B, .012, fonte, fr, .596); sect(.076, .096, -C, C, .012, fonte, fr, .596);
  const plaqM = M("#8d979f", .5, .5), garnU = M("#8a5a42", .95), garnN = M("#d9825a", .95); const plaquette = (ep, cote, m) => { const g = new T.Group(), k = new T.Group(); sect(.102, .162, -A, A, P, plaqM, k, ep); sect(.108, .159, -A * .9, A * .9, ep, m, k, 0); if (cote < 0) { k.rotation.y = Math.PI; k.scale.z = -1; } g.add(k); fr.add(g); g.userData = { cote, x0: XD + cote * ED }; return g; };
  const usees = [plaquette(USE, 1, garnU), plaquette(USE, -1, garnU)], neuves = [plaquette(NEUF, 1, garnN), plaquette(NEUF, -1, garnN)];
  // Étrier flottant, pivot sur la colonnette du haut
  const RP = .181, AP = 35 * Math.PI / 180, zp = RP * Math.cos(AP), yp = RP * Math.sin(AP), pivot = new T.Group(), etr = new T.Group(); pivot.position.set(0, yp, zp); fr.add(pivot); pivot.add(etr); const corps = new T.Group(); corps.position.set(0, -yp, -zp); etr.add(corps);
  const etM = M("#cf3f2d", .42, .25), XF = XD + ED + NEUF + P, XH = XD - ED - NEUF - P - .003; sect(.171, .199, -A, A, XF + .02 - (XH - .05), etM, corps, XH - .05); sect(.135, .199, -A, A, .02, etM, corps, XF); for (const s of [-1, 1]) sect(.112, .15, s > 0 ? 7 * Math.PI / 180 : -22 * Math.PI / 180, s > 0 ? 22 * Math.PI / 180 : -7 * Math.PI / 180, .02, etM, corps, XF);
  sect(.104, .199, -A, A, .022, etM, corps, XH - .022); cx(.036, .034, .04, etM, XH - .04, 0, .135, corps); cx(.009, .009, .05, acier, XH - .03, yp, zp, corps); const visB = cx(.009, .009, .03, acier, XH - .035, -yp, zp, corps, 6); const oreille = sect(.17, .192, A, AP + .07, .012, etM, corps, XH - .02), or2 = sect(.17, .192, -AP - .07, -A, .012, etM, corps, XH - .02);
  const piston = cx(.027, .027, 1, acier, 0, 0, .135, corps); const flex = [new T.Vector3(.6, 0, .13), new T.Vector3(.5, .05, .16), new T.Vector3(.5, .2, .06), new T.Vector3(.5, .3, -.02)];

  // Pont à deux colonnes
  const pontM = M("#2f74c8", .45), pontF = M("#235a9e", .5); const chariots = [-1, 1].map((s) => { b(.46, .03, .5, pontF, s * 1.46, .015, 0, .01); b(.2, 2.72, .05, pontM, s * 1.46, 1.39, -.13, .01); b(.2, 2.72, .05, pontM, s * 1.46, 1.39, .13, .01); b(.05, 2.72, .3, pontF, s * 1.55, 1.39, 0, .01); b(.28, .06, .36, pontF, s * 1.46, 2.77, 0, .01); c(.022, .022, 2.6, acier, s * 1.49, 1.4, 0); b(.03, .25, .16, noir, s * 1.585 - s * .0, 1.35, .2, .01);
    const g = new T.Group(); G.add(g); b(.2, .42, .19, sombre, s * 1.42, .22, 0, .01, g); b(.14, .1, .42, M("#f2b72f", .5), s * 1.27, .1, 0, .015, g); const br = [-1, 1].map((v) => { const p = new T.Group(); p.position.set(s * 1.2, .1, v * .14); g.add(p); c(.045, .045, .12, acier, 0, 0, 0, p); const L = Math.hypot(1.2 - .7, .74 - .14); b(.075, .06, L * .62, M("#f2b72f", .5), 0, 0, L * .31, .012, p); b(.055, .042, L * .5, acier, 0, 0, L * .74, .01, p); c(.045, .045, .03, sombre, 0, .03, L, p); c(.058, .058, .03, noir, 0, .063, L, p); return { p, v, s }; }); return { g, br }; });
  const DIR = Math.atan2(1.2 - .7, .74 - .14);

  const balad = new T.PointLight("#fff2dc", 0, 5, 1.3); sc.add(balad);      // baladeuse du mécanicien
  // Servante : les vis et les plaquettes y attendent
  const sv = new T.Group(); sv.position.set(1.98, 0, 1.3); G.add(sv); const svM = M("#d8452f", .45); b(.46, .56, .36, svM, 0, .42, 0, .025, sv); for (let i = 0; i < 4; i++) { d(.41, .1, .012, M("#e25a43", .45), 0, .22 + i * .128, .184, .006, sv); d(.28, .014, .02, alu, 0, .25 + i * .128, .196, .005, sv); } for (const x of [-.18, .18]) for (const z of [-.13, .13]) { const r = cx(.05, .05, .03, noir, x, .05, z, sv); r.position.y = .05; c(.015, .015, .07, acier, x, .12, z, sv); } const YT = .705; b(.46, .012, .36, noir, 0, YT, 0, .005, sv); for (const [w, d, x, z] of [[.48, .014, 0, .18], [.48, .014, 0, -.18], [.014, .37, .234, 0], [.014, .37, -.234, 0]]) b(w, .035, d, svM, x, YT + .012, z, .005, sv);

  const V1 = new T.Vector3(), V2 = new T.Vector3(), pos = new T.Vector3(), vise = new T.Vector3(), W = (x, y, z) => [x * S, y * S - 2.25, z * S - .35], mix = (a, d, k) => a + (d - a) * k;
  const etape = (x, p, v) => { pos.lerp(V1.set(...p), x); vise.lerp(V2.set(...v), x); };
  const HT = 1.08, YAW = 1.0;
  function poser(q) {
    const tact = o.tact(), t = o.temps();
    // pont : bras calés, chariot qui monte ; la caisse ne part qu'au contact, les roues quand la suspension est détendue
    const cale = et(q, .07, .13) * (1 - et(q, .925, .955)), h = HT * et(q, .135, .27) * (1 - et(q, .83, .92)), leve = Math.max(0, h - .012), yR = RW + Math.max(0, leve - .07);
    for (const k of chariots) { k.g.position.y = h; for (const { p, v, s } of k.br) p.rotation.y = v > 0 ? -s * DIR * cale : Math.PI + s * DIR * cale; }
    caisse.position.y = leve; roues.forEach((r) => { r.position.y = yR; }); train.position.set(0, yR, ZW);
    // vis puis roue ; au retour, la roue puis les vis
    const sort = et(q, .345, .395) * (1 - et(q, .755, .8)), file = et(q, .39, .425) * (1 - et(q, .725, .76));
    rav.position.set(XR + sort * .62 + file * .3, mix(yR, RW, file), ZW - file * .55); rav.rotation.x = 0;
    vis.forEach((g, i) => { const d = i * .004, dev = et(q, .295 + d, .32 + d) * (1 - et(q, .805 + d, .825 + d)), vol = et(q, .32 + d, .345 + d) * (1 - et(q, .78 + d, .805 + d)), a = (i + .5) / 5 * Math.PI * 2 + Math.PI / 2, x0 = XM + .0235 + dev * .07, y0 = yR + Math.sin(a) * .05, z0 = ZW + Math.cos(a) * .05, x1 = sv.position.x - .15 + i * .035, y1 = YT + .02, z1 = sv.position.z + .1; g.position.set(mix(x0, x1, vol), mix(y0, y1, vol) + Math.sin(vol * Math.PI) * .12, mix(z0, z1, vol)); g.rotation.set(-dev * 14, 0, 0); g.rotation.z = vol * Math.PI / 2; });
    // étrier : il bascule, le piston recule, puis il se referme sur des plaquettes plus épaisses
    const ouvre = et(q, .435, .475) * (1 - et(q, .695, .735)), recule = et(q, .625, .655), f = mix(USE, NEUF, recule); corps.position.x = f - NEUF; pivot.rotation.x = -ouvre * 2.05; const xp = XH - .03, bout = XD - ED - f - P - (f - NEUF); piston.scale.y = bout - xp; piston.position.x = (bout + xp) / 2; visB.visible = true;
    // plaquettes : sortie radiale, comparaison, échange
    const sU = et(q, .475, .505), mU = et(q, .5, .53), pU = et(q, .6, .64), aN = et(q, .51, .55), vN = et(q, .64, .67), rN = et(q, .665, .695);
    // à l'écran, chaque paire est posée face à face, tranche vers la caméra (caméra du gros plan à YC degrés de l'axe z)
    const montre = (g, k, TH, ecart, m) => { const cote = g.userData.cote, u = k + cote * ecart, dx = .34 * Math.sin(YAW) + u * Math.cos(YAW), dz = .13 + .34 * Math.cos(YAW) - u * Math.sin(YAW), th = TH * m; return [XD + dx - Math.sin(th) * .135, -.015, dz - Math.cos(th) * .135, th]; };
    usees.forEach((g, i) => { const [X, Y, Z, th] = montre(g, -.085, YAW, .02, mU); g.visible = pU < 1; g.position.set(mix(g.userData.x0, X, mU) + pU * .1, mix(0, Y, mU) - pU * .6, mix(mix(0, .12, sU), Z, mU)); g.rotation.y = th; });
    neuves.forEach((g, i) => { const m = 1 - vN, [X, Y, Z, th] = montre(g, .075, YAW, .02, m), ar = 1 - aN; g.visible = q > .505; g.position.set(mix(X, g.userData.x0, vN) + ar * .5, mix(Y, 0, vN) - ar * .6, mix(mix(Z, .12, vN), 0, rN)); g.rotation.y = th; });
    // phares : le moteur est remis en route une fois la voiture au sol
    const ph = et(q, .958, .975); phareM.emissiveIntensity = ph * 2.6; halos.forEach((k) => { k.material.opacity = ph * .95; k.visible = ph > .01; }); sp.intensity = ph * 16; sol.intensity = 2.15 - ph * .45;
    // caméra
    const L = tact ? 1.7 : 1.13; pos.set(3.5 * L, 1.15 * L, 9.4 * L); vise.set(tact ? .1 : .12, tact ? -.35 : -.25, 0);
    etape(et(q, .1, .25), [3.9 * L, .2 * L, 9.6 * L], [tact ? .1 : .12, tact ? .05 : -.1, 0]);
    const yH = RW + HT - .082, D = tact ? 1.22 : 1; const r1 = W(.8, yH, ZW), r2 = W(.74, yH + .0, ZW + .12);
    etape(et(q, .265, .33), [r1[0] + 4.1 * D, r1[1] + .5, r1[2] + 3.1 * D], r1);
    const gros = (d, dx, dy, dz) => [[r2[0] + dx + d * Math.sin(YAW) * .97, r2[1] + dy + d * .24, r2[2] + dz + d * Math.cos(YAW) * .97], [r2[0] + dx, r2[1] + dy, r2[2] + dz]];
    etape(et(q, .4, .455), ...gros(2.05 * D, 0, .02, -.04));
    etape(et(q, .5, .54), ...gros(1.5 * D, .3, .02, .25));
    etape(et(q, .61, .66), ...gros(2.05 * D, 0, .02, -.04));
    balad.position.set(r2[0] + 1.5, r2[1] + .75, r2[2] + .9); balad.intensity = 5 * et(q, .39, .44) * (1 - et(q, .75, .79));
    etape(et(q, .725, .77), [r1[0] + 4.1 * D, r1[1] + .5, r1[2] + 3.1 * D], r1);
    etape(et(q, .825, .925), [2.9 * L, .75 * L, 9.5 * L], [tact ? .1 : .12, tact ? -.35 : -.25, 0]);
    o.rd.domElement.parentNode?.style.setProperty("--ombre", et(q, .27, .33) * (1 - et(q, .83, .9)));
    o.regarder(pos, vise); return { h, leve, yR, f, bout };
  }
  return poser;
}
