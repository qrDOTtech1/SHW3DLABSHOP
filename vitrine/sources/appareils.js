// Les deux prototypes : teasing (silhouettes, puis écrans qui s'allument) et vue éclatée du Home Deck.
import { T, modele, filament, piece, studio, soleil, moteur, lisse, borne, mix } from "./commun.js";
import dApex from "modele:apex"; import dDeck from "modele:homedeck";

const POL = '"Bricolage Grotesque","Segoe UI",sans-serif';
/* ---------- écrans, dessinés en direct ---------- */
/** Écran de l'APEX, sobre : la maison, le prochain bus, l'offre du jour. 960 x 544, une page toutes les 3,6 s,
    ou page imposée : numéro, ou { k: page, f: avancée du glissement, lampe }. */
export function ecranApex(x, t, on, fixe) {
  x.fillStyle = "#0b0d11"; x.fillRect(0, 0, 960, 544); if (on <= 0) return; x.save(); x.globalAlpha = on;
  const tx = (s, a, b, h, c, g = 650, al = "left") => { x.font = `${g} ${h}px ${POL}`; x.fillStyle = c; x.textAlign = al; x.fillText(s, a, b); }, rr = (a, b, w, h, r, c) => { x.beginPath(); x.roundRect(a, b, w, h, r); x.fillStyle = c; x.fill(); };
  const main = typeof fixe === "object", u = main ? fixe.k : fixe ?? t / 3.6, k = Math.floor(u) % 3, lampe = !main || fixe.lampe, f = main ? fixe.f : fixe === undefined ? Math.min(1, (u % 1) * 3.6 / .45) : 1, d = f > .995 ? 1 : 1 - Math.pow(1 - f, 3);
  const maison = () => { tx("Maison", 44, 84, 46, "#fff", 700); tx("21°", 44, 236, 150, "#fff", 700); tx("Salon", 50, 290, 34, "#9aa3b0", 500);
    [["Lumières", lampe ? "Allumées" : "Éteintes", "#ff6410", lampe], ["Volets", "Ouverts", "#2c64d8", 1], ["Chauffage", "Éco", "#16907d", 1], ["Alarme", "Éteinte", "#5b616b", 0]].forEach(([n, e, c, o], i) => { const X = 400 + (i % 2) * 270, Y = 116 + Math.floor(i / 2) * 176; rr(X, Y, 254, 160, 26, "#191d24"); rr(X + 24, Y + 26, 62, 34, 17, o ? c : "#343a45"); x.beginPath(); x.arc(X + (o ? 69 : 41), Y + 43, 12, 0, 7); x.fillStyle = "#fff"; x.fill(); tx(n, X + 24, Y + 106, 34, "#fff", 650); tx(e, X + 24, Y + 140, 26, "#9aa3b0", 500); }); rr(44, 340, 300, 128, 26, "#191d24"); tx("Dehors", 68, 392, 28, "#9aa3b0", 500); tx("12°, éclaircies", 68, 438, 34, "#fff", 620); };
  const bus = () => { tx("Prochains bus", 44, 84, 46, "#fff", 700); [["2", "#16907d", "Gare", "4 min"], ["7", "#2c64d8", "Centre-ville", "9 min"], ["2", "#16907d", "Gare", "19 min"]].forEach(([n, c, l, m], i) => { const Y = 122 + i * 122; rr(44, Y, 872, 106, 26, i ? "#14171d" : "#1d222b"); rr(68, Y + 21, 78, 64, 18, c); tx(n, 107, Y + 69, 46, "#fff", 750, "center"); tx(l, 178, Y + 68, 42, "#fff", i ? 520 : 680); tx(m, 886, Y + 70, i ? 46 : 58, i ? "#c5ccd6" : "#ffb27a", 720, "right"); }); };
  const offre = () => { rr(0, 0, 960, 544, 0, "#ff6410"); x.fillStyle = "#f45a07"; for (let i = -1; i < 6; i++) { x.beginPath(); x.moveTo(i * 220, 544); x.lineTo(i * 220 + 110, 544); x.lineTo(i * 220 + 330, 0); x.lineTo(i * 220 + 220, 0); x.fill(); } tx("Offre du jour", 52, 110, 46, "#2a0f00", 650); tx("Café offert", 48, 262, 136, "#190900", 760); tx("avec chaque menu du midi", 54, 336, 48, "#2a0f00", 600); rr(52, 392, 360, 84, 42, "#190900"); tx("Jusqu'à 14 h", 232, 447, 38, "#fff", 650, "center"); };
  const P = [maison, bus, offre], page = (i, dx) => { x.save(); x.translate(dx, 0); x.beginPath(); x.rect(0, 0, 960, 544); x.clip(); x.fillStyle = "#0b0d11"; x.fillRect(0, 0, 960, 544); P[i](); x.restore(); };   // chaque page reste dans son cadre
  page(k, (1 - d) * 960); if (d < 1) page((k + 2) % 3, -d * 960);
  x.restore(); x.save(); x.globalAlpha = on; if (k !== 2 || d < 1) tx("10:24", 916, 82, 40, "#c5ccd6", 600, "right"); for (let i = 0; i < 3; i++) { x.beginPath(); x.roundRect(436 + i * 32, 510, i === k ? 26 : 10, 10, 5); x.fillStyle = i === k ? "#fff" : "#ffffff66"; x.fill(); } x.restore();
}
function ecranDeck(x, t, on) {   // OLED 128 x 64 bicolore : bandeau jaune, reste bleu
  x.fillStyle = "#020304"; x.fillRect(0, 0, 512, 256); if (on <= 0) return; x.globalAlpha = on; const tx = (s, a, b, h, c, al = "left") => { x.font = `700 ${h}px ${POL}`; x.fillStyle = c; x.textAlign = al; x.fillText(s, a, b); };
  const J = "#ffd84a", B = "#6fd0ff"; tx("SALON", 18, 46, 40, J); tx("10:24", 494, 46, 40, J, "right"); const v = Math.floor(t / 3.2) % 3;
  if (v === 0) { tx("21°", 24, 196, 138, B); tx("Humidité", 280, 128, 36, B); tx("48 %", 280, 190, 60, B); }
  else if (v === 1) { x.strokeStyle = B; x.lineWidth = 11; x.lineCap = "round"; x.beginPath(); x.arc(112, 150, 38, 0, 7); x.stroke(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + t * .5; x.beginPath(); x.moveTo(112 + Math.cos(a) * 58, 150 + Math.sin(a) * 58); x.lineTo(112 + Math.cos(a) * 76, 150 + Math.sin(a) * 76); x.stroke(); } tx("Demain", 230, 132, 42, B); tx("Soleil", 230, 196, 60, B); }
  else { tx("Rappel", 24, 128, 42, B); tx("Arroser les plantes", 24, 192, 46, B); } x.globalAlpha = 1;
}
// boutons poussoirs type borne d'arcade, posés dans les trous mesurés sur les pièces : [centre, normale, rayon du trou, rayon de la collerette, teinte]
export const BT_APEX = [[[-2, 5.44, 7.76], [-1, 0, 0], 6.25, 7.5, "#ff6410"], [[-2, 23.44, 7.88], [-1, 0, 0], 6.25, 7.5, "#f5ede2"]], BT_DECK = (c) => [[dDeck.bouton.centre, dDeck.ecran.normale, 5, 7.1, c]];
function arcade(ray, collet, teinte) {
  const g = new T.Group(), p = (L) => new T.LatheGeometry(L.reverse().map(([a, b]) => new T.Vector2(a, b)), 56).rotateX(Math.PI / 2), q = ray - 1.1;
  const col = new T.Mesh(p([[q + .3, -6], [q + .3, 1.3], [q + .55, 1.7], [collet - 1.3, 1.9], [collet - .5, 1.65], [collet - .1, 1.1], [collet, .4], [collet, 0], [ray - .1, 0], [ray - .1, -6]]), new T.MeshStandardMaterial({ color: "#17181b", roughness: .32, side: T.DoubleSide }));
  const po = new T.Mesh(p([[0, 3.9], [q * .5, 3.95], [q * .8, 4.1], [q * .92, 4], [q * .98, 3.7], [q, 3.2], [q, -5]]), new T.MeshPhysicalMaterial({ color: teinte, roughness: .24, clearcoat: .7, clearcoatRoughness: .2 }));
  col.castShadow = po.castShadow = col.receiveShadow = true; g.add(col, po); g.enfonce = (k) => { po.position.z = -1.7 * k; }; return g;
}
/** Monte un appareil à partir de son export : pièces placées, écran posé dans sa fenêtre. */
export async function monter(d, coul, dessin, W, H, boutons = [], logo = "#ff6410") {
  const g = new T.Group(), gs = await modele(d), mats = [], m4 = new T.Matrix4();
  gs.forEach((geo, i) => { const m = filament(coul[i % coul.length], "mate"); mats.push(m); const o = piece(geo, m); o.applyMatrix4(m4.fromArray(d.matrices[i]).transpose()); g.add(o); });
  if (d.gravure?.length && logo) { const q = new T.BufferGeometry(); q.setAttribute("position", new T.Float32BufferAttribute(d.gravure, 3)); q.computeVertexNormals(); const o = new T.Mesh(q, new T.MeshStandardMaterial({ color: logo, roughness: .6, emissive: logo, emissiveIntensity: .18 })); o.applyMatrix4(m4.fromArray(d.matrices[0]).transpose()); g.userData.logo = o; }
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const x = cv.getContext("2d", { willReadFrequently: true }), tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
  const e = d.ecran, dalle = new T.Mesh(new T.PlaneGeometry(e.l, e.h), new T.MeshBasicMaterial({ map: tex, toneMapped: false })), X = new T.Vector3(...e.droite), Y = new T.Vector3(...e.haut), Z = X.clone().cross(Y).normalize();
  dalle.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(X, Y, Z)); dalle.position.set(...e.centre).addScaledVector(Z, e.recul ?? -1.1); g.add(dalle);
  // vitre noire de l'APEX : elle remplit toute la fenêtre (105,6 x 66,8 mm), l'intérieur ne se voit pas
  const vitre = d === dApex ? new T.Mesh(new T.PlaneGeometry(109, 70), new T.MeshPhysicalMaterial({ color: "#050608", roughness: .12, envMapIntensity: .7 })) : null; if (vitre) { vitre.quaternion.copy(dalle.quaternion); vitre.position.copy(dalle.position).addScaledVector(Z, -.12); }
  const verre = new T.Mesh(dalle.geometry, new T.MeshPhysicalMaterial({ color: "#000", transparent: true, opacity: .16, roughness: .08, envMapIntensity: 1.3 })); verre.quaternion.copy(dalle.quaternion); verre.position.copy(dalle.position).addScaledVector(Z, .12); g.add(verre);
  const bts = boutons.map(([c, n, ray, collet, teinte]) => { const b = arcade(ray, collet, teinte); b.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(...n)); b.position.set(...c); g.add(b); return b; });
  if (d.led) { const m = new T.Mesh(new T.SphereGeometry(d.led.diametre / 2 - .1, 24, 16), new T.MeshStandardMaterial({ color: "#ffb066", roughness: .35, emissive: "#ff7a2e", emissiveIntensity: 1.6 })); m.position.set(...d.led.centre); g.add(m); }
  if (g.userData.logo) g.add(g.userData.logo); if (vitre) g.add(vitre);
  const b = new T.Box3().setFromObject(g), c = b.getCenter(new T.Vector3()); const p = new T.Group(); g.position.set(-c.x, -c.y, -b.min.z); p.add(g);
  return { g: p, bts, dalle, mats, pieces: g.children, dessine: (t, on, fixe) => { dessin(x, t, on, fixe); tex.needsUpdate = true; }, taille: b.getSize(new T.Vector3()) };
}

