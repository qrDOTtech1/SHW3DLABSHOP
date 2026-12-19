// Les plans 3D du film des services. S.temps = battement en cours (2 par seconde), -1 quand le film est fini.
import { T, modele, filament, piece, studio, soleil, moteur, coupeLibre, lisse, mix, borne } from "./commun.js";
import donnees from "modele:carte";

export async function film(S, roue) {
  const M = moteur(document.getElementById("film"), { exposition: 1.1, S }), { scene, cam, r } = M;
  scene.environment = studio(r, "#17130f", [[[-60, -35, 45], [46, 46], "#fff3e2", 6], [[58, -40, 18], [9, 90], "#ffffff", 12], [[-20, 60, 40], [110, 16], "#ff8a45", 5], [[0, -60, 70], [60, 10], "#ffffff", 7]]); scene.environmentIntensity = .85;
  const l = soleil("#fff4e6", 2.6, [-120, -130, 190], 130, 4); scene.add(l); const f = new T.DirectionalLight("#eaf1ff", 1.6); f.position.set(120, -240, 60); scene.add(f);
  const [g0, g1] = await modele(donnees);
  // plan 1 : l'engrenage qui pousse et se met à tourner
  const B = new T.Group(), cB = coupeLibre(), noir = filament("#1d1d1f"), rouge = filament("#f04c00", "unie", cB), R1 = new T.Group(), R2 = new T.Group(); R1.add(piece(roue(18, 19, 23.5, 5), rouge)); R2.add(piece(roue(18, 19, 23.5, 5), noir)); B.add(R1, R2); scene.add(B); R2.position.set(43.2, 6, 0);
  const eclats = Array.from({ length: 16 }, (_, i) => { const s = new T.Shape(), a = 1 + (i * 37 % 10) / 6; s.moveTo(-a, -a * .8); s.lineTo(a, -a); s.lineTo(a * .6, a); s.lineTo(-a * .7, a * .8); const m = piece(new T.ExtrudeGeometry(s, { depth: a, bevelEnabled: false }), noir), u = i * 2.4; m.userData.v = [Math.cos(u) * (40 + i * 5), Math.sin(u) * (40 + i * 4), 20 + (i * 29 % 60), u]; B.add(m); return m; });
  // plan 2 : la carte qui fonce vers la caméra
  const C = new T.Group(); C.add(piece(g0, filament("#efe6d2")), piece(g1, filament("#6d1f2c"))); scene.add(C);
  const ondes = [0, 1, 2, 3].map(() => { const m = new T.Mesh(new T.RingGeometry(.955, 1, 96), new T.MeshBasicMaterial({ color: "#fff", transparent: true, opacity: 0, toneMapped: false, depthWrite: false })); scene.add(m); return m; });
  const viser = (p, v, fov, roulis = 0) => { cam.fov = fov * (M.portrait ? 1.45 : 1); cam.updateProjectionMatrix(); cam.position.set(...p); cam.lookAt(...v); cam.rotateZ(roulis); cam.updateMatrixWorld(); };
  await M.boucle((dt, t) => {
    if (S.temps < 0 && t > 0) return false; const b = Math.max(0, S.temps), plan = b < 4 ? 1 : 2;
    B.visible = plan === 1; C.visible = plan === 2; ondes.forEach((m) => { m.visible = plan === 2; });
    if (plan === 1) {
      const k = b / 4, h = lisse(.02, .42, k) * 8; cB.uCoupe.value = k < .43 ? 1 : 0; cB.uHaut.value = k < .43 ? Math.max(.2, Math.ceil(h / .2) * .2) : 1e4; const tr = lisse(.46, .62, k) * (k - .46) * 11; R1.rotation.z = tr; R2.rotation.z = -tr + Math.PI / 18; R2.position.z = mix(90, 0, lisse(.3, .46, k));
      eclats.forEach((m) => { const [vx, vy, vz, u] = m.userData.v, q = k * 2; m.position.set(vx * q, vy * q, 8 + vz * q - 60 * q * q); m.rotation.set(u + q * 7, u * 2 + q * 5, q * 4); m.visible = k < .5; });
      viser([mix(-34, 52, k), mix(-96, -84, k), mix(26, 62, k)], [mix(0, 20, k), 2, 3], 34, mix(-.12, .06, k)); M.cadrer(M.portrait ? -.04 : .1, M.portrait ? -.12 : -.05);
    } else {
      const k = borne((b - 4) / 4, 0, 1), a = 1 - Math.pow(1 - borne(k * 2.1, 0, 1), 4); C.position.set(0, mix(420, 0, a), mix(60, 0, a)); C.rotation.set(Math.PI / 2 - .08, 0, mix(-9.2, .16 - k * .34, a), "ZXY");
      ondes.forEach((m, i) => { const q = (k * 3.2 - .9 - i * .28); m.position.set(0, 4, 0); m.rotation.x = Math.PI / 2; m.scale.setScalar(Math.max(.01, 30 + q * 70)); m.material.opacity = q > 0 ? Math.max(0, 1 - q) * .8 : 0; });
      viser([mix(-24, 16, k), mix(-232, -205, k), mix(-14, 12, k)], [0, 0, 0], 28, mix(-.1, -.03, k)); M.cadrer(M.portrait ? 0 : .17, M.portrait ? -.14 : -.05);
    }
  });
}
