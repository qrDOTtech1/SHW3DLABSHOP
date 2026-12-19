// Le récit : le logo monté tranche par tranche, carte en papier, Lune, papier froissé, boule écrasée par la carte SHW3D, Bi Tag en pièces, téléphone, puis l'APEX.
// Le défilement pilote tout, sauf deux gestes qui gardent leur propre élan : le choc et l'arrivée du téléphone.
import { T, modele, filament, piece, studio, soleil, moteur, coupeLibre, puce, lisse, borne, mix, jalons } from "./commun.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { telephone, dessiner } from "./telephone.js"; import logoSvg from "./logos/shw3d-sombre-lettres.svg"; import { monter, ecranApex, BT_APEX } from "./appareils.js"; import dApex from "modele:apex"; import donnees from "modele:carte"; import bitag from "modele:carte_bitag";

let germe = 5; const alea = () => (germe = (germe * 16807) % 2147483647) / 2147483647;
// bruit lissé à valeurs, pour les plis et les cratères
const G = Array.from({ length: 4096 }, alea), h3 = (x, y, z) => G[((x * 374761 + y * 668265 + z * 982451) % 4096 + 4096) % 4096];
function bruit(x, y, z) { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t) => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z), l = mix; return l(l(l(h3(X, Y, Z), h3(X + 1, Y, Z), u), l(h3(X, Y + 1, Z), h3(X + 1, Y + 1, Z), u), v), l(l(h3(X, Y, Z + 1), h3(X + 1, Y, Z + 1), u), l(h3(X, Y + 1, Z + 1), h3(X + 1, Y + 1, Z + 1), u), v), w); }