export async function prototypes(S) {
  const el = document.getElementById("proto"), M = moteur(document.getElementById("toile-proto"), { exposition: 1.1, S }), { scene, cam, r } = M;
  scene.environment = studio(r, "#050506", [[[-62, -20, 34], [7, 70], "#ff7a2e", 15], [[62, -20, 34], [7, 70], "#4aa3ff", 12], [[0, -30, 78], [60, 6], "#ffffff", 7], [[0, 70, 30], [130, 5], "#ffffff", 10]]);
  const l = soleil("#fff3e2", 0, [-90, -160, 260], 190, 6); scene.add(l); const sol = new T.Mesh(new T.PlaneGeometry(3000, 3000), new T.MeshStandardMaterial({ color: "#0c0b0b", roughness: .34, metalness: .55, transparent: true, opacity: .55 })); sol.receiveShadow = true; scene.add(sol);
  const A = await monter(dApex, ["#3a3c43", "#4a4d55"], ecranApex, 960, 544, BT_APEX), B = await monter(dDeck, ["#e2d9c8", "#2b2c31"], ecranDeck, 512, 256, BT_DECK("#ff6410")); scene.add(A.g, B.g); B.g.scale.setScalar(1.2);
  const la = new T.PointLight("#8fb4ff", 0, 320, 1.6), lb = new T.PointLight("#7fd0ff", 0, 220, 1.6); scene.add(la, lb);
  let neutre, on = S.pose !== undefined ? 1 : 0, vu = 0, der = -1, tx = 0, X = 0; addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") tx = e.clientX / innerWidth - .5; });
  await M.boucle((dt, t) => {
    const fige = S.pose !== undefined, cible = fige || el.classList.contains("allume") ? 1 : 0; on = fige ? 1 : on + (cible - on) * (1 - Math.exp(-dt * 3.2)); vu += dt; X += (tx - X) * .05; const pt = M.w < M.h * 1.05, tt = fige ? (S.seul === "apex" ? 1.6 : 5.6) : t;
    if (Math.floor(tt * 12) !== der) { der = Math.floor(tt * 12); A.dessine(tt, lisse(.15, .8, on)); B.dessine(tt, lisse(.35, 1, on)); }
    // silhouettes : seules les barres de lumière tournent ; allumées : le studio s'éclaire
    scene.environmentRotation.z = fige ? 0 : Math.sin(t * .45) * .9 * (1 - on * .75); scene.environmentIntensity = mix(.5, .8, on); l.intensity = on * 1.9; la.intensity = on * 1500; lb.intensity = on * 260;
    const a = fige ? 0 : X * .5 + Math.sin(t * .35) * .12; if (pt) { A.g.position.set(0, 62, 0); B.g.position.set(0, -62, 0); } else { A.g.position.set(-46, -22, 0); B.g.position.set(104, 4, 0); }
    A.g.rotation.z = Math.PI + (pt ? -.3 : -.4) + a; const ap = Math.sin(Math.PI * Math.min(1, on * 1.15)); A.bts[0].enfonce(ap); B.bts[0].enfonce(ap); B.g.rotation.z = (pt ? .22 : -.34) + a; la.position.copy(A.g.position).add(new T.Vector3(0, -80, 70)); lb.position.copy(B.g.position).add(new T.Vector3(0, -80, 60));
    const di = (pt ? 800 : 540 * M.recul) * mix(1.1, 1, on), e = pt ? .78 : .5; cam.position.set(0, -Math.cos(e) * di, Math.sin(e) * di + 20); cam.lookAt(0, pt ? -12 : 0, pt ? 10 : 24); M.cadrer(pt ? 0 : .08, pt ? .085 : .05);
    if (S.seul) { const O = S.seul === "apex" ? A : B; A.g.visible = O === A; B.g.visible = O === B; sol.visible = false; O.g.position.set(0, 0, 0); O.g.rotation.z = O === A ? Math.PI - .42 : -.42; scene.environmentIntensity = .85; l.intensity = 1.9; l.castShadow = false; neutre ??= studio(r, "#55534f", [[[-60, -50, 60], [60, 50], "#ffffff", 6], [[70, -30, 30], [14, 90], "#ffffff", 9], [[0, -20, 90], [90, 60], "#ffffff", 3]]); scene.environment = neutre; scene.environmentRotation.z = 0; la.intensity = lb.intensity = 0; cam.position.set(0, -330, O === A ? 300 : 150); cam.lookAt(0, 0, O === A ? 10 : 38); M.cadrer(0, 0); }
  });
}

