// Briques 3D communes aux trois propositions. Unité : le millimètre, Z vers le haut, comme à l'atelier.
import * as T from "three";
import { MeshoptDecoder } from "meshoptimizer/decoder";
export { T };

export const lisse = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;
export const borne = (x, a, b) => Math.min(b, Math.max(a, x));
/** Valeur interpolée sur des jalons [[position, valeur], …] (nombre ou tableau de nombres). */
export function jalons(js, p, doux = true) {
  if (p <= js[0][0]) return js[0][1];
  for (let i = 1; i < js.length; i++) if (p <= js[i][0]) {
    const [a, va] = js[i - 1], [b, vb] = js[i];
    const t = doux ? lisse(a, b, p) : (p - a) / (b - a);
    return Array.isArray(va) ? va.map((x, k) => mix(x, vb[k], t)) : mix(va, vb, t);
  }
  return js[js.length - 1][1];
}

/* ---------- modèles : la géométrie réelle du moteur SHW 3DLAB ---------- */
const octets = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export async function modele(d) {
  await MeshoptDecoder.ready;
  return d.corps.map((c) => {
    const q = new Uint8Array(c.nv * 8), idx = new Uint8Array(c.ni * 4);
    MeshoptDecoder.decodeVertexBuffer(q, c.nv, 8, octets(c.v));
    MeshoptDecoder.decodeIndexBuffer(idx, c.ni, 4, octets(c.i));
    const s = new Int16Array(q.buffer), p = new Float32Array(c.nv * 3);
    for (let i = 0; i < c.nv; i++) for (let k = 0; k < 3; k++) p[i * 3 + k] = s[i * 4 + k] / 100;
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(p, 3));
    g.setIndex(new T.BufferAttribute(new Uint32Array(idx.buffer), 1));
    g.computeBoundingSphere();
    return g;
  });
}

/* ---------- matière : filament imprimé, avec ses couches, et coupe pleine à n'importe quelle hauteur ---------- */
export const coupeLibre = () => ({ uBas: { value: -1e4 }, uHaut: { value: 1e4 }, uCoupe: { value: 0 }, uBalai: { value: 1 }, uDir: { value: new T.Vector2(.7071, .7071) },
  uChaud: { value: 0 }, uTete: { value: new T.Vector3() } });

