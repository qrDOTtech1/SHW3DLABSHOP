import { T, modele, filament, piece, puce, studio, soleil, moteur, coupeLibre, jalons, lisse, borne, mix } from "./commun.js";
import { teteImpression } from "./tete.js";
import donnees from "modele:carte";

const C = 0.2, LARG = 85, HAUT = 55;
export async function impression(S) {
  const toile = document.getElementById("toile-impression"), M = moteur(toile, { exposition: 1.05, S }), { scene, cam, r } = M;
  scene.environment = studio(r, "#0a0a0b", [[[-60, -30, 50], [46, 46], "#fff6ea", 5], [[55, -45, 22], [12, 70], "#eaf2ff", 8], [[10, 70, 26], [100, 12], "#ffb27a", 2.4], [[0, -60, 70], [50, 12], "#ffffff", 5]]);
  scene.environmentIntensity = .62;
  const cle = soleil("#fff8ef", 2.3, [-120, -90, 210], 120, 4); scene.add(cle);

  // la carte, vraie géométrie
  const [g0, g1] = await modele(donnees), coupe = coupeLibre();
  const corps = filament("#efe6d2", "unie", coupe), decor = filament("#6d1f2c", "unie", coupe);
  const carte = new T.Group(); const pd = piece(g1, decor); carte.add(piece(g0, corps), pd); scene.add(carte);
  const nfc = puce(); scene.add(nfc);

  // le plateau texturé
  const n = 256, cv = document.createElement("canvas"); cv.width = cv.height = n; const x = cv.getContext("2d"), im = x.createImageData(n, n);
  let germe = 7; const alea = () => (germe = (germe * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n * n; i++) { const v = 90 + alea() * 165 * (alea() > .55 ? 1 : .45); im.data.set([v, v, v, 255], i * 4); } x.putImageData(im, 0, 0);
  const bruit = new T.CanvasTexture(cv); bruit.wrapS = bruit.wrapT = T.RepeatWrapping; bruit.repeat.set(14, 14); bruit.anisotropy = 8;
  const halo = document.createElement("canvas"); halo.width = halo.height = 512; const hk = halo.getContext("2d"), hd = hk.createRadialGradient(256, 256, 20, 256, 256, 250);
  hd.addColorStop(0, "#fff"); hd.addColorStop(.35, "#999"); hd.addColorStop(1, "#000"); hk.fillStyle = hd; hk.fillRect(0, 0, 512, 512);
  const plateau = new T.Mesh(new T.PlaneGeometry(900, 900), new T.MeshStandardMaterial({ color: "#37322c", metalness: .5, roughness: .6, bumpMap: bruit, bumpScale: 1.4, transparent: true, alphaMap: new T.CanvasTexture(halo) }));
  plateau.receiveShadow = true; plateau.position.z = -.05; scene.add(plateau);

  // la tête d'impression
  const { groupe: tete, tourner } = teteImpression(); scene.add(tete);
  const face = new T.DirectionalLight("#f2f5ff", 1.5); face.position.set(-60, -260, 90); scene.add(face);
  const lueur = new T.PointLight("#ff8a3c", 420, 60, 2); scene.add(lueur);

  const serie = document.getElementById("impression"), id = (k) => document.getElementById(k), jauge = [...document.querySelectorAll("#jauge i")];
  const cible = () => { const b = serie.getBoundingClientRect(); return borne(-b.top / Math.max(1, b.height - innerHeight), 0, 1); };
  const pose = undefined; let p = pose !== undefined ? +pose : cible(), vu = [0, null];

  // caméra : [azimut°, hauteur°, distance, viseX, viseY, viseZ] ; écran large puis téléphone
  const LG = [[0, [-30, 19, 262, 0, 0, 20]], [.2, [-24, 9, 205, 4, -8, 12]], [.4, [24, 46, 245, 0, 0, 2]], [.6, [34, 24, 265, 0, 0, 16]], [.8, [-18, 38, 240, 0, 0, 2]], [1, [0, 8, 250, 0, 0, 44]]];
  const TL = [[0, [-30, 22, 400, 0, 0, 22]], [.2, [-24, 12, 330, 2, -6, 16]], [.4, [20, 50, 400, 0, 0, 2]], [.6, [34, 28, 410, 0, 0, 18]], [.8, [-14, 44, 405, 0, 0, 2]], [1, [0, 8, 430, 0, 0, 40]]];
  const v = new T.Vector3(), coul = { f: new T.Color("#efe6d2"), a: new T.Color("#6d1f2c") };
  S.teinte = (f, a, ff, fa) => { coul.f.set(f); coul.a.set(a); for (const [m, t] of [[corps, ff], [decor, fa]]) { m.metalness = t === "soie" ? .36 : 0; m.roughness = t === "soie" ? .36 : .52; } };
  const buse = new T.Vector3(), trajet = new T.Vector3(); let leve = 0, lance = false; let tourne = 0, tourneV = 0, saisi = null;
  toile.addEventListener("pointerdown", (e) => { if (p > .9) { saisi = e.clientX; toile.setPointerCapture(e.pointerId); } });
  toile.addEventListener("pointermove", (e) => { if (saisi !== null) { tourne += (e.clientX - saisi) * .009; saisi = e.clientX; } });
  for (const k of ["pointerup", "pointercancel"]) toile.addEventListener(k, () => { saisi = null; });

  await M.boucle((dt, t) => {
    if (pose === undefined) p += (cible() - p) * (1 - Math.exp(-dt * 7));
    // ---- l'impression : couche en cours (ent) et part déjà déposée de cette couche (s)
    const couches = jalons([[0, 1.45], [.2, 5.4], [.31, 7], [.47, 7], [.62, 8.8], [.76, 12]], p, false), fini = p > .755;
    const ent = Math.min(12, Math.ceil(couches - 1e-4)), s = fini ? 1 : couches - ent + 1, pause = p > .31 && p < .47;
    coupe.uCoupe.value = fini ? 0 : 1; coupe.uHaut.value = fini ? 1e4 : ent * C; coupe.uBalai.value = pause || fini ? 1 : s;
    const dir = ent % 2 ? [.7071, .7071] : [.7071, -.7071]; coupe.uDir.value.set(...(fini ? [.7071, .7071] : dir));
    pd.visible = ent <= 3 || ent > 10;   // entre les deux, aucune couche ne contient de seconde couleur
    // tête : elle va et vient sur la ligne en cours, dans les limites de la carte
    const o = borne((s - .5) * 104, -48, 48), ex = -dir[1], ey = dir[0]; let a0 = -99, a1 = 99;
    for (const [q, d, m] of [[dir[0] * o, ex, LARG / 2 - 1], [dir[1] * o, ey, HAUT / 2 - 1]]) { const i = (-m - q) / d, j = (m - q) / d; a0 = Math.max(a0, Math.min(i, j)); a1 = Math.min(a1, Math.max(i, j)); }
    const va = pose !== undefined ? .35 : Math.abs(((t * .55) % 2) - 1), k = a1 > a0 ? mix(a0, a1, va) : (a0 + a1) / 2;
    const nx = dir[0] * o + ex * k, ny = dir[1] * o + ey * k;
    const parc = Math.max(lisse(.30, .34, p) * (1 - lisse(.45, .49, p)), lisse(.75, .81, p));
    const sort = lisse(.8, .9, p); trajet.set(mix(nx, 95, parc) + sort * 60, mix(ny, 70, parc), ent * C + .05 + parc * 62 + sort * 320);
    if (!lance) { buse.copy(trajet); lance = true; } const reste = Math.hypot(trajet.x - buse.x, trajet.y - buse.y), pas = Math.min(reste * (1 - Math.exp(-dt * 12)), 380 * dt);
    if (reste > 1e-4) { buse.x += (trajet.x - buse.x) / reste * pas; buse.y += (trajet.y - buse.y) / reste * pas; }
    leve += ((reste > 7 && parc < .5 ? 5 : 0) - leve) * (1 - Math.exp(-dt * 16)); buse.z += (trajet.z - buse.z) * (1 - Math.exp(-dt * 14));
    tete.position.set(buse.x, buse.y, Math.max(buse.z, ent * C + .05) + leve); tete.visible = sort < 1; S.buse = tete.position; tourner(t * 21);
    coupe.uTete.value.set(buse.x, buse.y, ent * C); const ch = (1 - Math.min(1, parc * 2.5)) * (1 - Math.min(1, leve / 2.5)); coupe.uChaud.value = ch; lueur.intensity = 420 * ch; lueur.position.set(tete.position.x, tete.position.y - 3, tete.position.z + 3);
    // puce
    const d = lisse(.335, .43, p); nfc.visible = p > .295 && p < .64; nfc.position.set(mix(46, 0, lisse(.335, .39, p)), mix(-8, 0, d), mix(64, 1.2, d) + (1 - lisse(.295, .35, p)) * 230); nfc.rotation.set(mix(.9, 0, d), mix(-.7, 0, d), mix(1.8, 0, d));
    // la carte se lève
    const l = lisse(.82, .985, p); carte.position.set(0, 0, l * 46); if (l < .5) tourne *= .9;
    tourneV += (tourne - tourneV) * .2; carte.rotation.set(l * 1.42, 0, l * (-.34 + (pose === undefined ? Math.sin(t * .6) * .1 : 0) + tourneV), "ZXY");
    const vite = pose !== undefined ? 1 : 1 - Math.exp(-dt * 8); corps.color.lerp(coul.f, vite); decor.color.lerp(coul.a, vite);
    plateau.material.opacity = 1 - l; plateau.visible = l < .99; scene.environmentIntensity = mix(.62, .95, l);
    serie.style.setProperty("--fin", l.toFixed(3));
    // caméra
    const [az, el, di0, X, Y, Z] = jalons(M.portrait ? TL : LG, p), di = di0 * M.recul, A = az * Math.PI / 180, E = el * Math.PI / 180;
    v.set(X, Y, Z); cam.position.set(X + Math.sin(A) * Math.cos(E) * di, Y - Math.cos(A) * Math.cos(E) * di, Z + Math.sin(E) * di); cam.lookAt(v);
    if (M.portrait) M.cadrer(0, -.17); else M.cadrer(.22, .02);
    // afficheur
    if (vu[0] !== ent || vu[1] !== pause) {
      vu = [ent, pause]; id("nc").textContent = ent; id("nz").textContent = (ent * C).toFixed(1).replace(".", ","); jauge.forEach((e, i) => { e.className = i < ent ? "ok" : ""; });
      id("etat").textContent = pause ? "Pause : pose de la puce" : "Impression";
    }
  });
}
