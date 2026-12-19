import * as T from "three";
/** Menuisier : la vieille fenêtre qui fuit, la neuve en pièces, le cadre mis de niveau par une cale, le vantail posé sur ses gonds puis fermé. Le rideau dit si l'air passe. */
export const fond = "#34503f";
export default function (o) {
  const { sc, sol, M, bt, cy, c01, et } = o;
  const LB = 2.4, HB = 2.9, YC = .4, BAS = YC - HB / 2;              // baie dans le mur
  const L = 2.31, H = 2.81, ZF = -.25;                              // cadre neuf, 4,5 cm de jeu (échelle : 1 unité = 50 cm)
  // Bois : fil dessiné par calcul, montants filants et traverses entre eux (trait de coupe à |x| = fx). vieux = peinture qui s'écaille
  const bois = (c, fx = 99, vieux = 0, r = .5) => { const m = M(c, r); m.onBeforeCompile = (s) => { s.uniforms.fx = { value: fx }; s.uniforms.vx = { value: vieux };
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvP=position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
varying vec3 vP;uniform float fx,vx;float ha(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float no(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(ha(i),ha(i+vec2(1,0)),f.x),mix(ha(i+vec2(0,1)),ha(i+vec2(1,1)),f.x),f.y);}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
{float v=step(fx,abs(vP.x));vec2 g=mix(vec2(vP.x*1.6,(vP.y+vP.z)*30.),vec2(vP.y*1.6+9.,(vP.x+vP.z)*30.),v);g.y+=no(g*vec2(1.5,.12))*3.;float n=no(g)*.6+no(g*vec2(3.,2.7))*.4;vec3 b=diffuseColor.rgb;
if(vx>.5){vec2 q=mix(vP.xy*vec2(5.,16.),vP.xy*vec2(16.,5.),v);float e=smoothstep(.6,.64,no(q)*.6+no(q*3.1)*.4);b=mix(b*(.93+.07*n),vec3(.2,.13,.08)*(.6+.8*n),e);}else b*=.74+.42*n;
b*=1.-.55*(1.-smoothstep(.002,.006,abs(abs(vP.x)-fx)));diffuseColor.rgb=b;}`); }; m.customProgramCacheKey = () => "bois"; return m; };
  // Cadre : profil [retrait depuis le bord extérieur, z] promené autour d'un rectangle, coins exacts
  const cadre = (prof, w, h, m, g, ombre = true) => { const p = [], C = [[-1, -1], [1, -1], [1, 1], [-1, 1]], P = (k, [u, z]) => [C[k % 4][0] * (w / 2 - u), C[k % 4][1] * (h / 2 - u), z];
    prof.forEach((a, i) => { const b = prof[(i + 1) % prof.length]; for (let k = 0; k < 4; k++) { const A = P(k, a), B = P(k + 1, a), D = P(k + 1, b), E = P(k, b); p.push(...A, ...B, ...D, ...A, ...D, ...E); } });
    const ge = new T.BufferGeometry(); ge.setAttribute("position", new T.Float32BufferAttribute(p, 3)); ge.computeVertexNormals(); const x = new T.Mesh(ge, m); x.castShadow = ombre; x.receiveShadow = true; g.add(x); return x; };
  const rect = (a, b, z0, z1) => [[a, z1], [b, z1], [b, z0], [a, z0]];
  const G = (g = sc) => { const x = new T.Group(); g.add(x); return x; };

  // ---------- Dehors : il y a du vent, du début à la fin
  const dehors = G(); const D = (b) => { b.castShadow = b.receiveShadow = false; dehors.add(b); return b; };
  D(new T.Mesh(new T.PlaneGeometry(40, 24), new T.MeshBasicMaterial({ color: "#a9cfdc" }))).position.set(0, 2, -14);
  const butte = (x, y, z, rx, ry, c) => { const b = D(new T.Mesh(new T.SphereGeometry(1, 40, 20), M(c, 1, 0, { emissive: c, emissiveIntensity: .25 }))); b.position.set(x, y, z); b.scale.set(rx, ry, 1); };
  butte(-4, -3.4, -11, 8, 3.6, "#86a98a"); butte(5, -3.6, -9.5, 8, 3, "#6f9a68"); butte(0, -4, -7.5, 11, 2.6, "#5b8a50");
  for (const [x, y, e] of [[-2.2, 2.7, 1], [2.1, 3.3, .7]]) for (let i = 0; i < 4; i++) { const b = D(new T.Mesh(new T.SphereGeometry(.5, 20, 14), new T.MeshBasicMaterial({ color: "#eef6f6" }))); b.position.set(x + i * .5 * e, y + (i % 2) * .18, -12.5); b.scale.set(e, .55 * e, .3); }
  const arbre = G(dehors), tete = G(arbre); arbre.position.set(.55, -1.75, -5.6); cy(.07, .13, 2, M("#5a4030", .9), 0, 1, 0, arbre, 14); tete.position.y = 1.9;
  const boules = [[0, .55, 0, .72], [-.55, .2, .1, .5], [.55, .25, -.1, .52], [.2, 1.05, 0, .5], [-.3, .9, .15, .46], [.05, .1, .35, .5]].map(([x, y, z, r], i) => { const b = new T.Mesh(new T.IcosahedronGeometry(r, 3), M(i % 2 ? "#4d8a4b" : "#3f7a44", .9, 0, { emissive: "#2c5a30", emissiveIntensity: .35 })); b.position.set(x, y, z); tete.add(b); return b; });
  arbre.traverse((b) => { b.castShadow = b.receiveShadow = false; });

  // ---------- La pièce
  const mur = M("#4c6d58", .92), platre = M("#e6dcc8", .85), clair = M("#e9e0cd", .6);
  const fm = new T.Shape([[-9, -3], [9, -3], [9, 9], [-9, 9]].map(([x, y]) => new T.Vector2(x, y))); fm.holes.push(new T.Path([[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([x, y]) => new T.Vector2(x * LB / 2, YC + y * HB / 2))));
  const pan = new T.Mesh(new T.ExtrudeGeometry(fm, { depth: .6, bevelEnabled: false }), mur); pan.position.z = -.6; pan.castShadow = pan.receiveShadow = true; sc.add(pan);
  const reveal = G(); for (const s of [-1, 1]) bt(.012, HB, .598, platre, s * (LB / 2 - .001), YC, -.3, .002, reveal); bt(LB, .012, .598, platre, 0, YC + HB / 2 - .001, -.3, .002, reveal); bt(LB, .012, .598, platre, 0, BAS + .001, -.3, .002, reveal);
  bt(LB + .3, .07, .12, clair, 0, BAS - .035, .06, .02);                                                                   // nez de tablette
  for (const [x, w] of [[-2.35, 1.9], [0, 2.2], [2.35, 1.9], [-4.5, 1.9], [4.7, 1.9]]) { const g = G(); g.position.set(x, -1.63, 0); const k = cadre([[0, .03], [.05, .03], [.07, 0], [0, 0]], w, .72, M("#57795f", .8), g); k.castShadow = true; }
  bt(16, .2, .05, M("#57795f", .8), 0, -2.2, .025, .01);
  const lat = ["#8a5c3a", "#946541", "#815534"].map((c) => M(c, .6)); for (let i = 0; i < 22; i++) bt(16, .1, .298, lat[(i * 7) % 3], 0, -2.35, .15 + i * .302, .006);

  // Plante
  const pot = G(); pot.position.set(2.15, -2.3, .75); cy(.3, .22, .6, M("#c8734a", .8), 0, .3, 0, pot); cy(.27, .27, .02, M("#3a2a1e", 1), 0, .59, 0, pot);
  for (let i = 0; i < 13; i++) { const a = i * 2.4, f = new T.Mesh(feuille(), M(i % 2 ? "#6fa06a" : "#4f8656", .6, 0, { side: 2 })); f.scale.setScalar(.75 + (i % 4) * .16); f.position.set(Math.cos(a) * .06, .58, Math.sin(a) * .06); f.rotation.set(0, a, 0); f.rotateX(.25 + (i % 5) * .13); f.castShadow = true; pot.add(f); }

  // ---------- Rideau : tissu de longueur fixe, les plis se creusent quand on le pousse
  const laiton = M("#c9a24a", .3, 1); const tringle = cy(.028, .028, 4, laiton, 0, 2.12, .24); tringle.rotation.z = Math.PI / 2; for (const x of [-2, 2]) { const b = new T.Mesh(new T.SphereGeometry(.06, 24, 16), laiton); b.position.set(x, 2.12, .24); b.castShadow = true; sc.add(b); } for (const x of [-1.9, 1.9]) bt(.04, .04, .24, laiton, x, 2.12, .12, .01);
  const PLIS = 9, TISSU = 2.3, NX = 126, NY = 26, rg = new T.PlaneGeometry(1, 1, NX, NY), rideau = new T.Mesh(rg, M("#efe4cf", .95, 0, { side: 2, emissive: "#efe4cf", emissiveIntensity: .07 })); rideau.castShadow = rideau.receiveShadow = true; rideau.frustumCulled = false; sc.add(rideau);
  const anneaux = Array.from({ length: PLIS + 1 }, () => { const a = new T.Mesh(new T.TorusGeometry(.048, .009, 8, 24), laiton); a.rotation.y = Math.PI / 2; a.castShadow = true; sc.add(a); return a; });
  function tendre(g, d, vent, t) { const w = d - g, dl = TISSU / PLIS / 2, a = .5 * Math.sqrt(Math.max(0, dl * dl - (w / PLIS / 2) ** 2)), P = rg.attributes.position;
    for (let j = 0, n = 0; j <= NY; j++) for (let i = 0; i <= NX; i++, n++) { const s = i / NX, v = j / NY, b = vent * Math.pow(v, 1.4) * (.56 + .3 * Math.sin(t * 1.9 - v * 2.2 + s * 2.6) + .16 * Math.sin(t * 3.1 + s * 5 - v * 3)) * (.45 + .55 * s);
      P.setXYZ(n, g + s * w + vent * .2 * v * v * Math.sin(t * 1.5 - v * 1.6 + s * 2), 2.06 - v * 4.2 + b * b * .2, .24 + a * Math.cos(s * PLIS * 2 * Math.PI) + b); }
    P.needsUpdate = true; rg.computeVertexNormals(); anneaux.forEach((k, i) => k.position.set(g + i / PLIS * w, 2.1, .24)); }

  // ---------- L'ancienne fenêtre : deux vantaux fatigués, simple vitrage, jour au milieu
  const vieille = G(), vP = bois("#cfc9ba", 99, 1, .8), verreV = new T.MeshPhysicalMaterial({ color: "#d8e6e2", roughness: .15, transparent: true, opacity: .16, depthWrite: false });
  cadre(rect(0, .12, -.1, .06), L, H, bois("#cfc9ba", L / 2 - .12, 1, .8), vieille);
  const vv = [-1, 1].map((s) => { const g = G(vieille), w = 1.015; g.position.set(s * 1.03, 0, .02); const c = G(g); c.position.x = -s * w / 2; cadre(rect(0, .115, -.05, .05), w, 2.55, bois("#cfc9ba", w / 2 - .115, 1, .8), c); for (const y of [-.42, .42]) bt(w - .22, .05, .06, vP, 0, y, 0, .01, c); const v = bt(w - .2, 2.34, .012, verreV, 0, 0, -.01, .002, c); v.castShadow = false; for (const y of [-.95, .95]) cy(.022, .022, .16, M("#5a5348", .6, .6), s * .5, y, .06, c, 14); return g; });
  vv[0].rotation.y = -.022; vv[1].rotation.y = .05; vv[1].rotation.z = -.006;                                              // bois gauchi : les vantaux ne joignent plus
  const cremone = G(vv[0]); cremone.position.set(.965, 0, .06); bt(.03, 2.3, .02, M("#4d4a44", .6, .7), 0, 0, 0, .008, cremone); bt(.07, .2, .04, M("#4d4a44", .6, .7), 0, -.1, .01, .015, cremone); const bec = cy(.02, .026, .15, M("#4d4a44", .5, .7), -.03, -.1, .1, cremone, 16); bec.rotation.z = 1.35;

  // ---------- La fenêtre neuve. z local : dehors = -, dedans = +
  const chene = "#c98f52", noir = M("#1b1d1c", .7), inox = M("#d5d9da", .3, .9);
  const gC = G(), dormant = G(gC), joint = G(gC);
  cadre([[0, .1], [.075, .1], [.075, -.02], [.15, -.02], [.15, -.1], [0, -.1]], L, H, bois(chene, L / 2 - .15), dormant);
  cadre([[.092, -.006], [.104, .004], [.118, -.006], [.118, -.0195], [.092, -.0195]], L, H, noir, joint);
  // Vantail, origine sur l'axe des gonds (à droite)
  const LV = 2.22, HV = 2.72, PX = LV / 2, PZ = .16, gV = G(), gv = G(gV); gv.position.set(-PX, 0, -PZ); const ouvrant = G(gv), v1 = G(gv), inter = G(gv), v2 = G(gv), parclose = G(gv), poignee = G(gv);
  cadre([[0, .16], [.11, .16], [.11, .03], [.17, .03], [.17, -.005], [.04, -.005], [.04, .105], [0, .105]], LV, HV, bois(chene, LV / 2 - .17), ouvrant);
  const verre = () => new T.MeshPhysicalMaterial({ color: "#cfeee6", roughness: .05, transparent: true, opacity: .17, depthWrite: false }), tranche = M("#5fae9a", .25, 0, { transparent: true, opacity: .75 });
  const gw = LV - .23, gh = HV - .23; for (const [g, z] of [[v1, .0425], [v2, .1075]]) { const p = new T.Mesh(new T.PlaneGeometry(gw, gh), verre()); p.position.z = z; p.material.side = 2; g.add(p); cadre(rect(0, .014, z - .0075, z + .0075), gw, gh, tranche, g, false); }
  cadre(rect(.012, .05, .051, .099), gw, gh, M("#c3c8c9", .35, .9), inter, false); cadre(rect(0, .011, .051, .099), gw, gh, noir, inter, false);
  cadre([[.111, .16], [.14, .16], [.168, .125], [.168, .1165], [.111, .1165]], LV, HV, bois("#d39b5e", LV / 2 - .168), parclose);
  const XP = -LV / 2 + .06; bt(.065, .26, .018, inox, XP, 0, .17, .02, poignee); const levier = G(poignee); levier.position.set(XP, .03, .18); cy(.02, .02, .07, inox, 0, 0, .03, levier, 20).rotation.x = Math.PI / 2; bt(.04, .28, .026, inox, 0, -.12, .07, .012, levier);
  // Gonds : moitié basse et axe sur le cadre, moitié haute sur le vantail
  for (const y of [-1, 1]) { const xw = PX, zw = PZ + .014; cy(.026, .026, .1, inox, xw, y - .052, zw, dormant, 20); cy(.012, .012, .16, inox, xw, y + .02, zw, dormant, 12); bt(.05, .09, .012, inox, xw + .012, y - .052, .106, .004, dormant); bt(.016, .09, .06, inox, xw + .012, y - .052, .135, .004, dormant);
    const b = new T.Mesh(new T.CylinderGeometry(.026, .026, .1, 20, 1, false), inox); b.position.set(xw, y + .052, zw); b.castShadow = true; ouvrant.add(b); bt(.07, .09, .01, inox, xw - .035, y + .052, .163, .003, ouvrant); }
  const baguette = G(gC); cadre([[-.043, .125], [.012, .125], [.022, .101], [-.043, .101]], L, H, bois(chene, L / 2 - .02), baguette);            // couvre-joint

  // Niveau à bulle, posé sur la traverse basse du cadre
  const niv = G(gC), rouge = M("#d8472b", .4); bt(1.1, .19, .06, rouge, 0, .095, 0, .006, niv); for (const s of [-1, 1]) { bt(.03, .19, .072, noir, s * .55, .095, 0, .01, niv); bt(.26, .07, .064, M("#a83420", .5), s * .36, .095, 0, .02, niv); }
  bt(.32, .125, .07, noir, 0, .105, 0, .012, niv); const fiole = cy(.044, .044, .27, new T.MeshStandardMaterial({ color: "#7fc400", emissive: "#6fb000", emissiveIntensity: .7, roughness: .2 }), 0, .105, .03, niv, 28); fiole.rotation.z = Math.PI / 2;
  const bulle = new T.Mesh(new T.SphereGeometry(.026, 24, 16), new T.MeshBasicMaterial({ color: "#ffffff" })); bulle.scale.set(1.5, .85, .6); niv.add(bulle); for (const x of [-.046, .046]) bt(.006, .092, .006, noir, x, .105, .074, .001, niv);
  // Cales : à gauche fixe, à droite un coin qu'on enfonce. Hauteur sous le cadre = pente x enfoncement
  const JEU = .045, PENTE = .1; const caleG = bt(.16, JEU - .006, .18, M("#e0b23c", .7), -L / 2 + .14, BAS + JEU / 2 + .003, ZF, .003);
  const fc = new T.Shape(); fc.moveTo(0, 0); fc.lineTo(.47, 0); fc.lineTo(.47, .047); fc.closePath(); const coin = new T.Mesh(new T.ExtrudeGeometry(fc, { depth: .16, bevelEnabled: false }), M("#e0b23c", .7)); coin.rotation.y = -Math.PI / 2; coin.castShadow = true; sc.add(coin);

  // Fondu sous le texte pendant le gros plan sur le niveau
  const fonduM = new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { c: { value: new T.Color(fond) }, a: { value: 0 }, v: { value: 0 } }, vertexShader: "varying vec2 p;void main(){p=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: "uniform vec3 c;uniform float a,v;varying vec2 p;void main(){float k=mix(1.-smoothstep(.33,.5,p.x),smoothstep(.56,.68,p.y),v);gl_FragColor=vec4(c,k*a);\n#include <colorspace_fragment>\n}" }), fondu = new T.Mesh(new T.PlaneGeometry(2, 2), fonduM); fondu.frustumCulled = false; fondu.renderOrder = 999; sc.add(fondu);
  const A = new T.Vector3(), B = new T.Vector3(), pos = new T.Vector3(), vise = new T.Vector3(), R = new T.Vector3(), Y = new T.Vector3(0, 1, 0);
  // offsets en éclaté, dans l'ordre réel des couches, du dehors vers le dedans
  const ECL = [[dormant, -1.75], [joint, -1.3], [ouvrant, -.7], [v1, -.15], [inter, .12], [v2, .39], [parclose, .85], [poignee, 1.25]];
  return function poser(q) {
    const tact = o.tact(), loin = tact ? 1.4 : 1, t = o.temps(), m = T.MathUtils.lerp;
    // vent dehors
    arbre.position.y = tact ? -2.7 : -1.75;
    tete.rotation.z = -.05 + .07 * Math.sin(t * 1.4) + .025 * Math.sin(t * 3.3); tete.rotation.x = .03 * Math.sin(t * 1.1); boules.forEach((b, i) => { b.position.x += (([0, -.55, .55, .2, -.3, .05][i] + .03 * Math.sin(t * 2.6 + i)) - b.position.x); });
    // ancienne fenêtre : on la tire dans la pièce, puis elle part à droite
    const av = et(q, .225, .275), dr = et(q, .265, .325); vieille.position.set(dr * 7, YC + av * .06, ZF + av * 2.45); vieille.rotation.y = -dr * .35; vieille.visible = q < .33;
    // neuve : arrivée, éclaté, remontage
    const arr = et(q, .29, .36), ecl = et(q, .36, .44) * (1 - et(q, .51, .58)), neuf = q > .285; o.assombrir(et(q, .32, .37) * (1 - et(q, .58, .63)));
    for (const [g, z] of ECL) g.position.z = z * ecl;
    const s = tact ? .56 : .66, ry = -.78 + o.tour() + o.souris.x * .25; R.set(tact ? .02 : .12, tact ? -.1 : .1, 3.1); R.x += (1 - arr) * 7;
    // cadre : de l'éclaté à la baie. Le coin enfoncé relève la droite, l'angle et la bulle en découlent
    const pose = et(q, .595, .664), face = c01(pose / .6), droit = c01((pose - .6) / .4), enf = m(.12, JEU / PENTE, et(q, .705, .76)), dH = JEU - enf * PENTE, ang = -Math.asin(dH / (L - .28)) * et(q, .655, .668);
    gC.visible = neuf; gC.scale.setScalar(m(s, 1, face)); gC.rotation.set(0, m(ry, 0, face), pose >= 1 ? ang : 0);          // d'abord bien en face, ensuite tout droit dans la baie
    const ox = -(L / 2 - .14), oy = -H / 2; A.set(0, YC, ZF); if (pose >= 1) { A.x = ox - (ox * Math.cos(ang) - oy * Math.sin(ang)); A.y = BAS + JEU - (ox * Math.sin(ang) + oy * Math.cos(ang)); } gC.position.lerpVectors(R, A, face); gC.position.z = pose < 1 ? m(m(R.z, .75, face), A.z, droit) : A.z;
    const cales = q > .64; caleG.visible = cales; coin.visible = cales; coin.position.set(L / 2 - .06, BAS + .006, ZF + .1 - enf + (1 - et(q, .645, .67)) * 1.2);
    // niveau
    const ni = et(q, .67, .695), no = et(q, .768, .79); niv.visible = ni > 0 && no < 1; niv.position.set(no * 5, -H / 2 + .15 + (1 - ni) * .5, -.058 + (1 - ni) * 1.6 + Math.min(1, no * 6) * .9); bulle.position.set(T.MathUtils.clamp(-ang * 6, -.09, .09), .116, .066);
    // couvre-joint, une fois le cadre calé
    const cj = et(q, .775, .805); baguette.visible = cj > 0; baguette.position.z = (1 - cj) * 1.7;
    // vantail : attend dehors du champ, revient ouvert, descend sur ses gonds, se ferme
    const part = et(q, .58, .635), rx = et(q, .79, .835), rz = et(q, .83, .858), desc = et(q, .858, .874), ferme = et(q, .882, .922), tourne = et(q, .922, .936);
    gV.visible = neuf && (part < 1 || rx > 0);
    if (part < 1) { gV.scale.setScalar(s); gV.rotation.set(0, ry, 0); B.set(PX * s, 0, PZ * s).applyAxisAngle(Y, ry); gV.position.copy(R).add(B); gV.position.x += part * 6; }
    else { gV.scale.setScalar(1); gV.rotation.set(0, Math.PI / 2 * (1 - ferme), 0); gV.position.set(PX + (1 - rx) * 6, YC + .13 * (1 - desc), ZF + PZ + (1 - rz) * 1.5); }
    levier.rotation.z = -Math.PI / 2 * (part < 1 ? 0 : 1 - tourne);
    // rideau : ouvert pour travailler, il ne se calme que fenêtre fermée
    const pousse = et(q, .175, .222) * (1 - et(q, .945, .988)), vent = m(m(1.25, .55, pousse), 0, et(q, .905, .938)); tendre(-1.62, m(-.28, -1.27, pousse), vent, t);
    // caméra
    pos.set(tact ? 1.6 : 2.9, .3, 9.4 * loin); vise.set(0, .02, 0); pos.lerp(A.set(.55, .2, 9.7 * loin), et(q, .16, .24));
    const z1 = et(q, .07, .16) * (1 - et(q, .18, .23)); pos.lerp(A.set(tact ? 1.5 : 2.6, .35, (tact ? 8.6 : 6.2)), z1); vise.lerp(B.set(tact ? -.1 : .15, .35, 0), z1);
    const z2 = et(q, .33, .4) * (1 - et(q, .58, .66)); pos.lerp(A.set(.1, .75, 8.6 * loin), z2); vise.lerp(B.set(.05, .1, 2.4), z2);
    const z3 = et(q, .66, .7) * (1 - et(q, .765, .8)); pos.lerp(A.set(tact ? .5 : .45, -.35, tact ? 4.9 : 3.5), z3); vise.lerp(B.set(tact ? .5 : .33, -.78, -.2), z3);
    const z4 = et(q, .8, .86); pos.lerp(A.set(-.5, .35, 9.2 * loin), z4 * (1 - et(q, .93, 1))); pos.lerp(A.set(.35, .2, 9.1 * loin), et(q, .93, 1));
    fonduM.uniforms.v.value = tact ? 1 : 0; fonduM.uniforms.a.value = .95 * z3;
    o.regarder(pos, vise);
  };
  function feuille() { const s = new T.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(.13, .5, 0, 1.15); s.quadraticCurveTo(-.13, .5, 0, 0); const g = new T.ShapeGeometry(s, 10), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i); P.setZ(i, y * y * .38 - Math.abs(P.getX(i)) * .4); } g.computeVertexNormals(); return g; }
}
