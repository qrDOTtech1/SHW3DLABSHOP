// Tête d'impression détaillée. Origine : la pointe de la buse. X à droite, -Y vers la caméra, Z vers le haut (mm).
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import logoSvg from "marque:shw3d-sombre.svg";

function grain(taille, force, traits) {   // relief fin : plastique moulé ou métal brossé
  const c = document.createElement("canvas"); c.width = c.height = taille; const x = c.getContext("2d"), im = x.createImageData(taille, taille); let g = 11; const r = () => (g = (g * 16807) % 2147483647) / 2147483647;
  for (let j = 0; j < taille; j++) { let v = r(); for (let i = 0; i < taille; i++) { if (!traits || r() > .97) v = r(); const k = 128 + (v - .5) * force; im.data.set([k, k, k, 255], (j * taille + i) * 4); } } x.putImageData(im, 0, 0);
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t;
}

export function teteImpression() {
  const g = new T.Group(), moule = grain(256, 200, false), brosse = grain(256, 180, true); moule.repeat.set(.09, .09); brosse.repeat.set(2, 2);
  const carter = new T.MeshPhysicalMaterial({ color: "#3a3b40", roughness: .5, bumpMap: moule, bumpScale: .35, clearcoat: .12, clearcoatRoughness: .5 });
  const facade = new T.MeshPhysicalMaterial({ color: "#55575d", roughness: .42, bumpMap: moule, bumpScale: .25, clearcoat: .25, clearcoatRoughness: .4 });
  const creux = new T.MeshStandardMaterial({ color: "#08080a", roughness: .9 }), pale = new T.MeshPhysicalMaterial({ color: "#6a6d75", roughness: .38, side: T.DoubleSide });
  const laiton = new T.MeshStandardMaterial({ color: "#dba94a", metalness: 1, roughness: .24, roughnessMap: null }), acier = new T.MeshStandardMaterial({ color: "#b9bdc3", metalness: 1, roughness: .3, bumpMap: brosse, bumpScale: .12 });
  const visM = new T.MeshStandardMaterial({ color: "#8e9299", metalness: 1, roughness: .28 }), silicone = new T.MeshPhysicalMaterial({ color: "#e8570c", roughness: .62, sheen: .35, sheenColor: "#ffb48a" });
  const orange = new T.MeshPhysicalMaterial({ color: "#ff6410", roughness: .34, clearcoat: .5 });
  const pose = (geo, mat, x = 0, y = 0, z = 0, parent = g) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const tour = (pts, seg = 64) => { const k = new T.LatheGeometry(pts.map((p) => new T.Vector2(...p)), seg); k.rotateX(Math.PI / 2); return k; };
  const boite = (w, d, h, r) => new RoundedBoxGeometry(w, d, h, 5, r);
  /** Profil dessiné de face (X, Z), épaissi vers l'arrière, arêtes adoucies. */
  const face = (dessin, prof, biseau = 1, trous = []) => { const s = new T.Shape(); dessin(s); for (const t of trous) { const p = new T.Path(); t(p); s.holes.push(p); }
    const k = new T.ExtrudeGeometry(s, { depth: prof - 2 * biseau, bevelSize: biseau, bevelThickness: biseau, bevelSegments: 5, curveSegments: 40 }); k.translate(0, 0, biseau - prof); k.rotateX(Math.PI / 2); return k; };

  /* 1. Buse : pointe, cône, collet, six pans chanfreinés */
  pose(tour([[0, 0], [.42, 0], [.5, .06], [.62, .42], [.75, .5], [2.75, 2.45], [2.95, 2.8], [2.95, 3.1]]), laiton);
  pose(tour([[2.6, 3], [3.15, 3.05], [3.45, 3.35], [3.45, 5.75], [3.15, 6.05], [2.6, 6.1]], 6), laiton);
  pose(tour([[2.5, 6], [2.5, 7.4]]), laiton);

  /* 2. Bloc chauffant dans sa chaussette en silicone, avec lèvre, tenons et fils */
  pose(boite(21, 15, 9.4, 2.2), silicone, 0, 1.2, 11.6); pose(boite(22, 16, 1.5, .7), silicone, 0, 1.2, 15.8);
  pose(tour([[3.4, 6.4], [4.6, 6.4], [5, 6.8], [5, 7.4]]), silicone);
  for (const s of [-1, 1]) pose(boite(2, 5.5, 4.2, .8), silicone, s * 10.9, 1.2, 11.4);
  pose(tour([[2.1, 16], [2.1, 22]]), acier);
  const fil = (pts, r, mat) => pose(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), 40, r, 10), mat);
  fil([[6, 8, 12], [8, 12.5, 13], [9, 14, 20], [9, 14, 30]], .75, new T.MeshStandardMaterial({ color: "#b3201c", roughness: .5 })); fil([[4, 8, 12], [5, 13, 13.5], [6, 14.5, 20], [6, 14.5, 30]], .75, new T.MeshStandardMaterial({ color: "#e9e6df", roughness: .5 }));

  /* 3. Radiateur derrière la façade, visible entre le bloc et le carter */
  for (let i = 0; i < 4; i++) pose(tour([[2.2, 18.2 + i * 1.7], [8.4, 18.2 + i * 1.7], [8.6, 18.4 + i * 1.7], [8.6, 18.9 + i * 1.7], [8.4, 19.1 + i * 1.7], [2.2, 19.1 + i * 1.7]]), acier, 0, 1, 0);

  /* 4. Carter : menton effilé, flancs, capot */
  const coque = (e) => (s) => { const L = 23 + e, H = 84 + e; s.moveTo(-13 - e, 22.5 - e); s.lineTo(13 + e, 22.5 - e); s.bezierCurveTo(17 + e, 22.5, 18 + e, 25, 19.5 + e, 28.5); s.bezierCurveTo(21.5 + e, 33, L, 35, L, 40); s.lineTo(L, H - 7); s.quadraticCurveTo(L, H, L - 7, H); s.lineTo(-L + 7, H); s.quadraticCurveTo(-L, H, -L, H - 7); s.lineTo(-L, 40); s.bezierCurveTo(-L, 35, -21.5 - e, 33, -19.5 - e, 28.5); s.bezierCurveTo(-18 - e, 25, -17 - e, 22.5, -13 - e, 22.5 - e); };
  pose(face(coque(0), 30, 1.6), carter, 0, -10.2, 0);
  pose(face(coque(-.8), 1.2, .3), creux, 0, -10.9, 0);                                       // joint d'ombre entre carter et façade
  const CZ = 54, RV = 15.4;
  pose(face(coque(-.3), 5, 1.3, [(p) => p.absarc(0, CZ, RV, 0, Math.PI * 2, true)]), facade, 0, -14.6, 0);

  /* 5. Ventilateur : puits, rotor à neuf pales, grille */
  const roueV = new T.Group(); roueV.position.set(0, -11.2, CZ); g.add(roueV);
  const puits = new T.CylinderGeometry(RV + .1, RV + .1, 6, 96, 1, true); pose(puits, new T.MeshStandardMaterial({ color: "#17181b", roughness: .6, side: T.DoubleSide }), 0, -11.4, CZ); pose(new T.CircleGeometry(RV, 64).rotateX(Math.PI / 2), creux, 0, -9.5, CZ);
  pose(new T.CylinderGeometry(5.6, 5.6, 3.4, 48), pale, 0, 0, 0, roueV); pose(new T.CylinderGeometry(4.7, 4.7, .2, 48), orange, 0, -1.8, 0, roueV);
  for (let k = 0; k < 9; k++) {
    const n = 14, m = 5, pts = [], idx = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const u = i / n, v = j / m - .5, r = 5.3 + u * 9.1, a = k / 9 * 6.2832 + u * .5 + v * (.52 + u * .12); pts.push(Math.cos(a) * r, v * 3 * (1 - u * .25), Math.sin(a) * r); if (i < n && j < m) { const q = i * (m + 1) + j; idx.push(q, q + m + 1, q + 1, q + 1, q + m + 1, q + m + 2); } }
    const b = new T.BufferGeometry(); b.setAttribute("position", new T.Float32BufferAttribute(pts, 3)); b.setIndex(idx); b.computeVertexNormals(); pose(b, pale, 0, 0, 0, roueV);
  }
  pose(new T.TorusGeometry(RV + .55, .62, 20, 120).rotateX(Math.PI / 2), orange, 0, -14.5, CZ);
  for (const r of [5.2, 8.6, 12]) pose(new T.TorusGeometry(r, .34, 12, 96).rotateX(Math.PI / 2), visM, 0, -14.1, CZ);
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2, b = pose(new T.CylinderGeometry(.34, .34, RV - 5, 10), visM, Math.cos(a) * (RV + 5) / 2, -14.1, CZ + Math.sin(a) * (RV + 5) / 2); b.rotation.set(0, -a + Math.PI / 2, 0); b.rotation.order = "YXZ"; b.geometry.rotateX(Math.PI / 2); }

  /* 6. Vis à six pans creux, logées dans la façade */
  const creuse = new T.CylinderGeometry(1.15, 1.15, .5, 6), teteVis = tour([[2.4, 0], [2.35, 1.15], [2, 1.5], [0, 1.5]], 40); teteVis.rotateX(Math.PI / 2);
  for (const [x, z] of [[-17.6, 38.4], [17.6, 38.4], [-17.6, 69.6], [17.6, 69.6]]) { const c = pose(new T.CylinderGeometry(3, 3, .5, 40), creux, x, -14.42, z); c.castShadow = false; pose(teteVis, visM, x, -14.1, z); pose(creuse, creux, x, -15.55, z); }

  /* 7. Ouïes latérales */
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { pose(boite(.8, 15, 1.7, .35), creux, s * 23, 8, 44 + i * 4.4); pose(boite(.9, 15.6, .6, .28), carter, s * 23.25, 8, 45.25 + i * 4.4); }

  /* 8. Conduits de refroidissement : ils descendent des flancs et soufflent sous la buse */
  for (const s of [-1, 1]) {
    const d = (q) => { q.moveTo(s * 20.4, 34); q.bezierCurveTo(s * 20.6, 22, s * 19.6, 13, s * 13.4, 6.4); q.lineTo(s * 9.3, 3.1); q.quadraticCurveTo(s * 8.1, 2.4, s * 7.7, 3.6); q.lineTo(s * 7.3, 4.7); q.quadraticCurveTo(s * 7.2, 5.5, s * 8, 6.2); q.bezierCurveTo(s * 12.6, 11, s * 14.2, 18, s * 13.9, 26); q.lineTo(s * 14, 34); };
    pose(face(d, 15, .8), carter, 0, -6.4, 0); const b = pose(boite(.5, 11.4, 1.7, .2), creux, s * 7.25, 1.1, 4.35); b.rotation.y = s * .35; b.castShadow = false;
    const n = pose(face((q) => { q.moveTo(s * 19.1, 30); q.bezierCurveTo(s * 19.2, 22, s * 18.3, 14.5, s * 13.8, 9); q.lineTo(s * 13.1, 9.5); q.bezierCurveTo(s * 17.2, 15, s * 18, 22, s * 17.9, 30); }, .8, .15), orange, 0, -6.05, 0); n.castShadow = false;
  }

  /* 9. Barre lumineuse, plaque au logo, gaine */
  const led = new T.MeshBasicMaterial({ color: new T.Color("#fff1dc").multiplyScalar(1.6), toneMapped: false }); const b = pose(boite(15, 1, 1.2, .4), led, 0, -14.7, 27.2); b.castShadow = false; pose(boite(17, .8, 2.4, .5), creux, 0, -14.4, 27.2);
  const c = document.createElement("canvas"); c.width = 1096; c.height = 200; const x = c.getContext("2d"); x.scale(.5, .5); x.translate(-67.4, -33.8);
  for (const m of logoSvg.matchAll(/<path[^>]*>/g)) { x.fillStyle = (m[0].match(/fill="([^"]+)"/) || [])[1] || "#fff"; x.fill(new Path2D(m[0].match(/ d="([^"]+)"/)[1]), /evenodd/.test(m[0]) ? "evenodd" : "nonzero"); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 16; const pl = pose(new T.PlaneGeometry(21, 21 * 200 / 1096).rotateX(Math.PI / 2), new T.MeshStandardMaterial({ map: t, transparent: true, roughness: .5 }), 0, -14.7, 77.4); pl.castShadow = false;
  pose(tour([[0, 84], [4.6, 84], [4.6, 87], [3.6, 88], [3.6, 91], [0, 91]], 40), visM, 0, 6, 0); fil([[0, 6, 90], [0, 6, 120], [8, 14, 170], [30, 30, 230]], 2, new T.MeshPhysicalMaterial({ color: "#f3f1ea", roughness: .25, transparent: true, opacity: .82 }));
  return { groupe: g, tourner: (a) => { roueV.rotation.y = a; } };
}