const FINITIONS = { unie: [0, .52], mate: [0, .78], soie: [.36, .36] };
export function filament(hex, finition = "unie", coupe = coupeLibre(), lignes = 1) {
  const [metalness, roughness] = FINITIONS[finition];
  const m = new T.MeshPhysicalMaterial({ color: hex, metalness, roughness, flatShading: true, side: T.DoubleSide, specularIntensity: .7 });
  const u = { ...coupe, uCam: { value: new T.Vector3() }, uMVP: { value: new T.Matrix4() }, uMN: { value: new T.Matrix3() }, uLignes: { value: lignes }, uOmbre: { value: new T.Matrix4() }, uPix: { value: .001 } };
  m.userData.u = u;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vObj;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvObj = position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
varying vec3 vObj;
uniform float uBas, uHaut, uCoupe, uBalai, uChaud, uLignes, uPix; uniform vec2 uDir; uniform vec3 uCam, uTete; uniform mat4 uMVP, uOmbre; uniform mat3 uMN;
float rang(vec2 p){ return dot(p, uDir) / 104. + .5; }
bool pose(vec2 p){ return rang(p) < uBalai; }`)
      .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
vec3 nObj = normalize(cross(dFdx(vObj), dFdy(vObj)));
vec3 P = vObj; float prof = gl_FragCoord.z; bool plein = false;
if (gl_FrontFacing) {
  if (uCoupe > .5 && (vObj.z > (pose(vObj.xy) ? uHaut : uHaut - .2) - .002 || vObj.z < uBas - .002)) discard;
} else {
  if (uCoupe < .5) discard;
  vec3 r = vObj - uCam; float t;
  if (uCam.z > uHaut) { t = (uHaut - uCam.z) / r.z; P = uCam + r * t; if (!pose(P.xy)) { t = (uHaut - .2 - uCam.z) / r.z; P = uCam + r * t; } nObj = vec3(0., 0., 1.); }
  else if (uCam.z < uBas) { t = (uBas - uCam.z) / r.z; P = uCam + r * t; nObj = vec3(0., 0., -1.); }
  else discard;
  if (t > .99998 || t < 0.) discard;
  plein = true; prof -= 1.2e-5;   // la face vue de l'intérieur est peinte comme une coupe pleine ; à égalité, elle passe devant
}
// détails du verso enfermés dans la matière : jamais visibles une fois recouverts
if (gl_FrontFacing && uCoupe > .5 && uHaut > .7 && uCam.z > uHaut && vObj.z < .95 && abs(vObj.x) < 41.5 && abs(vObj.y) < 26.5) discard;
gl_FragDepth = prof;`)
      .replace("#include <normal_fragment_begin>", `#include <normal_fragment_begin>
if (plein) normal = normalize(uMN * nObj);
{ bool plat = abs(nObj.z) > .5; vec2 e = vec2(-uDir.y, uDir.x);
  float d = plat ? dot(P.xy, uDir) / .42 : P.z / .2;
  float f = (1. - smoothstep(.22, .55, plein ? uPix * distance(P, uCam) / (.42 * max(.15, abs(normalize(P - uCam).z))) : fwidth(d))) * uLignes;
  vec3 pente = (plat ? vec3(uDir, 0.) * .2 : vec3(0., 0., 1.) * .55) * cos(6.2832 * d) * f;
  normal = normalize(normal + uMN * pente); }
nonPerturbedNormal = normal;`)
      // l'ombre reçue par une coupe se calcule sur le plan de coupe, pas au fond de la pièce
      .replace("#include <lights_fragment_begin>", T.ShaderChunk.lights_fragment_begin.replaceAll("vDirectionalShadowCoord[ i ]", "(vDirectionalShadowCoord[ i ] + uOmbre * vec4(P - vObj, 0.))"))
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
if (uChaud > 0.) { float dt = distance(P, uTete); float trainee = max(0., uBalai - rang(P.xy));
  float g = exp(-dt * dt / 26.) * 1.5 + (P.z > uHaut - .21 && plein ? exp(-trainee * 34.) * .38 * exp(-dt / 26.) : 0.);
  totalEmissiveRadiance += vec3(1., .3, .05) * g * uChaud; }`);
  };
  m.customProgramCacheKey = () => "filament";
  return m;
}
/** Maillage en filament : met à jour les repères de coupe, et coupe aussi l'ombre. */
export function piece(geo, mat, ombre = true) {
  const o = new T.Mesh(geo, mat), u = mat.userData.u, inv = new T.Matrix4();
  o.onBeforeRender = (_r, _s, cam) => {
    inv.copy(o.matrixWorld).invert(); u.uCam.value.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(inv);
    u.uPix.value = 2 * Math.tan(cam.fov * Math.PI / 360) / _r.domElement.height;
    u.uMVP.value.copy(cam.projectionMatrix).multiply(cam.matrixWorldInverse).multiply(o.matrixWorld);
    if (soleil.lumiere) u.uOmbre.value.multiplyMatrices(soleil.lumiere.shadow.matrix, o.matrixWorld);
    u.uMN.value.getNormalMatrix(inv.multiplyMatrices(cam.matrixWorldInverse, o.matrixWorld));
  };
  o.castShadow = ombre; o.receiveShadow = true;
  const d = new T.MeshDepthMaterial({ side: T.DoubleSide });
  d.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uHaut: u.uHaut, uBas: u.uBas });
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vZ;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvZ = position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vZ; uniform float uHaut, uBas;").replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (vZ.z > uHaut || vZ.z < uBas || (uHaut > .7 && uHaut < 1e3 && vZ.z < .95 && abs(vZ.x) < 41.5 && abs(vZ.y) < 26.5)) discard;"); };
  o.customDepthMaterial = d;
  return o;
}

/* ---------- puce NFC : pastille Ø 25 × 0,35 mm, antenne en cuivre ---------- */
export function puce() {
  const n = 1024, c = document.createElement("canvas"); c.width = c.height = n; const x = c.getContext("2d");
  const r = document.createElement("canvas"); r.width = r.height = n; const y = r.getContext("2d");
  x.fillStyle = "#f3efe6"; x.fillRect(0, 0, n, n); y.fillStyle = "#00a000"; y.fillRect(0, 0, n, n);   // V = rugosité, B = métal
  const tracer = (k, coul, l) => { k.strokeStyle = coul; k.lineWidth = l; k.lineJoin = "round"; k.beginPath();
    for (let a = 0; a <= Math.PI * 2 * 7; a += .03) { const R = 470 - a * 5.6; k[a ? "lineTo" : "moveTo"](n / 2 + Math.cos(a) * R, n / 2 + Math.sin(a) * R); }
    k.lineTo(n / 2 + 60, n / 2); k.stroke(); k.beginPath(); k.moveTo(n / 2 - 60, n / 2); k.lineTo(n / 2 - 150, n / 2 + 90); k.lineTo(n / 2 - 330, n / 2 + 330); k.stroke(); };
  tracer(x, "#c9793a", 17); tracer(y, "#0048ff", 17);
  x.fillStyle = "#16171a"; x.fillRect(n / 2 - 62, n / 2 - 46, 124, 92); y.fillStyle = "#005000"; y.fillRect(n / 2 - 62, n / 2 - 46, 124, 92);
  const map = new T.CanvasTexture(c), rm = new T.CanvasTexture(r); map.colorSpace = T.SRGBColorSpace; map.anisotropy = rm.anisotropy = 8;
  const face = new T.MeshStandardMaterial({ map, roughnessMap: rm, metalnessMap: rm, metalness: 1, roughness: 1 });
  const bord = new T.MeshStandardMaterial({ color: "#f3efe6", roughness: .5 });
  const g = new T.CylinderGeometry(12.5, 12.5, .35, 96); g.rotateX(Math.PI / 2);
  const o = new T.Mesh(g, [bord, face, face]); o.castShadow = o.receiveShadow = true; return o;
}

/* ---------- studio : des panneaux lumineux, pas d'image d'ambiance à télécharger ---------- */
export function studio(renderer, fond, panneaux) {
  const s = new T.Scene(); s.background = new T.Color(fond);
  for (const [pos, taille, coul, force] of panneaux) {
    const m = new T.Mesh(new T.PlaneGeometry(...taille), new T.MeshBasicMaterial({ color: new T.Color(coul).multiplyScalar(force), side: T.DoubleSide }));
    m.position.set(...pos); m.lookAt(0, 0, 0); s.add(m);
  }
  const p = new T.PMREMGenerator(renderer), t = p.fromScene(s, .02, .1, 100).texture; p.dispose(); return t;
}
export function soleil(coul, force, pos, portee = 110, flou = 5) {
  const l = new T.DirectionalLight(coul, force); l.position.set(...pos); l.castShadow = true;
  l.shadow.mapSize.set(2048, 2048); Object.assign(l.shadow.camera, { left: -portee, right: portee, top: portee, bottom: -portee, near: 10, far: 900 });
  l.shadow.radius = flou; l.shadow.bias = -.0004; l.shadow.normalBias = .12; soleil.lumiere = l; return l;
}

/* ---------- moteur de page ---------- */
export function moteur(canvas, { transparent = true, exposition = 1, S = window.SHW, etroit = null } = {}) {
  const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: transparent, powerPreference: "high-performance", preserveDrawingBuffer: false });
  r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = exposition; r.shadowMap.enabled = true; r.shadowMap.type = T.VSMShadowMap;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, 5, 3000); cam.up.set(0, 0, 1);
  const etat = { r, scene, cam, w: 1, h: 1, portrait: false, dpr: Math.min(devicePixelRatio || 1, innerWidth < 820 ? 1.75 : 2) };
  etat.taille = () => { const b = canvas.parentElement.getBoundingClientRect(); etat.w = b.width; etat.h = b.height; etat.portrait = etroit ? etroit.matches : b.height > b.width; etat.recul = etat.portrait ? 1 : Math.max(1, 1.5 * b.height / b.width);
    r.setPixelRatio(etat.dpr); r.setSize(b.width, b.height, false); cam.aspect = b.width / b.height; cam.updateProjectionMatrix(); };
  /** Décale le sujet dans l'image (fractions de l'écran) pour laisser la place au texte. */
  etat.cadrer = (dx, dy) => cam.setViewOffset(etat.w, etat.h, -dx * etat.w, -dy * etat.h, etat.w, etat.h);
  etat.boucle = (image) => {
    let visible = true, avant = performance.now(), n = 0, cumul = 0, arret = false;
    new IntersectionObserver((e) => { visible = e[e.length - 1].isIntersecting; avant = performance.now(); }).observe(canvas.parentElement);
    addEventListener("resize", () => etat.taille());
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); arret = true; S.abandon("carte graphique interrompue"); });
    const tour = (t) => {
      if (arret) return; requestAnimationFrame(tour);
      const dt = Math.min(.1, (t - avant) / 1000); avant = t;
      if (!visible || document.hidden || S.mode === "2d") return;
      if (image(dt, t / 1000) === false) return; r.render(scene, cam);   // « false » : rien à montrer
      // appareil trop lent : on baisse la finesse, puis on revient à la 2D
      n++; cumul += dt; if (n === 45) { const moy = cumul / n; n = cumul = 0;
        if (moy > .03 && etat.dpr > 1) { etat.dpr = Math.max(1, etat.dpr * .75); etat.taille(); }
        else if (moy > .085 && !window.SHW_POSE) { arret = true; S.abandon("appareil trop lent"); } }
    };
    etat.taille();
    return (async () => { image(0, 0); await r.compileAsync(scene, cam); r.render(scene, cam); requestAnimationFrame(tour); S.pret(); })();
  };
  return etat;
}
export function rectangle(w, h, r) {
  const s = new T.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return s;
}
