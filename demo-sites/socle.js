import * as T from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
/**
 * Socle commun des scènes de métier. Une scène = scenes/<metier>.js :
 *   export const fond = "#couleur";  export default (o) => poser      poser(q) place tout pour q de 0 à 1 (défilement).
 * poser doit être une fonction pure de q (on peut défiler en arrière) et finir par o.regarder(position, cible).
 * Repère : sujet autour de (0,0,0), face à +z, environ 4,5 unités de haut. Le socle décale le cadre pour laisser la place au texte.
 */
const c01 = (x) => Math.min(1, Math.max(0, x)), et = (p, a, b) => { const x = c01((p - a) / (b - a)); return x * x * (3 - 2 * x); };
const M = (c, r = .6, m = 0, x = {}) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...x });

export function lancer(scene, fond, hote, histoire) {
  const rd = new T.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  rd.setPixelRatio(Math.min(devicePixelRatio, 1.75)); rd.shadowMap.enabled = true; rd.shadowMap.type = T.PCFShadowMap;
  rd.toneMapping = T.ACESFilmicToneMapping; rd.toneMappingExposure = .92; rd.domElement.setAttribute("aria-hidden", "true");
  const sc = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, .05, 60); sc.background = new T.Color(fond);
  const pm = new T.PMREMGenerator(rd); sc.environment = pm.fromScene(new RoomEnvironment(), .04).texture; sc.environmentIntensity = .32;
  const bt = (w, h, d, m, x = 0, y = 0, z = 0, r = .03, g = sc) => { const b = new T.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; g.add(b); return b; };
  const cy = (r1, r2, h, m, x = 0, y = 0, z = 0, g = sc, n = 40) => { const b = new T.Mesh(new T.CylinderGeometry(r1, r2, h, n), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; g.add(b); return b; };
  const sol = new T.DirectionalLight("#fff1dc", 2.3); sol.position.set(4, 5, 7); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048);
  Object.assign(sol.shadow.camera, { left: -5, right: 5, top: 5, bottom: -4 }); sol.shadow.normalBias = .03; sc.add(sol);
  // Voile sombre entre le décor et l'objet présenté (objet à z > 1,5) : le regard ne va que sur le mécanisme
  const voile = new T.Mesh(new T.PlaneGeometry(30, 20), new T.MeshBasicMaterial({ color: "#06181c", transparent: true, opacity: 0, depthWrite: false })); voile.position.z = 1.45; voile.renderOrder = -1; sc.add(voile);
  const lampe = new T.PointLight("#fff3dd", 0, 8, 1.2); lampe.position.set(1.2, 1.4, 4.6); sc.add(lampe);
  let W, H, tact, rot = 0, tire = null; const souris = { x: 0, y: 0 };
  const taille = () => { W = hote.clientWidth; H = hote.clientHeight; if (!W || !H) return; tact = W < 820; rd.setSize(W, H, false); cam.aspect = W / H; tact ? cam.setViewOffset(W, H, 0, -H * .17, W, H) : cam.setViewOffset(W, H, -W * .2, 0, W, H); cam.updateProjectionMatrix(); };
  hote.append(rd.domElement); taille(); addEventListener("resize", taille);
  addEventListener("pointermove", (e) => { if (e.pointerType !== "touch") { souris.x = e.clientX / innerWidth - .5; souris.y = e.clientY / innerHeight - .5; } if (tire !== null) { rot += (e.clientX - tire) * .006; tire = e.clientX; } });
  hote.addEventListener("pointerdown", (e) => { tire = e.clientX; }); for (const n of ["pointerup", "pointercancel"]) addEventListener(n, () => { tire = null; });
  const o = { T, sc, sol, rd, M, bt, cy, c01, et, souris, tact: () => tact, tour: () => rot, temps: () => horloge,
    assombrir: (x) => { voile.material.opacity = x * .8; voile.visible = x > .01; lampe.intensity = x * 9; },
    regarder: (p, v) => { cam.position.copy(p); cam.position.x += souris.x * .5; cam.position.y -= souris.y * .3; cam.lookAt(v); } };
  let p = 0, vu = true, horloge = 0, avant = 0; const poser = scene(o);
  new IntersectionObserver(([e]) => { vu = e.isIntersecting; }).observe(histoire);
  const but = () => { const r = histoire.getBoundingClientRect(); return c01(-r.top / Math.max(1, r.height - innerHeight)); };
  const images = []; function image(t) { const dt = Math.min(.05, (t - avant) / 1000 || .016); images.push(t - avant); if (images.length > 120) images.shift(); avant = t; horloge = t / 1000; if (vu && !document.hidden) { p += (but() - p) * (1 - Math.exp(-dt * 7)); if (tire === null) rot *= Math.exp(-dt * 1.4); poser(p); rd.render(sc, cam); } requestAnimationFrame(image); }
  poser(0); rd.compile(sc, cam); rd.render(sc, cam); requestAnimationFrame(image);
  return { poser: (q) => { poser(q); rd.render(sc, cam); }, images, info: rd.info };
}
