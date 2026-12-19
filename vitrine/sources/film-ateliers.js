// Ouverture de « Pourquoi SHW3D » : la tête d'impression au travail sur une vraie carte, sous le titre « Deux ateliers ».
import { T, modele, filament, piece, studio, soleil, moteur, coupeLibre, mix } from "./commun.js";
import { teteImpression } from "./tete.js"; import donnees from "modele:carte";

export async function ateliers(S) {
  const M = moteur(document.getElementById("film"), { exposition: 1.1, S }), { scene, cam, r } = M;
  scene.environment = studio(r, "#17130f", [[[-60, -35, 45], [46, 46], "#fff3e2", 6], [[58, -40, 18], [9, 90], "#ffffff", 12], [[-20, 60, 40], [110, 16], "#ff8a45", 5], [[0, -60, 70], [60, 10], "#ffffff", 7]]); scene.environmentIntensity = .85;
  const l = soleil("#fff4e6", 2.6, [-120, -130, 190], 130, 4); scene.add(l); const f = new T.DirectionalLight("#eaf1ff", 1.6); f.position.set(120, -240, 60); scene.add(f);
  const A = new T.Group(), coupe = coupeLibre(), [g0] = await modele(donnees), { groupe: tete, tourner } = teteImpression(); coupe.uCoupe.value = 1; coupe.uChaud.value = 1; coupe.uHaut.value = 1.2;
  A.add(piece(g0, filament("#efe6d2", "unie", coupe)), tete); const lueur = new T.PointLight("#ff8a3c", 700, 70, 2); A.add(lueur);
  const pl = new T.Mesh(new T.PlaneGeometry(900, 900), new T.MeshStandardMaterial({ color: "#2b2622", metalness: .5, roughness: .55 })); pl.position.z = -.05; pl.receiveShadow = true; A.add(pl); scene.add(A);
  const viser = (p, v, fov, roulis = 0) => { cam.fov = fov * (M.portrait ? 1.45 : 1); cam.updateProjectionMatrix(); cam.position.set(...p); cam.lookAt(...v); cam.rotateZ(roulis); cam.updateMatrixWorld(); };
  await M.boucle((dt, t) => {
      if (S.temps < 0 && t > 0) return false; const b = Math.min(4, Math.max(0, S.temps));
      tourner(t * 24); const x = Math.sin(b * 2.4) * 22, y = Math.cos(b * 1.7) * 9; tete.position.set(x, y, 1.25); coupe.uTete.value.set(x, y, 1.2); lueur.position.set(x, y - 4, 4); const k = b % 2 / 2;
      if (b < 2) viser([mix(-74, -40, k) + x * .5, mix(-92, -70, k), mix(5, 11, k)], [x, y, 9], 30, -.1); else viser([mix(62, 34, k), mix(-118, -128, k), mix(30, 62, k)], [x * .6 - 8, y, mix(40, 56, k)], 36, .09); M.cadrer(M.portrait ? 0 : .14, M.portrait ? -.12 : 0);
  });
}
