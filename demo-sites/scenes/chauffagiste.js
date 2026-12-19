import * as T from "three";
/** Chauffagiste : la pièce froide, le radiateur en coupe, l'air piégé qu'on purge, l'eau qui monte, la chaleur qui suit. */
export const fond = "#3b4358";
export default function (o) {
  const { sc, sol, rd, M, bt, cy, c01, et } = o; rd.localClippingEnabled = true;
  const alea = (i) => { const x = Math.sin(i * 91.7 + 4.3) * 43758.5453; return x - Math.floor(x); };
  const SOL = -2.3, YB = -1.72, YT = -.36, N = 8, PAS = .3, R = .128, r = .098, Rh = .1, rh = .07, ZR = .42, YC = YT + R - Rh, px = (i) => (i - (N - 1) / 2) * PAS, BOUT = px(N - 1) + R;

  const hemi = new T.HemisphereLight("#7ea6ff", "#4a5f96", 1); sc.add(hemi); const hF = new T.Color("#6f9cff"), hC = new T.Color("#ffd9ae"), gF = new T.Color("#3d5590"), gC = new T.Color("#a8643c");
  // Murs, percés d'une fenêtre
  const mur = M("#a97668", .92), bas = M("#8a5750", .9), blanc = M("#f3eadb", .6), bois = M("#a66e42", .6), boisF = M("#7a4c2c", .65); const F = { x: 1.18, b: .34, h: 2.5 };
  for (const s of [-1, 1]) bt(9, 12, .3, mur, s * (F.x + 4.5), 2, -.15, .005); bt(2 * F.x + .02, 4.6, .3, mur, 0, F.h + 2.3, -.15, .005); bt(2 * F.x + .02, 3.4, .3, mur, 0, F.b - 1.7, -.15, .005);
  bt(20, .26, .05, blanc, 0, SOL + .13, .03, .01); bt(20, .06, .06, bas, 0, -.02, .02, .01); bt(20, 2.0, .02, bas, 0, -1.04, .008, .005);
  for (let i = 0; i < 30; i++) bt(.395, .1, 9, M(["#a06a41", "#95603a", "#aa7349"][Math.floor(alea(i) * 3)], .6), -6 + i * .4, SOL - .05, 4.2, .006);
  const tapis = new T.Mesh(new T.CylinderGeometry(1.75, 1.75, .03, 64), M("#e9d7b5", 1)); tapis.scale.z = .5; tapis.position.set(-.1, SOL + .015, 1.75); tapis.receiveShadow = true; sc.add(tapis); const lis = new T.Mesh(new T.TorusGeometry(1.5, .02, 8, 64), M("#c9583f", .9)); lis.rotation.x = Math.PI / 2; lis.scale.set(1, .5, .6); lis.position.set(-.1, SOL + .03, 1.75); sc.add(lis);
  // Fenêtre et dehors
  for (const s of [-1, 1]) bt(.12, F.h - F.b + .1, .16, blanc, s * (F.x - .04), (F.h + F.b) / 2, -.1, .015); bt(2 * F.x + .1, .12, .16, blanc, 0, F.h - .02, -.1, .015); bt(2 * F.x + .3, .09, .42, blanc, 0, F.b, .06, .02); bt(.08, F.h - F.b, .1, blanc, 0, (F.h + F.b) / 2, -.1, .01); bt(2 * F.x, .06, .08, blanc, 0, 1.72, -.1, .01);
  const cielM = new T.MeshBasicMaterial({ color: "#2b4168" }), ciel = new T.Mesh(new T.PlaneGeometry(24, 12), cielM); ciel.position.set(0, 2, -9); sc.add(ciel);
  const neigeM = new T.MeshBasicMaterial({ color: "#8fa6cc" }), sapinM = new T.MeshBasicMaterial({ color: "#22405a" }), sapinB = new T.MeshBasicMaterial({ color: "#a8bbdb" });
  for (let i = 0; i < 4; i++) { const c = new T.Mesh(new T.SphereGeometry(1, 32, 16), neigeM); c.scale.set(3, 1.1, 1); c.position.set(-4.5 + i * 3, -.45 + (i % 2) * .25, -7.5 + (i % 2)); sc.add(c); }
  for (const [x, y, s, z] of [[-1.5, .55, 1, -5], [-.85, .35, .7, -4.6], [1.35, .5, .9, -5], [2, .35, .75, -4.8]]) for (let k = 0; k < 3; k++) { const c = new T.Mesh(new T.ConeGeometry((.42 - k * .1) * s, .55 * s, 20), sapinM); c.position.set(x, y + k * .3 * s, z); sc.add(c); const b = new T.Mesh(new T.ConeGeometry((.2 - k * .05) * s, .24 * s, 20), sapinB); b.position.set(x, y + (k * .3 + .17) * s, z + .02); sc.add(b); }
  const NF = 130, flocons = new T.InstancedMesh(new T.SphereGeometry(.022, 8, 6), new T.MeshBasicMaterial({ color: "#eef4ff" }), NF), ob = new T.Object3D(); flocons.frustumCulled = false; sc.add(flocons);
  // Givre : il fond du centre vers les bords, par seuil sur une carte dessinée ici
  const gc = document.createElement("canvas"); gc.width = 512; gc.height = 480; { const x = gc.getContext("2d"), im = x.createImageData(512, 480); for (let j = 0; j < 480; j++) for (let i = 0; i < 512; i++) { const u = Math.abs(i - 256) % 256, dx = Math.min(u, 256 - u) / 128, dy = Math.min(j, 480 - j) / 240, b = Math.min(dx, dy * 1.5), n = .5 + .5 * Math.sin(i * .11 + 3 * Math.sin(j * .05)) * Math.sin(j * .13 + 2 * Math.sin(i * .07)), f = Math.random(); const v = c01(1.02 - b * .9 + (n - .5) * .34 + (f - .5) * .12), k = (j * 512 + i) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = 255; im.data[k + 3] = v * 255; } x.putImageData(im, 0, 0); }
  const gt = new T.CanvasTexture(gc), givreM = new T.MeshBasicMaterial({ map: gt, color: "#dbe8fa", transparent: true, alphaTest: .3, depthWrite: false }), givre = new T.Mesh(new T.PlaneGeometry(2 * F.x - .1, F.h - F.b), givreM); givre.position.set(0, (F.h + F.b) / 2, -.12); sc.add(givre);
  // Sur la tablette et au mur
  cy(.12, .09, .2, M("#e3a23a", .7), -.78, F.b + .145, .08); const fe = new T.SphereGeometry(1, 16, 12); for (let i = 0; i < 9; i++) { const f = new T.Mesh(fe, M(i % 2 ? "#4d8b5d" : "#3b744c", .7)); const a = i * 2.4; f.scale.set(.035, .17 + (i % 3) * .03, .012); f.position.set(-.78 + Math.cos(a) * .08, F.b + .36, .08 + Math.sin(a) * .06); f.rotation.set(Math.sin(a) * .45, a, -Math.cos(a) * .45); f.castShadow = true; sc.add(f); }
  const TX = 1.74, TB = .72, TH = 1.15; bt(.36, 1.62, .06, M("#f7edda", .6), TX, 1.28, .03, .06); const tube = cy(.045, .045, TH + .06, M("#dfe6ea", .2), TX, TB + TH / 2, .07); const merc = M("#e0452e", .4), colo = cy(.032, .032, 1, merc, TX, 1, .095); const bul = new T.Mesh(new T.SphereGeometry(.075, 24, 16), merc); bul.position.set(TX, TB - .02, .09); sc.add(bul);
  const deg = (t) => TB + .08 + (t - 10) / 15 * (TH - .1); for (let t = 10; t <= 25; t += 1) bt(t % 5 ? .04 : .07, .008, .006, M("#5c4a3c"), TX - .1, deg(t), .063, .001);
  { const k = document.createElement("canvas"); k.width = 128; k.height = 512; const x = k.getContext("2d"); x.font = "700 44px system-ui,sans-serif"; x.fillStyle = "#5c4a3c"; x.textAlign = "center"; x.textBaseline = "middle"; const h = 1.3; for (const t of [10, 15, 20, 25]) x.fillText(t, 64, 512 * (1 - (deg(t) - .65) / h)); const tx = new T.CanvasTexture(k); tx.colorSpace = T.SRGBColorSpace; const p = new T.Mesh(new T.PlaneGeometry(.325 * .8, h), new T.MeshBasicMaterial({ map: tx, transparent: true })); p.position.set(TX + .105, .65 + h / 2, .063); sc.add(p); }

  // Vue thermique : la couleur vient de la hauteur du front de chaleur
  const uF = { value: 0 }, uMax = { value: 1 }, uVue = { value: 0 };
  const thermique = (m, eau) => { m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uF, uMax, uVue }); s.vertexShader = "varying float vHy;\n" + s.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\nvHy=(modelMatrix*vec4(transformed,1.)).y;"); s.fragmentShader = "varying float vHy;uniform float uF,uMax,uVue;\n" + s.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>\nfloat ch=uMax*(1.-smoothstep(uF-.22,uF+.22,vHy));vec3 th=ch<.5?mix(vec3(.05,.27,.62),vec3(.95,.5,.08),ch*2.):mix(vec3(.95,.5,.08),vec3(.86,.07,.03),ch*2.-1.);diffuseColor.rgb=mix(diffuseColor.rgb,th,${eau ? "1." : "uVue*.72"});`).replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\ntotalEmissiveRadiance+=th*(.12+.4*ch)*${eau ? "1." : "uVue*.45"};`); }; m.customProgramCacheKey = () => "th" + (eau ? 1 : 0); return m; };
  const email = thermique(M("#f2e8d6", .38)), dosM = thermique(M("#5a5f68", .6, .3, { side: T.DoubleSide })), trancheM = thermique(M("#d9dde0", .35, .6)), avantM = thermique(M("#f2e8d6", .38, 0, { transparent: true }));
  const rad = new T.Group(); rad.position.z = ZR; sc.add(rad);
  const pilule = (ra, deb) => { const p = []; for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + i / 10 * Math.PI / 2; p.push(new T.Vector2(Math.max(.0001, ra * Math.cos(a)), YB + ra * Math.sin(a))); } for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI / 2; p.push(new T.Vector2(Math.max(.0001, ra * Math.cos(a)), YT + ra * Math.sin(a))); } return new T.LatheGeometry(p, deb === null ? 36 : 22, deb ?? 0, deb === null ? Math.PI * 2 : Math.PI); };
  const moyeu = (ra, deb, l) => { const g = new T.CylinderGeometry(ra, ra, l, deb === null ? 32 : 18, 1, true, deb ?? 0, deb === null ? Math.PI * 2 : Math.PI); g.rotateZ(Math.PI / 2); return g; };
  // Après rotation z de 90°, l'angle 0 (z+) reste z+ : avant = [-90°, 90°], arrière = [90°, 270°]
  const avant = new T.Group(); rad.add(avant); const gA = pilule(R, -Math.PI / 2), gD = pilule(R, Math.PI / 2), gI = pilule(r, Math.PI / 2), hA = moyeu(Rh, -Math.PI / 2, PAS), hD = moyeu(Rh, Math.PI / 2, PAS), hI = moyeu(rh, Math.PI / 2, PAS + .12);
  const pose = (g, m, x, y, p) => { const b = new T.Mesh(g, m); b.position.set(x, y, 0); b.receiveShadow = true; p.add(b); return b; };
  for (let i = 0; i < N; i++) { pose(gA, avantM, px(i), 0, avant).castShadow = true; pose(gD, email, px(i), 0, rad).castShadow = true; pose(gI, dosM, px(i), 0, rad); if (i < N - 1) for (const y of [YB, YC]) { pose(hA, avantM, px(i) + PAS / 2, y, avant); pose(hD, email, px(i) + PAS / 2, y, rad); pose(hI, dosM, px(i) + PAS / 2, y, rad); } }
  // Tranche coupée : silhouette extérieure moins cavité
  const contour = (a, b, C) => { const k = new C(), al = Math.asin(b / a), pts = []; for (const [i, d] of [[N - 1, 0], [0, Math.PI / 2]]) for (let j = 0; j <= 12; j++) { const t = d + Math.PI / 2 * j / 12; pts.push([px(i) + a * Math.cos(t), YT + a * Math.sin(t)]); } for (let i = 0; i < N; i++) { const d = i ? Math.PI + al : Math.PI, f = i === N - 1 ? Math.PI * 2 : Math.PI * 2 - al; for (let j = 0; j <= 12; j++) { const t = d + (f - d) * j / 12; pts.push([px(i) + a * Math.cos(t), YB + a * Math.sin(t)]); } } pts.forEach(([x, y], i) => i ? k.lineTo(x, y) : k.moveTo(x, y)); k.closePath(); return k; };
  const rect = (x1, y1, x2, y2, C) => { const k = new C(); k.moveTo(x1, y1); k.lineTo(x2, y1); k.lineTo(x2, y2); k.lineTo(x1, y2); k.closePath(); return k; };
  const tranche = new T.Group(); rad.add(tranche); const ext = { depth: .006, bevelEnabled: false }, ts = contour(R, Rh, T.Shape); ts.holes.push(contour(r, rh, T.Path)); const morceaux = [ts]; for (let i = 0; i < N - 1; i++) { const g = rect(px(i) + r, YB + rh, px(i + 1) - r, YC - rh, T.Shape); g.holes.push(rect(px(i) + R, YB + Rh, px(i + 1) - R, YC - Rh, T.Path)); morceaux.push(g); }
  pose(new T.ExtrudeGeometry(morceaux, ext), trancheM, 0, 0, tranche).position.z = -.003;
  // Eau : volume complet, coupé au niveau réel
  const plan = new T.Plane(new T.Vector3(0, -1, 0), 0), eauM = thermique(new T.MeshStandardMaterial({ color: "#fff", roughness: .12, clippingPlanes: [plan] }), true), surfM = new T.MeshStandardMaterial({ color: "#eaf6ff", roughness: .1, emissive: "#8fc4ea", emissiveIntensity: .35 }), eau = new T.Group(); rad.add(eau);
  const gE = pilule(r - .006, null), hE = moyeu(rh - .006, null, PAS); for (let i = 0; i < N; i++) { pose(gE, eauM, px(i), 0, eau); if (i < N - 1) for (const y of [YB, YC]) pose(hE, eauM, px(i) + PAS / 2, y, eau); }
  const disques = [...Array(N)].map((_, i) => { const d = pose(new T.CircleGeometry(1, 32), surfM, px(i), 0, eau); d.rotation.x = -Math.PI / 2; return d; });
  // Robinet, té de réglage, tuyaux, pieds
  const piedM = M("#f2e8d6", .38), laiton = M("#cfa14a", .3, 1), chrome = M("#dfe4e8", .22, 1), plast = M("#f7f4ee", .45), cuivre = M("#c57a4c", .35, .9);
  for (const s of [-1, 1]) { const x = s * (BOUT + .16); const h = cy(.05, .05, .2, chrome, s * (BOUT + .06), YB, 0, rad); h.rotation.z = Math.PI / 2; cy(.075, .075, .17, chrome, x, YB, 0, rad); cy(.038, .038, YB - SOL, cuivre, x, (YB + SOL) / 2, 0, rad); cy(.075, .075, .02, blanc, x, SOL + .01, 0, rad); }
  const tete = cy(.085, .095, .24, plast, -(BOUT + .16), YB + .2, 0, rad); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; bt(.014, .2, .014, plast, -(BOUT + .16) + Math.cos(a) * .094, YB + .2, Math.sin(a) * .094, .004, rad); } cy(.055, .055, .06, chrome, BOUT + .16, YB + .11, 0, rad);
  for (const i of [1, N - 2]) { bt(.07, .3, .16, piedM, px(i), SOL + .15 + .3, 0, .02, rad); bt(.12, .34, .2, piedM, px(i), SOL + .17, 0, .03, rad); }
  for (const s of [-1, 1]) { const b = cy(.07, .07, .06, chrome, s * (BOUT + .02), YC, 0, rad, 6); b.rotation.z = Math.PI / 2; }
  // Purgeur : vis à carré dans l'axe, petit bec tourné vers le bas
  const PX = BOUT + .12, pu = cy(.036, .036, .14, laiton, PX, YC, 0, rad); pu.rotation.z = Math.PI / 2; cy(.014, .018, .07, laiton, PX + .02, YC - .06, 0, rad); const vis = bt(.06, .028, .028, chrome, PX + .09, YC, 0, .003, rad), BEC = YC - .095;
  const cle = new T.Group(); rad.add(cle); const c1 = cy(.032, .032, .2, laiton, .1, 0, 0, cle); c1.rotation.z = Math.PI / 2; const ail = new T.Shape(); ail.moveTo(.17, -.04); ail.bezierCurveTo(.2, -.3, .42, -.28, .38, -.06); ail.lineTo(.38, .06); ail.bezierCurveTo(.42, .28, .2, .3, .17, .04); ail.closePath(); const ai = new T.Mesh(new T.ExtrudeGeometry(ail, { depth: .035, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 3 }), laiton); ai.position.z = -.0175; ai.castShadow = true; cle.add(ai);
  // Tabouret et verre, sous le bec
  const TT = -1.0; const tab = cy(.34, .34, .07, bois, PX + .2, TT - .035, .14, rad); for (const a of [.9, 2.2, 4.5, 5.7]) { const l = cy(.026, .022, TT - .07 - SOL, boisF, PX + .2 + Math.cos(a) * .25, (TT - .07 + SOL) / 2, .14 + Math.sin(a) * .25, rad); }
  const verreM = new T.MeshPhysicalMaterial({ color: "#e8f6ff", roughness: .05, transparent: true, opacity: .28, side: 2, depthWrite: false }); const verre = cy(.095, .08, .24, verreM, PX + .02, TT + .125, 0, rad); verre.castShadow = false; cy(.08, .08, .012, verreM, PX + .02, TT + .008, 0, rad); const bord = new T.Mesh(new T.TorusGeometry(.095, .005, 8, 32), M("#fff", .1)); bord.rotation.x = Math.PI / 2; bord.position.set(PX + .02, TT + .245, 0); rad.add(bord);
  const fond2 = cy(.082, .08, 1, new T.MeshStandardMaterial({ color: "#7fc0ea", roughness: .1, transparent: true, opacity: .85 }), PX + .02, 0, 0, rad);
  const gouttes = [0, 1, 2].map(() => { const g = new T.Mesh(new T.SphereGeometry(.017, 14, 10), new T.MeshStandardMaterial({ color: "#a9dcff", roughness: .05, emissive: "#4b9fd8", emissiveIntensity: .5 })); rad.add(g); return g; });
  const NS = 26, souffleM = new T.MeshBasicMaterial({ color: "#eaf4ff", transparent: true, opacity: .34, depthWrite: false }), souffle = new T.InstancedMesh(new T.SphereGeometry(1, 10, 8), souffleM, NS); souffle.frustumCulled = false; rad.add(souffle);

  // Le chat dort du côté du robinet : en bas, c'était déjà chaud
  const chat = new T.Group(); chat.position.set(-1.8, SOL, 1.15); chat.rotation.y = .35; sc.add(chat); const poil = M("#e8a04e", .95), poilC = M("#fbe6c6", .95), coussin = new T.Mesh(new T.SphereGeometry(1, 32, 16), M("#3f7186", .95)); coussin.scale.set(.62, .12, .46); coussin.position.y = .1; coussin.castShadow = coussin.receiveShadow = true; chat.add(coussin);
  const boule = (x, y, z, a, b, c, m = poil) => { const s = new T.Mesh(new T.SphereGeometry(1, 28, 20), m); s.scale.set(a, b, c); s.position.set(x, y, z); s.castShadow = s.receiveShadow = true; chat.add(s); return s; };
  const corps = boule(-.06, .34, 0, .38, .2, .27); boule(.27, .34, .13, .17, .145, .15); boule(.33, .3, .25, .07, .05, .05, poilC); boule(.335, .325, .297, .017, .012, .01, M("#c8685a")); boule(.12, .22, .25, .12, .05, .05, poilC);
  for (const s of [-1, 1]) { const e = new T.Mesh(new T.ConeGeometry(.055, .11, 16), poil); e.position.set(.27 + s * .085, .475, .12); e.rotation.z = -s * .25; e.castShadow = true; chat.add(e); const y = new T.Mesh(new T.TorusGeometry(.024, .005, 6, 14, Math.PI), M("#4a2d18")); y.position.set(.29 + s * .065, .35, .265); y.rotation.set(0, s * .35, Math.PI); chat.add(y); }
  const queue = new T.Mesh(new T.TorusGeometry(.3, .045, 12, 30, 2.1), poil); queue.rotation.set(-Math.PI / 2, 0, -2.6); queue.position.set(-.1, .22, .03); queue.castShadow = true; chat.add(queue); for (const dx of [-.2, -.08, .04]) { const f = Math.sqrt(1 - (dx / .38) ** 2), g = new T.TorusGeometry(1, .06, 8, 24, 1.8); g.rotateZ(Math.PI / 2 - .9); g.rotateY(Math.PI / 2); const b = new T.Mesh(g, M("#c97c2c", .95)); b.scale.set(.35, .2 * f, .268 * f); b.position.set(-.06 + dx, .34, 0); chat.add(b); }

  const A = new T.Vector3(), V = new T.Vector3(), pos = new T.Vector3(), vise = new T.Vector3(), froid = new T.Color("#7ba3f5"), doux = new T.Color("#ffe0b4"), nuit = new T.Color("#2b4168"), matin = new T.Color("#f3c48c"), nN = new T.Color("#8fa6cc"), nM = new T.Color("#fff3e2"), sN = new T.Color("#22405a"), sM = new T.Color("#4c7a68");
  const etape = (x, p, v) => { pos.lerp(A.set(...p), x); vise.lerp(V.set(...v), x); };
  const HAUT = YT + r - .006, NIV0 = -.86;
  function poser(q) {
    const tact = o.tact(), t = o.temps(), coupe = et(q, .13, .22) * (1 - et(q, .85, .9));
    // purge : clé engagée, tournée, l'air sort et l'eau prend sa place, clé refermée
    const vient = et(q, .4, .455), ouvre = et(q, .46, .49) * (1 - et(q, .665, .695)), part = et(q, .7, .745), monte = et(q, .485, .64), niv = NIV0 + (HAUT - NIV0) * monte, air = 1 - monte;
    const refroidi = et(q, .365, .425), reprise = et(q, .73, .86);
    uMax.value = reprise > 0 || refroidi >= 1 ? 1 : 1 - refroidi; uF.value = refroidi >= 1 ? YB - .45 + reprise * (YT - YB + .95) : NIV0 + .1; uVue.value = coupe;
    const piece = et(q, .78, .96), temp = 14 + 6 * piece;
    // radiateur en coupe
    avantM.opacity = 1 - coupe * .94; avantM.depthWrite = coupe < .02; avant.visible = true; tranche.visible = eau.visible = coupe > .01; plan.constant = niv;
    const dy = Math.max(0, niv - YT); disques.forEach((d) => { d.position.y = niv; d.scale.setScalar(Math.sqrt(Math.max(1e-6, (r - .006) ** 2 - dy * dy))); d.visible = monte < .995; });
    cle.visible = q > .395 && q < .75; cle.position.set(PX + .075 + (1 - vient + part) * 2.6, YC, 0); cle.rotation.x = -ouvre * Math.PI * .55 + Math.PI * .1; vis.rotation.x = cle.rotation.x;
    const fuit = ouvre * c01(air * 12); souffle.visible = fuit > .02; souffleM.opacity = .34 * fuit; if (souffle.visible) { for (let i = 0; i < NS; i++) { const k = (t * 1.5 + i / NS) % 1, a = alea(i) * 6.28; ob.position.set(PX + .02 + Math.cos(a) * k * .09, BEC - k * .4, Math.sin(a) * k * .09); ob.scale.setScalar(.008 + k * .035 * (1 - k * .45)); ob.updateMatrix(); souffle.setMatrixAt(i, ob.matrix); } souffle.instanceMatrix.needsUpdate = true; }
    // quand l'air est parti, l'eau arrive au bec : quelques gouttes, puis on ferme
    const eauBec = monte > .97 ? et(q, .636, .645) * (ouvre > .04 ? 1 : 0) : 0, rempli = .012 + .035 * et(q, .645, .695), chuteH = BEC - (TT + rempli), T1 = Math.sqrt(2 * chuteH / 5); fond2.visible = q > .646; fond2.scale.y = rempli; fond2.position.y = TT + .014 + rempli / 2;
    gouttes.forEach((g, i) => { const k = (t * 1.1 + i / 3) % 1, s = k * T1 * 1.02; g.visible = eauBec > .5 && s < T1; g.position.set(PX + .02, BEC - 2.5 * s * s, 0); g.scale.set(1, 1.5, 1); });
    // la pièce se réchauffe, le jour se lève, le givre fond
    colo.scale.y = deg(temp) - TB; colo.position.y = (deg(temp) + TB) / 2; givreM.alphaTest = .3 + piece * .72; givreM.opacity = .9; givre.visible = piece < .99;
    hemi.color.copy(hF).lerp(hC, piece); hemi.groundColor.copy(gF).lerp(gC, piece); hemi.intensity = 1.35 - piece * .75; sol.color.copy(froid).lerp(doux, piece); sol.intensity = (.95 + 1.45 * piece) * (1 - coupe * .3); sc.environmentIntensity = .24 + .12 * piece; cielM.color.copy(nuit).lerp(matin, piece); neigeM.color.copy(nN).lerp(nM, piece); sapinM.color.copy(sN).lerp(sM, piece); sapinB.color.copy(nN).lerp(nM, piece);
    const nf = Math.round(NF * (1 - piece * .75)); for (let i = 0; i < NF; i++) { const k = (t * (.07 + alea(i) * .05) + alea(i + 50)) % 1; ob.position.set(-2.4 + alea(i + 99) * 4.8 + Math.sin(t * .6 + i) * .1, 3.2 - k * 3.6, -.6 - alea(i + 7) * 3.4); ob.scale.setScalar(i < nf ? 1 : 0); ob.updateMatrix(); flocons.setMatrixAt(i, ob.matrix); } flocons.instanceMatrix.needsUpdate = true;
    corps.scale.y = .2 + Math.sin(t * 1.7) * .005;
    // caméra
    const loin = tact ? 1.78 : 1.06; pos.set(1.3, .7, 9.9 * loin); vise.set(0, .02, 0);
    etape(et(q, .07, .2), tact ? [.5, -.55, 10.5] : [1.1, -.55, 6.7], tact ? [.12, -.95, .4] : [.22, -1.02, .4]);
    etape(et(q, .4, .5), tact ? [1.6, -.15, 5.4] : [1.9, -.15, 5.4], tact ? [.95, -.66, .4] : [.62, -.8, .4]);
    etape(et(q, .71, .79), tact ? [.5, -.55, 10.5] : [1.1, -.55, 6.7], tact ? [.12, -.95, .4] : [.22, -1.02, .4]);
    etape(et(q, .86, .97), [.9, .6, 9.6 * loin], [0, .02, 0]);
    o.rd.domElement.parentNode?.style.setProperty("--ombre", et(q, .08, .18) * (1 - et(q, .87, .95) * .6));
    o.regarder(pos, vise); return { niv, air, ouvre };
  }
  return poser;
}