export async function eclate(S) {
  const M = moteur(document.getElementById("toile-eclate"), { exposition: 1.06, S }), { scene, cam, r } = M, cur = document.getElementById("ouverture");
  scene.environment = studio(r, "#3c4658", [[[-60, -30, 55], [60, 46], "#ffffff", 5], [[60, -30, 20], [12, 90], "#ffffff", 8], [[0, 60, 30], [120, 20], "#8fb4ff", 4]]); scene.environmentIntensity = .72; scene.add(soleil("#ffffff", 2.1, [-110, -130, 210], 110, 6));
  const D = await monter(dDeck, ["#ff6410", "#26272b"], ecranDeck, 512, 256, BT_DECK("#f5ede2"), "#1c1200"), G = new T.Group(); scene.add(G); G.add(D.g); const g = D.g.children[0], [boitier, dos, dalle, verre, bt, voyant, marque] = D.pieces, tous = [boitier, dos, dalle, verre, bt, voyant, marque], N = new T.Vector3(...dDeck.ecran.normale).normalize(), p0 = tous.map((o) => o.position.clone());
  // l'électronique : écran, carte, capteur, buzzer (formes simplifiées aux dimensions réelles)
  const E = new T.Group(), X = new T.Vector3(...dDeck.ecran.droite), Y = new T.Vector3(...dDeck.ecran.haut), bas = new T.Matrix4().makeBasis(X, Y, N), mt = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: .5, ...o }), bx = (w, h, e, m, x, y, z, par) => { const o = new T.Mesh(new T.BoxGeometry(w, h, e), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; par.add(o); return o; };
  const or = mt("#d8a93c", { metalness: .9, roughness: .3 }), noir = mt("#141518"), gris = mt("#b9bdc3", { metalness: .9, roughness: .35 }), ecr = new T.Group(), esp = new T.Group(), cap = new T.Group();
  bx(27.3, 27.8, 1.2, mt("#163a7a"), 0, -1, 0, ecr); bx(25, 14.5, 1.4, noir, 0, 2, 1.2, ecr); for (let i = 0; i < 4; i++) bx(1.6, 1.6, 1.5, or, -3.8 + i * 2.54, 11.2, 0, ecr);
  bx(51.5, 28.3, 1.5, mt("#17191d"), 0, 0, 0, esp); bx(18, 16, 3, gris, 13, 0, 2.2, esp); bx(6, 18, .4, or, 24, 0, 1, esp); bx(8, 7.5, 2.8, gris, -23.5, 0, 2, esp); for (let i = 0; i < 15; i++) for (const s of [-1, 1]) bx(1.5, 1.5, 2.4, or, -18 + i * 2.54, s * 12.7, 0, esp); for (const s of [-1, 1]) bx(3.5, 3.5, 2, noir, -21, s * 9, 1.6, esp);
  bx(12, 15.5, 5.5, mt("#2f7fd6"), 0, 0, 0, cap); for (let i = 0; i < 4; i++) bx(9, 1.1, .5, noir, 0, -4.5 + i * 3, 2.7, cap);
  for (const o of [ecr, esp, cap]) { o.applyMatrix4(bas); E.add(o); } g.add(E); const C = new T.Vector3(...dDeck.ecran.centre), dep = (o, h, u, n) => o.position.copy(C).addScaledVector(X, h).addScaledVector(Y, u).addScaledVector(N, n);
  let v = 0, auto = true, t0 = 0, der = -1; for (const k of ["pointerdown", "keydown", "input", "focus"]) cur.addEventListener(k, () => { auto = false; });
  await M.boucle((dt, t) => {
    if (auto) { t0 += dt; cur.value = lisse(.9, 3.6, t0); if (t0 > 4) auto = false; } v = S.pose !== undefined ? 1 : v + (+cur.value - v) * (1 - Math.exp(-dt * 7)); const tt = S.pose !== undefined ? 1 : t; if (Math.floor(tt * 10) !== der) { der = Math.floor(tt * 10); D.dessine(tt, 1); }
    tous.forEach((o, i) => { o.position.copy(p0[i]).addScaledVector(N, [62, -44, 27, 27, 80, 62, 62][i] * v); }); dep(ecr, 0, 0, -3 + 27 * v); dep(esp, 0, -22, mix(-9, -10, v)); dep(cap, -22, -30, mix(-8, 22, v)); E.visible = v > .03;
    G.rotation.z = mix(-.42, -.98, v) + (S.pose !== undefined ? 0 : Math.sin(t * .4) * .13); const di = 255 * M.recul * mix(.82, 1.12, v); cam.position.set(0, -di * .86, di * .5 + 30); cam.lookAt(0, 0, 30); M.cadrer(0, 0);
  });
}
