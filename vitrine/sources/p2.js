import { T, modele, filament, piece, studio, soleil, moteur, lisse, borne, mix } from "./commun.js";
import { telephone, dessiner } from "./telephone.js"; import carte from "modele:carte_meca"; import presentoir from "modele:presentoir"; import porteCle from "modele:porte_cle";

// Trois objets réels, la même gestuelle. « puce » : l'endroit exact où le téléphone lit l'objet.
const OBJETS = {
  carte: { d: carte, tint: [["#3a3d42", "unie"], ["#f26b1d", "unie"]], puce: [0, 0, 3], rot: .2, pos: [0, 0, 0], cam: [36, 400], vise: [0, 0, 4], larg: 50, ondes: "sol" },
  presentoir: { d: presentoir, tint: [["#efe6d2", "unie"], ["#6d1f2c", "unie"]], puce: [-22, -6, 62], rot: .22, pos: [0, 74, 0], cam: [17, 480], vise: [0, 0, 72], larg: 58, ondes: "face" },
  porte_cle: { d: porteCle, tint: [["#1d1d1f", "unie"], ["#c9a227", "soie"]], puce: [5, 0, 4], rot: -.35, pos: [0, 0, 0], cam: [40, 360], vise: [0, 0, 4], larg: 36, ondes: "sol" },
};
export async function scan(S) {
  const toile = document.getElementById("toile-scan"), M = moteur(toile, { exposition: 1.06, S }), { scene, cam, r } = M;
  scene.environment = studio(r, "#8d8f93", [[[-60, -30, 60], [70, 50], "#ffffff", 4.5], [[60, -20, 30], [16, 80], "#ffffff", 7], [[0, 60, 40], [120, 22], "#ffffff", 3], [[0, -70, 12], [90, 10], "#ffffff", 4]]);
  scene.environmentIntensity = .7; const l = soleil("#ffffff", 2.5, [-130, -110, 300], 190, 7); scene.add(l);
  const sol = new T.Mesh(new T.PlaneGeometry(3000, 3000), new T.ShadowMaterial({ opacity: .3, color: "#1a0800" })); sol.receiveShadow = true; scene.add(sol);

  const groupes = {};
  for (const [k, o] of Object.entries(OBJETS)) {
    const g = new T.Group(), ms = (await modele(o.d)).map((geo, i) => piece(geo, filament(o.tint[i][0], o.tint[i][1])));
    for (const m of ms) { m.position.set(...o.pos); g.add(m); } g.rotation.z = o.rot; g.visible = false; scene.add(g); groupes[k] = g;
  }
  const { tel, dedans, coque, ex, tex } = telephone(); scene.add(tel);
  /* les ondes */
  const ondes = [0, 1, 2].map(() => { const m = new T.Mesh(new T.RingGeometry(.94, 1, 72), new T.MeshBasicMaterial({ color: "#fff", transparent: true, opacity: 0, side: T.DoubleSide, depthTest: false, toneMapped: false })); m.renderOrder = 5; scene.add(m); return m; });

  const pose = undefined; let cle = pose && OBJETS[pose] ? pose : (document.querySelector("[data-objet][aria-selected=true]") || {}).dataset?.objet || "carte", depuis = 0, entree = 1;
  let etat = "repos", tE = 0, derniere = "", main = null, auto = 0, joue = false;
  const P = new T.Vector3(), V = new T.Vector3(), cibleT = new T.Vector3(), visT = new T.Vector3(), puce = new T.Vector3(), depart = new T.Vector3(), q = new T.Quaternion(), incl = new T.Euler(), q2 = new T.Quaternion();
  const D = new T.Vector3(), H = new T.Vector3(), U = new T.Vector3(), plan = new T.Plane(), ray = new T.Raycaster(), souris = new T.Vector2(), prise = new T.Vector3(), tmp = new T.Vector3();
  const dire = (e) => { etat = e; tE = 0; document.documentElement.dataset.geste = e; S.geste && S.geste(e, cle); };
  S.objet = (k) => { if (k === cle) { rejouer(); return; } cle = k; entree = 0; main = null; dire("repos"); auto = .55; };
  const rejouer = () => { main = null; dire("repos"); auto = .35; };
  S.rejouer = rejouer;

  const viser = (e) => { const b = toile.getBoundingClientRect(); souris.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); ray.setFromCamera(souris, cam); };
  const touche = (e) => { viser(e); return ray.intersectObject(coque, false).length > 0; };
  toile.addEventListener("touchstart", (e) => { if (touche(e.touches[0])) e.preventDefault(); }, { passive: false });
  toile.addEventListener("pointerdown", (e) => { if (!touche(e)) return; joue = true; auto = 0; toile.setPointerCapture(e.pointerId); if (etat !== "repos") dire("repos"); main = { x: 0 }; plan.setFromNormalAndCoplanarPoint(D, visT); ray.ray.intersectPlane(plan, prise); prise.sub(visT); cibleT.copy(visT); toile.style.cursor = "grabbing"; });
  toile.addEventListener("pointermove", (e) => { if (!main) { toile.style.cursor = touche(e) ? "grab" : ""; return; } viser(e); if (ray.ray.intersectPlane(plan, tmp)) cibleT.copy(tmp).sub(prise); });
  for (const k of ["pointerup", "pointercancel"]) toile.addEventListener(k, () => { main = null; toile.style.cursor = ""; });

  function base() {   // repère de l'écran : D vers la caméra, H à droite, U en haut
    const o = OBJETS[cle], el = o.cam[0] * Math.PI / 180, di = o.cam[1] * (M.portrait ? (cle === "presentoir" ? 1.62 : cle === "carte" ? 1.86 : 2.1) : 1.12 * M.recul); V.set(...o.vise);
    cam.position.set(V.x, V.y - Math.cos(el) * di, V.z + Math.sin(el) * di); cam.lookAt(V); cam.updateMatrixWorld();
    cam.matrixWorld.extractBasis(H, U, D); puce.set(...o.puce).applyAxisAngle(new T.Vector3(0, 0, 1), o.rot); q.copy(cam.quaternion);
    if (M.portrait) M.cadrer(-.07, cle === "presentoir" ? .02 : -.11); else M.cadrer(.1, .01);
  }
  const placer = (v, h, u, d) => v.copy(puce).addScaledVector(H, h).addScaledVector(U, u).addScaledVector(D, d);

  await M.boucle((dt, t) => {
    base(); const o = OBJETS[cle], pt = M.portrait; tE += dt; depuis += dt;
    entree = Math.min(1, entree + dt * 2.2); for (const [k, g] of Object.entries(groupes)) g.visible = k === cle;
    const g = groupes[cle], en = 1 - Math.pow(1 - entree, 4); g.position.z = (1 - en) * 46; g.rotation.z = o.rot + (1 - en) * .9; g.scale.setScalar(mix(.86, 1, en));
    // où va le téléphone
    placer(depart, pt ? 24 : 100, pt ? -118 : -22, 66);
    if (pose !== undefined) { etat = "ouvert"; tE = 3; }
    if (etat === "repos" && !main) { cibleT.lerp(depart, 1 - Math.exp(-dt * 6)); if (!joue && depuis > 1.4 && !auto) { auto = .01; joue = true; } if (auto > 0 && (auto -= dt) <= 0) { auto = 0; dire("approche"); } }
    if (etat === "approche") placer(cibleT, 12, -62, 66);
    if (etat === "lu" || etat === "ouvert") { if (tE < 1.9 && etat === "lu") placer(cibleT, 12, -62 + Math.sin(tE * 60) * Math.exp(-tE * 9) * 2.2, 62); else placer(cibleT, pt ? (cle === "presentoir" ? 60 : 44) : o.larg + 34, pt ? (cle === "presentoir" ? -14 : -60) : (cle === "presentoir" ? 6 : 2), pt ? 40 : 40); }
    if (!derniere) { visT.copy(pose !== undefined ? cibleT : depart); if (etat === "repos") cibleT.copy(depart); }
    if (pose !== undefined) visT.copy(cibleT); else visT.lerp(cibleT, 1 - Math.exp(-dt * (main ? 22 : etat === "approche" ? 3.6 : 6)));
    tel.position.copy(visT);
    const ouvre = etat === "ouvert" || (etat === "lu" && tE > 1.9) ? 1 : 0; incl.x += ((ouvre ? -.02 : etat === "lu" ? -.06 : -.2) - incl.x) * (pose !== undefined ? 1 : 1 - Math.exp(-dt * 6)); incl.z += ((ouvre ? -.05 : pt ? .1 : .26) - incl.z) * (pose !== undefined ? 1 : 1 - Math.exp(-dt * 5));
    incl.y = borne((cibleT.x - visT.x) * .012, -.4, .4); tel.quaternion.copy(q).multiply(q2.setFromEuler(incl)); dedans.position.y = pose !== undefined ? 0 : Math.sin(t * 1.3) * 1.1;
    // lecture : le haut du téléphone passe au-dessus de la puce
    tmp.set(0, 56, 0).applyQuaternion(tel.quaternion).add(visT).sub(puce); const eh = tmp.dot(H), eu = tmp.dot(U), ecart = Math.hypot(eh, eu), dessus = main && (ecart < 34 || (Math.abs(eh) < 34 && eu > 0 && eu < 100));
    if ((etat === "approche" || dessus) && (ecart < 17 || dessus)) { main = null; dire("lu"); if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) try { navigator.vibrate(25); } catch { /* refusé */ } }
    if (etat === "lu" && tE > 2.1) { etat = "ouvert"; S.geste && S.geste("ouvert", cle); document.documentElement.dataset.geste = "ouvert"; tE = 2.1; }
    const lu = etat === "lu" || etat === "ouvert", b = lu ? lisse(.12, .42, tE) * (1 - lisse(1.6, 1.85, tE)) : 0, pg = lu ? 1 - Math.pow(1 - borne((tE - 1.55) / .5, 0, 1), 3) : 0;
    const dg = lu ? borne((tE - 1.1) / .5, 0, 1) : 0, sig = cle + b.toFixed(2) + pg.toFixed(2) + (dg % 1).toFixed(2); if (sig !== derniere) { derniere = sig; dessiner(ex, cle, b, pg, dg < 1 ? dg : 0); tex.needsUpdate = true; }
    ondes.forEach((m, i) => { const f = lu ? tE * 1.15 - i * .24 : ((t * .42 + i / 3) % 1), a = lu ? borne(1 - f, 0, 1) * (f > 0 ? 1 : 0) : (1 - f) * .5; m.position.copy(puce).addScaledVector(D, .4); if (o.ondes === "face") { m.quaternion.copy(g.quaternion); m.rotateX(Math.PI / 2 - .26); } else m.quaternion.identity(); m.scale.setScalar(6 + Math.max(0, f) * (lu ? 62 : 24)); m.material.opacity = a * (pose !== undefined ? 0 : en); });
  });
  document.documentElement.dataset.geste = "repos";
}
