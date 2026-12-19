// Proposition B : une virée de 24 secondes dans une ville construite avec les produits SHW3D.
// Les présentoirs sont les immeubles, les cartes les panneaux d'affichage, les engrenages les grandes roues, les têtes d'impression les grues.
import { T, modele, studio, moteur, lisse, borne, mix, jalons } from "./commun.js";
import { teteImpression } from "./tete.js"; import { roue } from "./engrenage.js";
import dPres from "modele:presentoir"; import dCarte from "modele:carte"; import dMeca from "modele:carte_meca"; import dCle from "modele:porte_cle";

let germe = 11; const alea = () => (germe = (germe * 16807) % 2147483647) / 2147483647, choix = (l) => l[Math.floor(alea() * l.length)];
export async function ville(S) {
  const M = moteur(document.getElementById("toile"), { transparent: false, exposition: 1.12, S }), { scene, cam, r } = M;
  const CIEL = { haut: new T.Color("#2a1447"), bas: new T.Color("#ff6a2b"), brume: new T.Color("#c8502f") };
  scene.fog = new T.Fog(CIEL.brume, 240, 1500); scene.background = CIEL.brume;
  scene.environment = studio(r, "#3a1a3a", [[[-70, 20, 12], [30, 90], "#ff8a45", 6], [[60, -30, 40], [30, 60], "#8a5cff", 2.4], [[0, 80, 8], [140, 16], "#ffb05a", 7], [[0, 0, 80], [70, 70], "#5a3a8a", 1.2]]); scene.environmentIntensity = .8;
  const sol = new T.DirectionalLight("#ffb070", 3.1); sol.position.set(-420, 700, 190); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); Object.assign(sol.shadow.camera, { left: -420, right: 420, top: 420, bottom: -420, near: 50, far: 2200 }); sol.shadow.bias = -.0006; sol.shadow.normalBias = .6; scene.add(sol, sol.target);
  const froid = new T.DirectionalLight("#7f6bff", 1.1); froid.position.set(300, -400, 240); scene.add(froid);
  // ciel : dégradé et soleil rayé de couches d'impression
  const dome = new T.Mesh(new T.SphereGeometry(2400, 48, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { h: { value: CIEL.haut }, b: { value: CIEL.bas }, m: { value: CIEL.brume } },
    vertexShader: "varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec3 d;uniform vec3 h,b,m;void main(){float e=d.z;vec3 c=mix(m,b,smoothstep(-.02,.07,e));c=mix(c,vec3(.86,.2,.36),smoothstep(.07,.24,e));c=mix(c,h,smoothstep(.2,.62,e));
      vec2 s=vec2(d.x+.16,d.z-.115);float R=length(s);float bande=step(.28+.5*smoothstep(.1,-.13,s.y),fract(s.y*46.));float o=smoothstep(.152,.149,R)*step(0.,d.y)*(s.y>.05?1.:bande);c=mix(c,vec3(1.,.83,.42)-vec3(0.,.35,.3)*smoothstep(.12,-.14,s.y),o);c+=vec3(1.,.4,.15)*.22*exp(-R*5.)*step(0.,d.y);gl_FragColor=linearToOutputTexel(vec4(pow(c,vec3(1.7)),1.));}` })); scene.add(dome);

  const mat = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: .55, flatShading: true, ...o });
  const COUL = [["#efe6d2", "#6d1f2c"], ["#ff6410", "#1d1d1f"], ["#1f5f3f", "#e0b43a"], ["#2541b2", "#f4f2ee"], ["#f5c400", "#1d1d1f"], ["#6d1f2c", "#efe6d2"], ["#00a39f", "#f4f2ee"], ["#2b2b33", "#ff6410"]];
  const PAS = 260, RANGS = 13, LONG = PAS * RANGS;                       // un pâté d'immeubles tous les 260 mm, répété
  const m4 = new T.Matrix4(), qz = new T.Quaternion(), Z = new T.Vector3(0, 0, 1), V = (x, y, z) => new T.Vector3(x, y, z);
  function poser(geos, liste) {   // liste : {p, a (angle Z), s (échelle), c (couple de couleurs), inc}
    geos.forEach((g, k) => { const im = new T.InstancedMesh(g, mat("#fff"), liste.length); liste.forEach((e, i) => { qz.setFromEuler(new T.Euler(e.inc || 0, 0, e.a, "ZXY")); m4.compose(e.p, qz, V(e.s, e.s, e.s)); im.setMatrixAt(i, m4); im.setColorAt(i, new T.Color(e.c[k % 2])); }); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; scene.add(im); });
  }
  const [gp, gc, gm, gk] = await Promise.all([modele(dPres), modele(dCarte), modele(dMeca), modele(dCle)]); gp.forEach((g) => g.translate(0, 74, 0));
  const tours = [], tours2 = [], panneaux = [], panneauxM = [], cles = [], mats = [], bobines = [];
  for (let i = 0; i < RANGS; i++) for (const s of [-1, 1]) {
    const y = i * PAS + (s > 0 ? PAS * .42 : 0);
    tours.push({ p: V(s * (172 + alea() * 24), y, 0), a: s * (Math.PI / 2 - .42) * -1, s: 1.15 + alea() * .85, c: choix(COUL) });
    tours2.push({ p: V(s * (330 + alea() * 60), y + 90, 0), a: s * -.6, s: 2 + alea() * 1.5, c: choix(COUL) }, { p: V(s * (560 + alea() * 120), y + 20, 0), a: s * -.35, s: 3 + alea() * 2.2, c: choix(COUL) });
    const l = (i + (s > 0 ? 1 : 0)) % 3; if (l !== 2) { const e = { p: V(s * 118, y + 118, 66), a: s * -.5, s: .95, c: l ? COUL[1] : choix([COUL[0], COUL[5], COUL[4]]), inc: Math.PI / 2 - .05 }; (l ? panneauxM : panneaux).push(e); mats.push(V(s * 118, y + 119, 19)); }
    else cles.push({ p: V(s * 108, y + 118, 34), a: s * -.4, s: .95, c: choix(COUL), inc: Math.PI / 2 - .12 });
    bobines.push({ p: V(s * (98 + alea() * 12), y + 40, 0), s: .8 + alea() * .5, c: choix(COUL)[0] });
  }
  poser(gp, tours); poser([gp[0]], tours2.map((e) => ({ ...e, c: ["#3a1f45", "#3a1f45"] }))); poser([gp[1]], tours2.map((e) => ({ ...e, c: ["#ff7d3c", "#ff7d3c"] }))); poser(gc, panneaux); poser(gm, panneauxM); poser(gk, cles);
  const pied = new T.InstancedMesh(new T.CylinderGeometry(2.2, 2.8, 38, 14).rotateX(Math.PI / 2), mat("#2b2530", { metalness: .7, roughness: .4 }), mats.length); mats.forEach((p, i) => pied.setMatrixAt(i, m4.makeTranslation(p.x, p.y, p.z))); pied.castShadow = true; pied.frustumCulled = false; scene.add(pied);
  // bobines de filament le long de la route
  const gb = new T.LatheGeometry([[5, 0], [24, 0], [24, 2], [10.5, 2], [10.5, 18], [24, 18], [24, 20], [5, 20]].map((a) => new T.Vector2(...a)), 40).rotateX(Math.PI / 2), gf = new T.LatheGeometry([[10.5, 2], ...Array.from({ length: 17 }, (_, k) => [21.5 + (k % 2 ? .7 : 0), 2 + k]), [10.5, 18]].map((a) => new T.Vector2(...a)), 40).rotateX(Math.PI / 2);
  for (const [g, k] of [[gb, 0], [gf, 1]]) { const im = new T.InstancedMesh(g, mat("#fff", { flatShading: false, metalness: k ? .2 : 0 }), bobines.length); bobines.forEach((e, i) => { im.setMatrixAt(i, m4.compose(e.p, qz.identity(), V(e.s, e.s, e.s))); im.setColorAt(i, new T.Color(k ? e.c : "#1b1820")); }); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; scene.add(im); }
  // la route : un plateau texturé, ses lignes et ses bords lumineux
  const route = new T.Mesh(new T.PlaneGeometry(6000, LONG * 2.2), mat("#241a2a", { roughness: .42, metalness: .35, flatShading: false })); route.position.y = LONG / 2; route.receiveShadow = true; scene.add(route);
  const traits = new T.InstancedMesh(new T.PlaneGeometry(3.4, 42), new T.MeshBasicMaterial({ color: "#fff3da" }), 60); for (let i = 0; i < 60; i++) traits.setMatrixAt(i, m4.makeTranslation(0, -400 + i * 86, .3)); traits.frustumCulled = false; scene.add(traits);
  for (const s of [-1, 1]) { const b = new T.Mesh(new T.PlaneGeometry(2.6, LONG * 2.2), new T.MeshBasicMaterial({ color: "#ff6410" })); b.position.set(s * 62, LONG / 2, .3); scene.add(b); }
  // les grues : deux têtes d'impression au-dessus de la route
  const t1 = teteImpression(), grues = [t1.groupe, t1.groupe.clone()]; grues.forEach((g, i) => { g.scale.setScalar(1.7); scene.add(g); const b = new T.Mesh(new T.BoxGeometry(900, 14, 14), mat("#2b2530", { metalness: .7, roughness: .35 })); b.position.set(0, 12, 118 - i * 0); b.castShadow = true; const c = b.clone(); c.position.z = 250; g.userData.poutre = c; c.position.set(0, 0, 0); scene.add(c); });
  // les grandes roues
  const gr = roue(26, 46, 53, 8), rs = [["#ff6410", -262, 900], ["#f5c400", 268, 1750], ["#00a39f", -268, 2500]].map(([c, x, y]) => { const m = new T.Mesh(gr, mat(c)); m.position.set(x, y, 92); m.rotation.set(0, (x < 0 ? 1 : -1) * 1.2, 0, "ZYX"); m.scale.setScalar(1.75); m.castShadow = true; scene.add(m); return m; });
  // traînées de phares
  const feux = Array.from({ length: 26 }, (_, i) => { const m = new T.Mesh(new T.BoxGeometry(1.3, 60 + alea() * 70, .8), new T.MeshBasicMaterial({ color: i % 2 ? "#ffe9c4" : "#ff2f3a", transparent: true, opacity: .9 })); m.userData = { v: (i % 2 ? -1 : 1) * (190 + alea() * 160), x: (i % 2 ? -1 : 1) * (18 + alea() * 30), o: alea() * 1600 }; scene.add(m); return m; });

  // caméra : [battement, x, y, z, visée x, y, z, angle] ; les sauts de y sont des coupes franches
  const PLANS = [
    { de: 0, a: 6, k: [[0, 0, -260, 9, 0, 400, 40, 46], [1, 12, 330, 16, -10, 900, 50, 58]], r: [.0, .1] },
    { de: 6, a: 10, k: [[0, -92, 560, 120, 0, 700, 60, 34], [1, -30, 640, 100, 30, 820, 80, 30]], r: [-.1, -.04] },
    { de: 10, a: 16, k: [[0, 44, 760, 14, -150, 900, 74, 40], [.5, 20, 940, 26, -40, 1250, 52, 52], [1, -36, 1180, 40, 30, 1560, 64, 46]], r: [.14, -.08] },
    { de: 16, a: 22, k: [[0, 0, 1300, 240, 60, 1640, 30, 40], [.45, -30, 1420, 60, 60, 1700, 60, 50], [1, -20, 1660, 18, 40, 2000, 60, 58]], r: [-.06, .12] },
    { de: 22, a: 30, k: [[0, 30, 1880, 12, -60, 2260, 60, 60], [.6, 6, 2260, 22, 0, 2700, 70, 50], [1, 0, 2400, 46, 0, 2900, 190, 40]], r: [.1, 0] },
    { de: 30, a: 46, k: [[0, 0, 2440, 62, 0, 2940, 205, 38], [1, 0, 2520, 78, 0, 2960, 240, 35]], r: [0, 0] },
  ];
  await M.boucle((dt, t) => {
    const b = S.temps < 0 ? 46 + ((t * .25) % 8) * .3 : S.temps, pl = PLANS.find((x) => b >= x.de && b < x.a) || PLANS[5], k = borne((b - pl.de) / (pl.a - pl.de), 0, 1);
    const c = jalons(pl.k.map((x) => [x[0], x.slice(1)]), k, false), pt = M.portrait; cam.fov = c[6] * (pt ? 1.35 : 1); cam.far = 5200; cam.near = 2; cam.updateProjectionMatrix();
    const secousse = S.temps < 0 ? 0 : .5; cam.position.set(c[0] + Math.sin(t * 13) * secousse, c[1], c[2] + Math.sin(t * 17) * secousse * .6); cam.lookAt(c[3], c[4], c[5]); cam.rotateZ(mix(pl.r[0], pl.r[1], lisse(0, 1, k))); M.cadrer(0, 0); dome.position.copy(cam.position); dome.position.z = 0;
    sol.target.position.set(0, c[1] + 260, 0); sol.position.set(-420, c[1] + 960, 210); sol.target.updateMatrixWorld();
    t1.tourner(t * 20); grues.forEach((g, i) => { const y = i ? 2080 : 700, x = Math.sin(t * .9 + i * 2) * 52; g.position.set(x, y, 46 + Math.sin(t * 2.1 + i) * 3); g.userData.poutre.position.set(0, y + 26, 46 + 96); });
    rs.forEach((m, i) => { m.rotateZ(dt * (i % 2 ? -.5 : .5)); });
    feux.forEach((m) => { const u = m.userData, y = ((u.o + t * u.v) % 1600 + 1600) % 1600; m.position.set(u.x, cam.position.y - 200 + y, 2.2); });
  });
}