export async function recit(S) {
  const M = moteur(document.getElementById("toile"), { exposition: 1.08, S }), { scene, cam, r } = M, sec = document.getElementById("recit");
  scene.environment = studio(r, "#3b3733", [[[-60, -30, 50], [50, 50], "#fff3e2", 5], [[60, -30, 15], [10, 90], "#ffffff", 8], [[0, -60, 60], [70, 12], "#ffffff", 5]]); scene.environmentIntensity = .6;
  const l = soleil("#fff6ea", 2.8, [-130, -150, 170], 130, 5); scene.add(l);

  /* la carte en papier : à plat, froissée, en boule */
  const cv = document.createElement("canvas"); cv.width = 1360; cv.height = 880; const x = cv.getContext("2d"); x.fillStyle = "#f3ead6"; x.fillRect(0, 0, 1360, 880);
  for (let i = 0; i < 5200; i++) { x.fillStyle = `rgba(${alea() > .5 ? "120,90,50" : "255,250,235"},${alea() * .1})`; x.fillRect(alea() * 1360, alea() * 880, 1 + alea() * 4, 1 + alea() * 2); }
  x.strokeStyle = "#6b5233"; x.lineWidth = 4; x.strokeRect(56, 56, 1248, 768); x.lineWidth = 1.5; x.strokeRect(72, 72, 1216, 736); x.fillStyle = "#3b2c1a"; x.textAlign = "center"; x.font = 'italic 132px Georgia,"Times New Roman",serif'; x.fillText("Chez Marius", 680, 430); x.font = '50px Georgia,"Times New Roman",serif'; x.fillText("Cuisine de saison", 680, 545);
  const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
  const g = new T.PlaneGeometry(85, 55, 72, 46), P = g.attributes.position, n = P.count, plis = new Float32Array(n * 3), boule = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const a = P.getX(i), b = P.getY(i), A = a * .8 + b * .6, B = b * .8 - a * .6, z = (Math.abs(bruit(A * .1 + 9, B * .1, 2) - .5) * 2 - .5) * 12 + (Math.abs(bruit(B * .23 + 3, A * .23, 7) - .5) * 2 - .5) * 5; plis.set([a * .87, b * .87, z], i * 3);
    const v = new T.Vector3(bruit(a * .075 + 3, b * .075, 1) - .5, bruit(a * .075, b * .075 + 5, 4) - .5, bruit(a * .075 + 8, b * .075 + 2, 9) - .5).normalize().multiplyScalar(12.5 + (Math.abs(bruit(a * .33, b * .33, 12) - .5) * 2) * 7); boule.set([v.x, v.y, v.z], i * 3); }
  g.morphAttributes.position = [new T.BufferAttribute(plis, 3), new T.BufferAttribute(boule, 3)];
  const papier = new T.Mesh(g, new T.MeshStandardMaterial({ map: tex, roughness: .93, side: T.DoubleSide, flatShading: true })); papier.castShadow = papier.receiveShadow = true; papier.frustumCulled = false; scene.add(papier);

  /* la Lune */
  const gi = new T.IcosahedronGeometry(62, 56); gi.deleteAttribute("uv"); gi.deleteAttribute("normal"); const gl = mergeVertices(gi), L = gl.attributes.position, col = new Float32Array(L.count * 3), v = new T.Vector3(), crat = Array.from({ length: 150 }, () => { const a = new T.Vector3(alea() - .5, alea() - .5, alea() - .5).normalize(); return [a, .035 + Math.pow(alea(), 4) * .24]; });
  for (let i = 0; i < L.count; i++) { v.fromBufferAttribute(L, i).normalize(); let h = (bruit(v.x * 5 + 9, v.y * 5 + 9, v.z * 5 + 9) - .5) * 1.5, t = .62 + (bruit(v.x * 2.2 + 20, v.y * 2.2 + 20, v.z * 2.2 + 20) - .5) * .62; for (const [c, R] of crat) { const d = Math.acos(borne(v.dot(c), -1, 1)) / R; if (d < 1.5) { h += d < 1 ? (d * d - 1) * R * 13 : 0; h += Math.exp(-Math.pow((d - 1) * 6, 2)) * R * 7; if (d < 1) t -= .06; else t += .05 * (1.5 - d); } } v.multiplyScalar(62 + h); L.setXYZ(i, v.x, v.y, v.z); t = borne(t, .3, .95); col.set([t, t * .985, t * .95], i * 3); }
  gl.computeVertexNormals(); gl.setAttribute("color", new T.BufferAttribute(col, 3)); const lune = new T.Mesh(gl, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, envMapIntensity: .12 })); scene.add(lune);
  const gs = new T.BufferGeometry(), ps = []; for (let i = 0; i < 700; i++) { v.set(alea() - .5, .15 + alea() * .85, alea() - .5).normalize().multiplyScalar(900); ps.push(v.x, v.y, v.z); } gs.setAttribute("position", new T.Float32BufferAttribute(ps, 3)); const etoiles = new T.Points(gs, new T.PointsMaterial({ color: "#fff", size: 2.4, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false })); scene.add(etoiles);

  /* le logo : dix tranches de filament, empilées comme à l'impression, SHW au-dessus de 3D */
  const logo = new T.Group(), tranches = [], HT = 70, NB = 10; scene.add(logo); {
    const D = [...logoSvg.matchAll(/ d="([^"]+)"/g)].map((m) => m[1]), L = D.map((d) => d.split("M").filter(Boolean).map((s) => [...s.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((m) => [+m[1], +m[2]]))), bo = (P) => { const X = P.map((a) => a[0]), Y = P.map((a) => a[1]); return [Math.min(...X), Math.max(...X), Math.min(...Y), Math.max(...Y)]; };
    const lignes = [[L.slice(0, -1).flat(), 98, 43, "#ff6410"], [L[L.length - 1], 64, 1.2, "#f4f2ee"]].map(([C, larg, z0, teinte]) => { const [x0, x1, y0, y1] = bo(C.flat()), k = larg / (x1 - x0), dans = (a, b) => { const [p0, p1, p2, p3] = bo(a), [r0, r1, r2, r3] = bo(b); return p0 > r0 && p1 < r1 && p2 > r2 && p3 < r3; }, v2 = (P) => P.map(([x, y]) => new T.Vector2((x - (x0 + x1) / 2) * k, (y1 - y) * k + z0));
      const trous = C.filter((a) => C.some((b) => b !== a && dans(a, b))), formes = C.filter((a) => !trous.includes(a)).map((a) => { const s = new T.Shape(v2(a)); for (const t of trous) if (dans(t, a)) s.holes.push(new T.Path(v2(t))); return s; }); return [new T.ExtrudeGeometry(formes, { depth: 17, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, 8.5, 0), teinte]; });
    for (let i = 0; i < NB; i++) { const k = coupeLibre(), g = new T.Group(); k.uCoupe.value = 1; k.uBas.value = i ? i * HT / NB : -1e4; k.uHaut.value = i < NB - 1 ? (i + 1) * HT / NB : 1e4; for (const [geo, c] of lignes) g.add(piece(geo, filament(c, "unie", k))); logo.add(g); tranches.push(g); } }
  let ta = 0;

  /* la boule est posée sur un sol invisible : on l'écrase vers lui */
  const SOL = -27, tas = new T.Group(); scene.add(tas); tas.position.z = SOL; tas.add(papier);
  const sol = new T.Mesh(new T.PlaneGeometry(1600, 1600), new T.ShadowMaterial({ color: "#000", opacity: .34 })); sol.position.z = SOL - .1; sol.receiveShadow = true; scene.add(sol);
  const bouts = Array.from({ length: 18 }, (_, i) => { const s = new T.Shape(), a = 1.4 + alea() * 2.6; s.moveTo(-a, -a * .7); s.lineTo(a, -a * .9); s.lineTo(a * .5, a); s.lineTo(-a * .8, a * .6); const m = new T.Mesh(new T.ShapeGeometry(s), new T.MeshStandardMaterial({ color: "#f3ead6", roughness: .95, side: T.DoubleSide })), u = i * 2.4, v = 90 + alea() * 120; m.userData = { vx: Math.cos(u) * v, vy: Math.sin(u) * v * .7, vz: 70 + alea() * 130, r: 4 + alea() * 9 }; m.castShadow = true; scene.add(m); return m; });
  const anneau = new T.Mesh(new T.RingGeometry(.9, 1, 96), new T.MeshBasicMaterial({ color: "#fff", transparent: true, opacity: 0, toneMapped: false, depthWrite: false })); scene.add(anneau);

  /* la carte SHW3D, et la Bi Tag qu'on ouvre */
  const [g0, g1] = await modele(donnees), [b0, b1] = await modele(bitag), carte = new T.Group(), pro = new T.Group(), bi = new T.Group(), vue = new T.Group(); scene.add(carte); carte.add(pro, bi, vue);
  pro.add(piece(g0, filament("#efe6d2")), piece(g1, filament("#6d1f2c")));
  const VERT = "#1f5f3f", DORE = "#c9a227", tranche = (bas, haut) => { const k = coupeLibre(); k.uCoupe.value = 1; k.uBas.value = bas; k.uHaut.value = haut; return k; };
  bi.add(piece(b0, filament(VERT)), piece(b1, filament(DORE, "soie")));
  // hauteurs du moteur 3DLAB : logement de 1,0 à 2,2 mm, dessus jusqu'à 3,2 mm, relief jusqu'à 3,6 mm ; pile : puce, ferrite, alu, ferrite, puce
  const disque = (e, m) => { const o = new T.Mesh(new T.CylinderGeometry(12.7, 12.7, e, 96).rotateX(Math.PI / 2), new T.MeshStandardMaterial(m)); o.castShadow = o.receiveShadow = true; return o; }, kd = tranche(-1e4, 2.2), dos = new T.Group(); dos.add(piece(b0, filament(VERT, "unie", kd)), piece(b1, filament(DORE, "soie", kd)));
  const PILE = [[dos, -36, 0, 0], [puce(), -19, 20, 1.2], [disque(.5, { color: "#3b3431", roughness: .85 }), -9, 20, 1.45], [disque(.4, { color: "#dfe3e8", metalness: 1, roughness: .26 }), 0, 20, 1.6], [disque(.5, { color: "#3b3431", roughness: .85 }), 9, 20, 1.75], [puce(), 19, 20, 2], [piece(b0, filament(VERT, "unie", tranche(2.2, 1e4))), 32, 0, 0], [piece(b1, filament(DORE, "soie", tranche(3.19, 1e4))), 43, 0, 0]]; for (const [o] of PILE) vue.add(o);
  const trait = (n) => { const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(n * 6), 3)); const o = new T.LineSegments(g, new T.LineBasicMaterial({ color: "#fff", transparent: true, opacity: 0, toneMapped: false })); o.frustumCulled = false; return o; };
  const guides = trait(6), regles = trait(9); vue.add(guides); pro.add(regles);
  regles.geometry.attributes.position.array.set([-42.5, 33, 0, 42.5, 33, 0, -42.5, 35, 0, -42.5, 31, 0, 42.5, 35, 0, 42.5, 31, 0, 48, -27.5, 0, 48, 27.5, 0, 46, -27.5, 0, 50, -27.5, 0, 46, 27.5, 0, 50, 27.5, 0]);
  const degrade = (f) => { const c = document.createElement("canvas"); c.width = c.height = 128; f(c.getContext("2d")); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }, additif = (map) => new T.MeshBasicMaterial({ map, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false });
  const laser = new T.Mesh(new T.PlaneGeometry(91, 26), additif(degrade((k) => { const g = k.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, "#14d9c800"); g.addColorStop(.93, "#14d9c866"); g.addColorStop(.955, "#c8fffa"); g.addColorStop(1, "#c8fffa"); k.fillStyle = g; k.fillRect(0, 0, 128, 128); }))); pro.add(laser); const feu = new T.PointLight("#3ff0df", 0, 60, 1.6); scene.add(feu);   // les lampes restent dans la scène : en changer le nombre obligerait à tout recompiler
  const halo = new T.Sprite(new T.SpriteMaterial({ map: degrade((k) => { const g = k.createRadialGradient(64, 64, 2, 64, 64, 63); g.addColorStop(0, "#ff8a3c"); g.addColorStop(.35, "#ff64106e"); g.addColorStop(1, "#ff641000"); k.fillStyle = g; k.fillRect(0, 0, 128, 128); }), transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false })); halo.position.set(20, 0, 2); halo.scale.setScalar(120); vue.add(halo); const braise = new T.PointLight("#ff7a2e", 0, 130, 1.5); scene.add(braise);

  /* le téléphone de la fin */
  const { tel, ex, tex: ecran } = telephone(); scene.add(tel); let vuTel = ""; const apex = await monter(dApex, ["#2b2c31", "#34363c"], ecranApex, 960, 544, BT_APEX); scene.add(apex.g); apex.g.visible = false; let vuApex = -1;
  const bandes = [0, 1, 2].map(() => { const m = new T.Mesh(new T.RingGeometry(.955, 1, 96), new T.MeshBasicMaterial({ color: "#fff", transparent: true, opacity: 0, toneMapped: false, depthWrite: false })); m.rotation.x = Math.PI / 2; scene.add(m); return m; });

  /* étiquettes : du vrai texte, placé sur les pièces */
  const boite = document.getElementById("cotes"), mots = []; const etiquette = (txt, parent, x, y, z, cls) => { const e = document.createElement("span"); e.textContent = txt; e.className = cls || ""; boite.append(e); mots.push({ e, parent, p: new T.Vector3(x, y, z) }); return e; };
  const e3 = [etiquette("85 mm", pro, 0, 38, 0, "c"), etiquette("55 mm", pro, 51, 0, 0)], NOMS = ["Dos", "Puce du verso", "Ferrite", "Aluminium", "Ferrite", "Puce du recto", "Dessus", "Relief"], e4 = PILE.map(([o], i) => etiquette(NOMS[i], o, i % 7 ? (i === 6 ? 42.5 : 12.7) : i ? 38 : 42.5, 0, i === 0 ? 2 : i > 5 ? 3 : 0, "t"));

  /* l'APEX sous les doigts : orange = page suivante, blanc = la lumière de la scène */
  const film = document.getElementById("ouv"), toile = document.getElementById("toile"), doigt = [9, 9], ray = new T.Raycaster(), pt2 = new T.Vector2(); let page = 0, glisse = 1, lampe = 1, jour = 1, t6 = 0, pas6 = 0, seul = true, nuit = "";
  const appuyer = (i) => { doigt[i] = 0; if (i) { lampe = lampe ? 0 : 1; page = 0; glisse = 1; } else { page = (page + 1) % 3; glisse = 0; } }, vise = (e) => { if (t6 < .4) return -1; const b = toile.getBoundingClientRect(); pt2.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); ray.setFromCamera(pt2, cam); const h = ray.intersectObject(apex.g, true)[0]; if (!h) return -1; let o = h.object; while (o && o !== apex.bts[0] && o !== apex.bts[1]) o = o.parent; return o === apex.bts[1] ? 1 : 0; };
  toile.addEventListener("click", (e) => { const i = vise(e); if (i >= 0) { seul = false; appuyer(i); } }); toile.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") toile.style.cursor = vise(e) >= 0 ? "pointer" : ""; });
  // sans personne aux commandes : bus, offre, maison, puis lumière éteinte et rallumée
  const SUITE = [[1.5, 0], [4.3, 0], [7.1, 0], [8.7, 1], [11.3, 1], [13, -1]];

  const textes = sec.querySelector(".textes"), cible = () => { const b = sec.getBoundingClientRect(), L = textes.offsetTop; return borne((-b.top - L) / Math.max(1, b.height - L - innerHeight), 0, 1); }, vw = new T.Vector3();
  let p = S.pose ?? cible(), kc = p * 7 - 1 > 2.5 ? 1 : 0, tc = kc ? 9 : 0, kt = 0, t3 = 0; S.choc = !!kc; S.maj && S.maj();
  // première image avec tout visible, pendant que la toile est encore cachée : textures et matières sont prêtes avant qu'on en ait besoin
  { const caches = [], larges = []; scene.traverse((o) => { if (!o.visible) { caches.push(o); o.visible = true; } if (o.frustumCulled) { larges.push(o); o.frustumCulled = false; } }); dessiner(ex, "marius", 0, 0, 0); ecran.needsUpdate = true; apex.dessine(0, 1, 2);
    cam.position.set(0, -300, 60); cam.lookAt(0, 0, 0); await r.compileAsync(scene, cam); r.render(scene, cam); caches.forEach((o) => { o.visible = false; }); larges.forEach((o) => { o.frustumCulled = true; }); }
  await M.boucle((dt, t) => {
    if (t > 0 && film.classList.contains("joue")) return false;   // le film d'ouverture passe par-dessus : on lui laisse toute la carte graphique
    const fige = S.pose !== undefined; p = fige ? S.pose : p + (cible() - p) * (1 - Math.exp(-dt * 7)); const q = p * 7 - 1, pt = M.portrait, vt = fige ? 0 : t;
    /* ouverture : les tranches sortent du trait bicolore et se déplient, glissent un instant de temps en temps, puis rentrent dans le trait */
    ta = fige ? 9 : sec.classList.contains("ferme") ? ta + dt : 0; logo.visible = ta > 0 && q < -.02; if (logo.visible) { const tic = ta > 3 ? (ta - 3) % 4.2 : 9, zl = pt ? -24 : -36, el = pt ? .8 : 1, ligne = pt ? 0 : -.21 * 2 * Math.tan(14 * Math.PI / 180) * 262 * M.recul * M.w / M.h - 2;
      tranches.forEach((g, i) => { const t0 = borne((ta - .1 - i * .06) / .5, 0, 1), o = t0 - 1, a = 1 + 2.1 * o * o * o + 1.1 * o * o, dep = lisse(-.88 + (NB - 1 - i) * .02, -.7 + (NB - 1 - i) * .02, q), k = Math.max(.001, a * (1 - dep)), z = zl + (i + .5) * HT / NB, gl = tic < .5 ? Math.sin(Math.PI * Math.min(1, tic / .5)) * Math.sin(i * 2.1 + Math.floor(ta / 4.2)) * 7 : 0; g.scale.set(k, mix(.25, 1, borne(k, 0, 1)), 1); g.position.set((ligne + (pt ? 0 : z * .14)) * (1 - k) + (fige ? 0 : gl), 0, 0); g.visible = t0 > 0 && dep < 1; });
      logo.position.set(pt ? 0 : 2, 0, zl); logo.scale.setScalar(el); logo.rotation.z = -.34 * lisse(.2, 1.3, ta) + Math.sin(vt * .5) * .1 * lisse(1, 2, ta); }

    /* le choc : déclenché au passage, joué en 0,7 s, jamais au ralenti */
    const go = q > 2.46; kc = fige ? +go : borne(kc + (go ? dt / .7 : -dt / .4), 0, 1); const CH = .4, touche = kc >= CH; tc = touche ? (fige ? 9 : tc + dt) : 0;
    if (touche !== S.choc) { S.choc = touche; S.maj && S.maj(); if (touche && !fige && q < 3.2) { sec.classList.remove("choc"); void sec.offsetWidth; sec.classList.add("choc"); } }
    const bas = SOL + 1.2, zc = touche ? bas : mix(330, bas, Math.pow(kc / CH, 2.4));

    /* papier : posé, en apesanteur, froissé, puis aplati */
    const arrive = lisse(-.42, -.06, q), ap = lisse(.35, .95, q), fr = lisse(1.42, 1.78, q), bo = lisse(1.6, 1.98, q), pose = lisse(2.1, 2.4, q), fin = pt ? lisse(2.72, 2.96, q) : lisse(3.04, 3.3, q), ec = borne((zc - SOL) / 56, .03, 1), tombe = (1 - ec) * +(kc > 0);
    papier.morphTargetInfluences[0] = fr * (1 - bo); papier.morphTargetInfluences[1] = bo;
    papier.position.set(mix(0, -6, ap) + Math.sin(vt * .5) * 3 * ap * (1 - bo), mix(0, -34, ap) * (1 - bo), mix(0, 8, ap) * (1 - bo) + Math.sin(vt * .9) * 2 * (1 - pose) - SOL + (1 - arrive) * 150);
    papier.rotation.set(1.42 + ap * .25 * (1 - bo) + Math.sin(vt * .37) * .25 * ap * (1 - bo) + bo * 1.2, ap * (1 - bo) * Math.sin(vt * .3) * .4, -.16 + ap * .5 * (1 - bo) + Math.sin(vt * .8) * .05 * (1 - pose), "ZXY"); papier.scale.setScalar(1 + bo * .75);
    tas.scale.set(1 + tombe * .5, 1 + tombe * .42, kc > 0 ? ec : 1); tas.position.z = SOL - fin * 120; tas.visible = fin < 1 && arrive > 0;
    sol.material.opacity = .34 * (lisse(2.02, 2.3, q) * (1 - lisse(2.9, 3.2, q)) + lisse(5.5, 5.8, q)); sol.visible = sol.material.opacity > .003;
    bouts.forEach((m) => { const { vx, vy, vz, r } = m.userData, z = SOL + 3 + vz * tc - 260 * tc * tc; m.visible = touche && tc < 1.1; m.position.set(vx * tc, vy * tc, z); m.rotation.set(r * tc, r * 1.4 * tc, r); });
    anneau.visible = touche && tc < .7; anneau.position.z = SOL + .2; anneau.scale.setScalar(44 + tc * 330); anneau.material.opacity = Math.max(0, .8 - tc * 1.5);

    const lu = lisse(.3, .92, q) * (1 - lisse(1.3, 1.62, q)); lune.visible = lu > .002; lune.position.set(pt ? 10 : 34, 95, mix(-190, pt ? 34 : 14, lisse(.3, .95, q)) + lisse(1.3, 1.62, q) * 150); lune.rotation.set(.2, vt * .02, .3 + q / 3); etoiles.material.opacity = lu; etoiles.visible = lu > .002;
    const noir = lisse(3.3, 3.6, q) * (1 - lisse(4.42, 4.7, q)); l.intensity = mix(mix(2.8, 3.6, lu), 1.9, noir); scene.environmentIntensity = mix(mix(.6, .2, lu), .42, noir);

    /* la carte : à plat sur la boule, relevée sous le laser, ouverte, puis lue par le téléphone */
    const u3 = lisse(2.62, 2.94, q), u4 = lisse(3.2, 3.56, q), u5 = lisse(4.42, 4.76, q), J = (a, b, c, d) => mix(mix(mix(a, b, u3), c, u4), d, u5), recul = touche ? Math.exp(-tc * 7) * Math.sin(tc * 46) : 0;
    kt = fige ? (q > 4.9 ? 4 : 0) : q > 4.66 ? kt + dt : Math.max(0, Math.min(kt, .45) - dt * 2); const arr = 1 - Math.pow(1 - borne(kt / .45, 0, 1), 3), tk = kt - .4, cogne = tk > 0 ? Math.exp(-tk * 6) : 0;
    carte.visible = kc > 0; carte.position.set(J(0, pt ? -3 : 0, pt ? -12 : -2, pt ? -20 : -25) - cogne * 5, 0, J(zc, pt ? 9 : 3, pt ? 12 : -4, pt ? 30 : 20)); carte.scale.setScalar(J(1, pt ? .82 : 1, pt ? .62 : .84, pt ? .42 : .58));
    const tour4 = Math.PI * 2 * lisse(3.22, 3.56, q), tour5 = Math.PI * 2 * lisse(4.46, 4.76, q); carte.rotation.set(J(recul * .07, 1.17, .5, 1.45), recul * .04 * (1 - u3), J(-.13, -.5 + Math.sin(vt * .6) * .03, -.5 + Math.sin(vt * .35) * .06, .2) + cogne * .14 - tour4 - tour5, "ZXY");
    const estBi = tour4 > 1.75 && tour5 < 1.75, e = lisse(3.56, 3.86, q) * (1 - lisse(4.26, 4.4, q)); pro.visible = !estBi; bi.visible = estBi && e < .004; vue.visible = estBi && !bi.visible;
    if (vue.visible) { PILE.forEach(([o, d, x, z]) => o.position.set(x, 0, z + d * e)); const A = guides.geometry.attributes.position, zb = -36 * e + 2.2, zh = 32 * e + 2.2; [[-40, -25], [40, -25], [40, 25], [-40, 25]].forEach(([x, y], i) => { A.setXYZ(i * 2, x, y, zb); A.setXYZ(i * 2 + 1, x, y, zh); }); [[8.5, 0], [31.5, 0]].forEach(([x, y], i) => { A.setXYZ(8 + i * 2, x, y, zb); A.setXYZ(9 + i * 2, x, y, zh); }); A.needsUpdate = true; }
    guides.material.opacity = e * .5; halo.material.opacity = e * .75; braise.intensity = e * 3600;

    /* le laser prend les cotes */
    const s3 = lisse(2.86, 2.98, q) * (1 - lisse(3.08, 3.2, q)); t3 = s3 > .5 ? t3 + dt : 0; const b3 = fige ? .55 : (t3 * .5) % 1.5; laser.visible = s3 > .01 && b3 < 1; laser.material.opacity = s3; laser.position.set(0, mix(27.5, -27.5, b3) + 13, 2.8); feu.intensity = laser.visible ? s3 * 900 : 0; carte.updateMatrixWorld(); carte.localToWorld(feu.position.set(0, mix(27.5, -27.5, b3), 10)); carte.localToWorld(braise.position.set(20, 0, 2));
    const c3 = s3 * (fige ? 1 : lisse(1.3, 2, t3)); regles.material.opacity = c3 * .9; regles.visible = c3 > .01;

    /* le téléphone */
    tel.visible = kt > 0; const tb = Math.sin(vt * 1.1) * .8; tel.scale.setScalar(pt ? .37 : .53); tel.position.set(mix(190, pt ? 22 : 26, arr) - cogne * 3 * Math.cos(tk * 24), pt ? 14 : 24, tb + (pt ? 26 : 17));
    /* l'APEX vient se poser devant, sur son offre du jour */
    const u6 = lisse(5.22, 5.74, q), ka = Math.max(u6, fige ? +(kt > 0) : 1 - Math.pow(1 - borne((kt - 1) / .6, 0, 1), 4)), pose6 = q > 5.7; t6 = fige ? (pose6 ? 9 : 0) : pose6 ? t6 + dt : 0;
    if (!pose6) { pas6 = 0; seul = true; lampe = 1; page = u6 > .02 ? 0 : 2; glisse = 1; } else if (seul && !fige) { const [quand, qui] = SUITE[pas6]; if (t6 > quand) { if (qui < 0) { pas6 = 0; t6 = .5; } else { appuyer(qui); pas6++; } } }
    glisse = Math.min(1, glisse + dt / .4); jour += (lampe - jour) * (1 - Math.exp(-dt * 14)); const nu = ((1 - jour) * u6).toFixed(3); if (nu !== nuit) { nuit = nu; sec.style.setProperty("--nuit", nu); } doigt.forEach((d, i) => { doigt[i] = d + dt; apex.bts[i].enfonce(Math.sin(Math.PI * Math.min(1, d / .26))); });
    const chute = u6 * 20 * (1 - Math.min(1, Math.pow(t6 / .2, 2))), cho6 = t6 > .2 ? Math.exp(-(t6 - .2) * 9) * Math.sin((t6 - .2) * 50) : 0;
    carte.position.z += u6 * 170; tel.position.x += u6 * 190; apex.g.visible = kt > 1 || u6 > 0; apex.g.scale.setScalar(mix(pt ? .37 : .57, pt ? .54 : .7, u6)); apex.g.position.set(mix(pt ? 1 : 0, 0, u6), mix(-34, 0, u6), mix(mix(-150, pt ? -14 : -37, ka), SOL, u6) + chute); apex.g.rotation.set(-.62 * (1 - u6) + cho6 * .03, cho6 * .02, Math.PI + mix(-.26, -.44, u6) + Math.sin(vt * .5) * .04 - Math.PI * 2 * lisse(5.24, 5.72, q), "ZXY");
    if (apex.g.visible) { const s = page + (glisse >= 1 ? "fin" : glisse.toFixed(3)) + lampe; if (s !== vuApex) { vuApex = s; apex.dessine(0, 1, { k: page, f: glisse, lampe }); } } l.intensity *= mix(1, .16, (1 - jour) * u6); scene.environmentIntensity *= mix(1.15, .3, (1 - jour) * u6); tel.rotation.set(Math.PI / 2 - .04, 0, -.16 + (1 - arr) * .7, "ZXY");
    const ba = lisse(.6, .85, kt) * (1 - lisse(1.75, 1.95, kt)), dg = borne((kt - 1.3) / .45, 0, 1), pg = 1 - Math.pow(1 - borne((kt - 1.72) / .45, 0, 1), 3), sig = ba.toFixed(2) + dg.toFixed(2) + pg.toFixed(2); if (tel.visible && sig !== vuTel) { vuTel = sig; dessiner(ex, "marius", ba, pg, dg < 1 ? dg : 0); ecran.needsUpdate = true; }
    bandes.forEach((m, i) => { const k = tk * 1.25 - i * .2; m.visible = tk > 0 && k > 0 && k < 1; m.position.set(carte.position.x, 6, carte.position.z); m.scale.setScalar(14 + k * 120); m.material.opacity = (1 - k) * .75; });

    /* caméra : elle monte pour voir l'écrasement, puis redescend */
    const di = pt ? 430 : 262 * M.recul, hc = mix(3.5, 37, lisse(2.08, 2.42, q) * (1 - lisse(2.64, 2.96, q)) + u6 * .86) * Math.PI / 180, sec1 = touche && tc < .8 ? Math.exp(-tc * 6.5) : 0; cam.position.set(Math.sin(borne(q, 0, 5) * .52) * 14, -di * Math.cos(hc), di * Math.sin(hc)); cam.lookAt(0, 0, 0);
    const g2 = jalons([[0, 0], [1.55, 0], [1.95, 1], [2.1, 1], [2.45, 2], [2.64, 2], [2.94, 0]], q), G = (a, b, c) => g2 <= 1 ? mix(a, b, g2) : mix(b, c, g2 - 1); M.cadrer((pt ? 0 : mix(G(.21, .23, .14) + .025 * noir, .235, u6)) + sec1 * Math.sin(tc * 70) * .012, mix(pt ? -.17 : G(0, -.16, -.04), pt ? -.3 : -.1, u6) + sec1 * Math.cos(tc * 58) * .03);
    cam.updateMatrixWorld();
    const op = (x, o) => { x.style.opacity = o.toFixed(2); }; e3.forEach((x) => op(x, c3)); const o4 = lisse(.7, 1, e); e4.forEach((x) => op(x, o4)); boite.style.visibility = c3 + o4 > .01 ? "visible" : "hidden";
    if (c3 + o4 > .01) { scene.updateMatrixWorld(); for (const { e: x, parent, p: a } of mots) { vw.copy(a).applyMatrix4(parent.matrixWorld).project(cam); x.style.transform = `translate(${((vw.x + 1) / 2 * M.w).toFixed(1)}px,${((1 - vw.y) / 2 * M.h).toFixed(1)}px)`; } }
  });
}
