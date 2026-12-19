import * as T from "three";
/** Peintre : un mur fissuré. On ouvre, on enduit, on ponce, on peint pour de vrai (la surface peinte suit les outils), on remeuble. */
export const fond = "#2e2439";
export default function (o) {
  const { sc, sol, M, bt, cy, c01, et } = o, PI = Math.PI, V = (x, y, z = 0) => new T.Vector3(x, y, z), lin = (q, a, b) => c01((q - a) / (b - a));
  const extr = (s, d, m, g, b = 0) => { const e = new T.Mesh(new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelSegments: 2, curveSegments: 28 }), m); e.castShadow = e.receiveShadow = true; g.add(e); return e; };
  const COUL = "#c25539", GX = -2.3, DX = 5.2, BAS = -2.05, HAUT = 2.85, CX = .2, YH = 1.32, YB = -1.12;

  // --- Pièce ---------------------------------------------------------------------------------------------
  const ombre = M("#4b3a5e", .95), blanc = M("#efe9dd", .6), bois = M("#8a5f3d", .6), metal = M("#cfd5da", .3, .9), noir = M("#1d1b20", .5);
  bt(.2, 9, 10, ombre, GX - .1, 1.5, 4.9, .004).castShadow = false; bt(12, .2, 10, ombre, 1, HAUT + .1, 4.9, .004).castShadow = false;
  bt(DX - GX + .4, .24, .05, blanc, (GX + DX) / 2, BAS - .0 - .03, .025, .012); bt(.05, .24, 9, blanc, GX + .025, BAS - .03, 4.5, .012);
  for (let i = 0; i < 18; i++) bt(.585, .1, 10, M(["#b07f52", "#a8764a", "#b98a5c"][i % 3], .55), GX + .3 + i * .59, -2.25, 4.9, .008);

  // --- La fissure : une seule ligne, suivie exactement par l'outil ------------------------------------------
  const pts = []; for (let i = 0; i <= 22; i++) { const t = i / 22; pts.push([CX + .11 * Math.sin(t * 5.2 + .4) + ((i * 7919) % 13 / 13 - .5) * .1, YH + (YB - YH) * t]); }
  const xS = (y) => CX + .11 * Math.sin(c01((YH - y) / (YH - YB)) * 5.2 + .4);                    // ligne moyenne : le couteau et la cale la suivent
  const xF = (y) => { const u = c01((YH - y) / (YH - YB)) * 22, i = Math.min(21, Math.floor(u)); return pts[i][0] + (pts[i + 1][0] - pts[i][0]) * (u - i); };
  const LW = 192, LH = 768, FX0 = CX - .48, FY0 = YB - .2, FW = .96, FH = YH - YB + .4, DM = .3, data = new Uint8Array(LW * LH * 4);
  for (let j = 0; j < LH; j++) for (let i = 0; i < LW; i++) { const x = FX0 + (i + .5) / LW * FW, y = FY0 + (j + .5) / LH * FH; let d = 9; const c = Math.floor((YH - y) / (YH - YB) * 22); for (let k = Math.max(0, Math.min(18, c - 3)); k < Math.min(22, Math.max(3, c + 4)); k++) { const [a, b] = pts[k], [e, f] = pts[k + 1], ux = e - a, uy = f - b, t = c01(((x - a) * ux + (y - b) * uy) / (ux * ux + uy * uy)); d = Math.min(d, Math.hypot(x - a - t * ux, y - b - t * uy)); } data[(j * LW + i) * 4] = Math.round(255 * Math.min(1, d / DM)); data[(j * LW + i) * 4 + 3] = 255; }
  const carte = new T.DataTexture(data, LW, LH); carte.minFilter = carte.magFilter = T.LinearFilter; carte.needsUpdate = true;

  // --- Le mur : sa matière est calculée à partir de la position des outils -----------------------------------
  const LB = .75, NB = 8, RR = .115, YR0 = BAS + .24, YR1 = HAUT - .15;             // largeur du rouleau, bandes, rayon, course
  const u = { fis: { value: carte }, ouv: { value: 9 }, end: { value: 9 }, sec: { value: 0 }, pon: { value: 9 }, pri: { value: -9 }, pin: { value: 0 }, rou: { value: 0 }, coul: { value: new T.Color(COUL) } };
  const PX = 3.6, PL1 = PX - GX, PL2 = PL1 + HAUT - BAS, PL3 = PL2 + PX - GX;        // trajet du pinceau : haut, angle, bas
  const murM = new T.MeshStandardMaterial({ color: "#fff", roughness: .92 });
  murM.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vM;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvM=(modelMatrix*vec4(position,1.)).xy;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
varying vec2 vM; uniform sampler2D fis; uniform float ouv,end,sec,pon,pri,pin,rou; uniform vec3 coul;
float ha(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float no(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(ha(i),ha(i+vec2(1,0)),f.x),mix(ha(i+vec2(0,1)),ha(i+vec2(1,1)),f.x),f.y);}
float di(vec2 p){vec2 a=(p-vec2(${FX0.toFixed(4)},${FY0.toFixed(4)}))/vec2(${FW.toFixed(4)},${FH.toFixed(4)});if(a.x<0.||a.y<0.||a.x>1.||a.y>1.)return ${DM};return texture2D(fis,a).r*${DM};}
float lg(vec2 p){float t=smoothstep(${YB.toFixed(3)},${(YB + .35).toFixed(3)},p.y)*(1.-smoothstep(${(YH - .3).toFixed(3)},${YH.toFixed(3)},p.y));return mix(.0045+.011*t*(.6+.8*no(p*9.)),.034+.010*t,step(ouv,p.y));}
float bande(vec2 p){return 1.-smoothstep(.185,.215,di(p)+(no(vec2(p.x*3.,p.y*7.))-.5)*.05);}
float pose(vec2 p){return smoothstep(end-.004,end+.004,p.y);}
float lisse(vec2 p){return smoothstep(pon-.03,pon+.03,p.y+(no(p*14.)-.5)*.05);}
float blc(vec2 p){float e=.365+(no(vec2(p.y*16.,3.))-.5)*.016;return step(abs(p.x-${CX}),e)*smoothstep(pri+.01,pri-.01,p.y+(no(p*30.)-.5)*.03)*step(${(YB - .22).toFixed(3)},p.y);}
vec2 peint(vec2 p){float c=0.,age=99.;float b=.17+(no(p*11.)-.5)*.035;
 float t=${PL1.toFixed(3)}-(p.x-(${GX.toFixed(3)}));if(p.y>${HAUT.toFixed(3)}-b&&pin>t){c=1.;age=(pin-t)*.4;}
 t=${PL1.toFixed(3)}+(${HAUT.toFixed(3)}-p.y);if(p.x<${GX.toFixed(3)}+b&&pin>t){c=1.;age=min(age,(pin-t)*.4);}
 t=${PL2.toFixed(3)}+(p.x-(${GX.toFixed(3)}));if(p.y<${(BAS + .09).toFixed(3)}+b&&pin>t){c=1.;age=min(age,(pin-t)*.4);}
 float x=(p.x-(${GX.toFixed(3)})+(no(vec2(p.y*24.,1.))-.5)*.02)/${LB},i=floor(x);if(i<${NB}.){float y=(p.y-(${YR0.toFixed(3)}))/${(YR1 - YR0).toFixed(3)};if(y>-.035&&y<1.035){y=clamp(y,0.,1.);if(mod(i,2.)>.5)y=1.-y;float g=rou-i-y-(no(p*26.)-.5)*.004;if(g>0.&&rou>0.){c=1.;age=min(age,g*4.);}}}
 return vec2(c,age);}
float hau(vec2 p,float c){float r;if(c>.5)r=no(p*62.)*.0016+no(p*130.)*.0008;else{float d=di(p),w=lg(p),f=pose(p),l=lisse(p)*f;float h=no(p*34.)*.0016;h-=.05*max(0.,1.-d/w)*(1.-f);
 h+=f*(1.-l)*bande(p)*(.02+.006*no(vec2(p.x*46.,p.y*1.6)));r=h;}return r;}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
vec2 pt=peint(vM);float pf=0.,pl=0.;vec3 k=coul*(.97+.06*no(vM*3.));if(pt.x<.5){float pd=di(vM),pw=lg(vM);pf=pose(vM);pl=lisse(vM)*pf;
float ta=no(vM*.9+3.)*.6+no(vM*2.3)*.3+no(vM*7.)*.1;k=.74*mix(vec3(.23,.20,.145),vec3(.37,.335,.255),ta);
vec2 ca=abs(vM-vec2(-1.22,1.2));float fa=(1.-smoothstep(.0,.02,ca.x-.42))*(1.-smoothstep(.0,.02,ca.y-.32));k=mix(k,vec3(.32,.292,.228),fa*.75);k*=1.-.32*(1.-smoothstep(0.,.05,abs(max(ca.x-.42,ca.y-.32)-.015)))*step(0.,max(ca.x-.42,ca.y-.32));
k*=1.-.28*smoothstep(-1.3,-2.05,vM.y)*no(vM*vec2(5.,2.));
float op=step(ouv,vM.y);vec3 gr=mix(vec3(.02,.016,.012),mix(vec3(.02,.016,.012),vec3(.62,.56,.46),smoothstep(.004,.016,pd)),op);k=mix(k,gr,(1.-smoothstep(pw*.8,pw,pd))*(1.-pf));
k=mix(k,mix(mix(vec3(.50,.46,.39),vec3(.74,.71,.64),sec),vec3(.80,.78,.72),pl),pf*bande(vM)*mix(1.,.93,pl));
k=mix(k,vec3(.84,.83,.79),blc(vM)*.95);}
float mou=pt.x*exp(-pt.y*1.5);k*=1.-.16*mou;diffuseColor.rgb=k;`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.34,mou);if(pt.x<.5)roughnessFactor=mix(roughnessFactor,.5,pf*(1.-pl)*(1.-sec)*bande(vM));")
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n{float e=.004,h0=hau(vM,pt.x);vec3 nm=normalize(vec3(h0-hau(vM+vec2(e,0.),pt.x),h0-hau(vM+vec2(0.,e),pt.x),e));normal=normalize((viewMatrix*vec4(nm,0.)).xyz);}");
  };
  const mur = new T.Mesh(new T.PlaneGeometry(DX - GX, HAUT - BAS + .2), murM); mur.position.set((GX + DX) / 2, (HAUT + BAS) / 2 - .1 + .0, 0); mur.receiveShadow = true; sc.add(mur);

  // --- Protections : bâche et ruban ------------------------------------------------------------------------
  const bache = new T.Group(); sc.add(bache); { const g = new T.PlaneGeometry(6.4, 2.7, 80, 34); g.rotateX(-PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, .032 + .016 * Math.sin(x * 3.1 + z * 2.2) * Math.sin(z * 4.3 - x * 1.7) + .008 * Math.sin(x * 11 + z * 5)); } g.computeVertexNormals(); const m = new T.Mesh(g, M("#d9dde0", .75, 0, { side: 2 })); m.position.set(.95, -2.2, 1.48); m.receiveShadow = true; bache.add(m); }
  const bleu = M("#3f8fd6", .6), ruban = bt(1, .07, .062, bleu, 0, BAS + .065, .028, .004), rubL = DX - GX, pelure = new T.Group(); sc.add(pelure); { const c = new T.CatmullRomCurve3([V(0, 0, 0), V(-.02, .04, .18), V(.1, .2, .42), V(.34, .42, .6)]); const g = new T.BufferGeometry(), v = [], id = []; for (let i = 0; i <= 24; i++) { const p = c.getPoint(i / 24); v.push(p.x, p.y - .035, p.z, p.x, p.y + .035, p.z); if (i) { const a = i * 2; id.push(a - 2, a - 1, a, a - 1, a + 1, a); } } g.setAttribute("position", new T.Float32BufferAttribute(v, 3)); g.setIndex(id); g.computeVertexNormals(); pelure.add(new T.Mesh(g, M("#3f8fd6", .6, 0, { side: 2 }))); }
  // Pot et bac, posés sur la bâche
  const coulM = M(COUL, .35), pot = new T.Group(); pot.position.set(1.75, -2.17, 1.05); sc.add(pot); cy(.25, .23, .44, metal, 0, .22, 0, pot); cy(.262, .262, .03, metal, 0, .44, 0, pot); cy(.235, .235, .012, coulM, 0, .452, 0, pot); const anse = new T.Mesh(new T.TorusGeometry(.26, .01, 8, 40, PI), metal); anse.position.y = .4; anse.rotation.x = 1.25; pot.add(anse); bt(.36, .22, .012, blanc, 0, .22, .247, .004, pot).visible = false; const etiq = new T.Mesh(new T.CylinderGeometry(.247, .24, .24, 40, 1, true, -1, 2), M("#f4efe4", .7, 0, { side: 2 })); etiq.position.y = .22; pot.add(etiq);

  // --- Outils (contact avec le mur à l'origine de chaque groupe) ----------------------------------------------
  const outil = () => { const g = new T.Group(); sc.add(g); return g; }, manche = M("#e0492b", .45);
  // Grattoir triangulaire : la pointe suit la fissure
  const grat = outil(), gi = new T.Group(); grat.add(gi); gi.rotation.set(-.95, 0, -.38); { const s = new T.Shape(); s.moveTo(0, 0); s.lineTo(.13, -.2); s.lineTo(-.13, -.2); s.closePath(); extr(s, .02, metal, gi, .003).position.z = -.01; cy(.022, .022, .34, metal, 0, -.34, 0, gi, 20); cy(.05, .065, .62, manche, 0, -.8, 0, gi, 28); cy(.052, .052, .05, noir, 0, -.5, 0, gi, 28); }
  // Couteau à enduire : le fil de la lame en haut, l'enduit poussé devant
  const cout = outil(), ci = new T.Group(); cout.add(ci); ci.rotation.x = -.62; { const s = new T.Shape(); s.moveTo(-.29, 0); s.lineTo(.29, 0); s.lineTo(.2, -.36); s.lineTo(-.2, -.36); s.closePath(); extr(s, .012, metal, ci, .002).position.z = .002; bt(.42, .07, .05, noir, 0, -.38, .008, .015, ci); cy(.05, .06, .6, manche, 0, -.7, .008, ci, 28); }
  const ps = new T.Shape(); ps.moveTo(0, 0); ps.lineTo(0, -1); ps.quadraticCurveTo(.35, -1.22, .69, -.98); ps.closePath(); const pate = new T.Group(); sc.add(pate); extr(ps, 1, M("#cfc6b5", .55), pate).position.z = -.5;      // coin d'enduit entre le mur et la lame
  // Cale à poncer
  const cale = outil(); bt(.5, .24, .035, M("#b5622d", 1), 0, 0, .0185, .006, cale); bt(.5, .25, .09, M("#2f3a46", .6), 0, 0, .08, .02, cale); const arc = new T.Mesh(new T.TorusGeometry(.13, .035, 14, 30, PI), manche); arc.position.set(0, 0, .115); arc.rotation.x = PI / 2; arc.castShadow = true; cale.add(arc);
  // Pinceau à réchampir
  const pinc = outil(), pi2 = new T.Group(); pinc.add(pi2); const soieM = M(COUL, .6); bt(.16, .2, .05, soieM, 0, -.1, 0, .02, pi2); bt(.18, .12, .07, metal, 0, -.25, 0, .012, pi2); { const l = new T.Mesh(new T.LatheGeometry([[.0, -.95], [.035, -.93], [.028, -.7], [.05, -.45], [.035, -.3]].map(([a, b]) => new T.Vector2(a, b)), 24), bois); l.castShadow = true; pi2.add(l); } pi2.rotation.x = -.95;
  // Rouleau : le manchon roule sans glisser, la perche va jusqu'à la main
  const rouleau = outil(), monture = new T.Group(), manchM = M(COUL, .8), mancho = new T.Group(); rouleau.add(monture, mancho);
  { const g = new T.CylinderGeometry(RR, RR, LB - .03, 60, 40); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z); if (r > .05) { const a = Math.round(Math.atan2(z, x) / (2 * PI) * 60 + 60) % 60, k = 1 - .085 * (((a * 37 + Math.round(y * 60) * 91) * 7919 >>> 0) % 97) / 97; p.setX(i, x * k); p.setZ(i, z * k); } } g.computeVertexNormals(); g.rotateZ(PI / 2); const m = new T.Mesh(g, manchM); m.castShadow = true; mancho.add(m); }
  { const t = new T.CatmullRomCurve3([V(0, 0), V(LB / 2 + .03, 0), V(LB / 2 + .05, -.03), V(LB / 2 + .05, -.22), V(LB / 2 + .0, -.27), V(.05, -.3), V(0, -.34), V(0, -.5)], false, "catmullrom", .12); const m = new T.Mesh(new T.TubeGeometry(t, 90, .016, 10), metal); m.castShadow = true; monture.add(m); cy(.042, .05, .36, manche, 0, -.64, 0, monture, 24); cy(.028, .028, 1.7, M("#d9c08c", .6), 0, -1.6, 0, monture, 18); }
  // Éclats de plâtre et poussière : chute libre, dépôt sur la bâche
  const NE = 90, ecl = new T.InstancedMesh(new T.TetrahedronGeometry(.02), M("#c9bda4", .95), NE); ecl.castShadow = true; ecl.frustumCulled = false; sc.add(ecl); const NP = 260, pou = new T.InstancedMesh(new T.SphereGeometry(.0065, 6, 5), M("#f2ede2", 1), NP); pou.frustumCulled = false; sc.add(pou);
  const al = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); }, m4 = new T.Matrix4(), q4 = new T.Quaternion(), eu = new T.Euler(), v1 = V(0, 0), v2 = V(0, 0);

  // --- Mobilier ------------------------------------------------------------------------------------------
  const sofa = new T.Group(); sc.add(sofa); { const t = M("#e9dfcc", .95), t2 = M("#f3ebdb", .95); bt(2.4, .34, .95, t, 0, -1.72, .72, .07, sofa); bt(2.4, .8, .26, t, 0, -1.3, .32, .1, sofa); for (const s of [-1, 1]) { bt(.24, .62, .98, t, s * 1.25, -1.58, .72, .1, sofa); bt(1.09, .2, .78, t2, s * .555, -1.48, .8, .08, sofa); for (const z of [.35, 1.1]) cy(.035, .025, .24, bois, s * 1.2, -2.06, z, sofa); } const a = bt(.52, .44, .16, M("#2f6f73", .9), -.8, -1.19, .64, .08, sofa); a.rotation.set(-.25, 0, .1); const b = bt(.46, .4, .15, M("#f0b34a", .9), -.42, -1.2, .7, .08, sofa); b.rotation.set(-.3, 0, -.12); }
  const plante = new T.Group(); sc.add(plante); cy(.24, .18, .5, M("#f0e6d2", .8), 0, -1.94, 0, plante); cy(.21, .21, .02, M("#3b2a20", 1), 0, -1.69, 0, plante); { const g = new T.SphereGeometry(1, 18, 12); for (let i = 0; i < 17; i++) { const f = new T.Mesh(g, M(i % 2 ? "#3f8a5e" : "#2d6b4c", .6)), a = i * 2.4; f.scale.set(.075, .46 + (i % 4) * .09, .02); f.position.set(Math.cos(a) * .17, -1.12 + (i % 5) * .11, Math.sin(a) * .15); f.rotation.set(Math.sin(a) * .5, a, -Math.cos(a) * .5); f.castShadow = true; plante.add(f); } }
  const cadre = new T.Group(); sc.add(cadre); bt(1.0, .8, .05, M("#f6f0e4", .6), 0, 0, 0, .012, cadre); bt(.88, .68, .02, M("#24505a", .9), 0, 0, .022, .004, cadre); { const c = cy(.15, .15, .012, M("#f0b34a", .8), .14, .1, .036, cadre); c.rotation.x = PI / 2; const s = new T.Shape(); s.moveTo(-.42, -.32); s.lineTo(.42, -.32); s.lineTo(.42, -.1); s.quadraticCurveTo(.1, .12, -.1, -.06); s.quadraticCurveTo(-.25, -.17, -.42, -.04); extr(s, .01, M("#e9dfcc", .9), cadre).position.z = .032; }
  const tapisM = M("#f0e4cd", 1), TL = 3.6, TX = -.9, tapis = bt(1, .03, 1.7, tapisM, 0, -2.185, 1.75, .01), tapis2 = bt(1, .032, 1.36, M("#e2c9a0", 1), 0, -2.184, 1.75, .01), roul = cy(1, 1, 1.7, tapisM, 0, 0, 1.75); roul.rotation.x = PI / 2;

  const A = V(0, 0), B = V(0, 0), pos = V(0, 0), vise = V(0, 0), cBlanc = new T.Color("#f4f2ec"), cCoul = new T.Color(COUL);
  // Arrivée et départ d'un outil : depuis la droite, vers l'observateur
  const place = (g, q, a, b, c, d, x, y, z = 0) => { const e = 1 - et(q, a, b) * (1 - et(q, c, d)); g.visible = e < .999; const s = o.tact() ? 1.5 : 2.6; g.position.set(x + e * s, y - e * .5, z + Math.min(1, e * 4) * .25 + e * 1.1); return e; };
  function poser(q) {
    const tact = o.tact(), loin = tact ? 1.42 : 1;
    const zoom = et(q, .05, .13) * (1 - et(q, .475, .555));
    sol.position.set(5, 4.6, 6.2); sol.intensity = 2.15; sc.environmentIntensity = .34;
    // 1. ouvrir
    const yo = YH + .02 + (YB - YH - .04) * lin(q, .1, .19); place(grat, q, .075, .1, .192, .212, xF(yo), yo); u.ouv.value = q < .1 ? 9 : yo;
    // 2. enduire
    const YE0 = YH + .2, YE1 = YB - .2, ye = YE0 + (YE1 - YE0) * lin(q, .228, .315); const ec = place(cout, q, .203, .228, .317, .337, xS(ye), ye, .004); u.end.value = q < .228 ? 9 : ye; u.sec.value = et(q, .315, .35); pate.visible = ec < .999 && q < .32; const rp = .24 - .17 * lin(q, .228, .315); pate.rotation.y = -PI / 2; pate.scale.set(rp, rp, .5 - .12 * lin(q, .228, .315)); pate.position.copy(cout.position);
    // 3. poncer : le front descend, la cale va et vient au-dessus
    const tp = lin(q, .352, .425), yp = YE0 + .02 + (YE1 - YE0 - .06) * tp; place(cale, q, .335, .352, .427, .445, xS(yp) + .035 * Math.sin(tp * 40), yp + .16 + .13 * Math.cos(tp * 2 * PI * 9) * Math.min(1, tp * 12), .002); u.pon.value = q < .352 ? 9 : yp + .0;
    // 4. sous-couche au rouleau blanc, puis rouleau de couleur
    const yb0 = YB - .3, yb1 = YH + .35, ypr = yb0 + (yb1 - yb0) * lin(q, .458, .497); u.pri.value = q < .458 ? -9 : ypr; const couleur = q > .56; manchM.color.copy(couleur ? cCoul : cBlanc);
    const s = NB * lin(q, .612, .862); u.rou.value = s; const i = Math.min(NB - 1, Math.floor(s)), f = Math.min(1, s - i), yr = YR0 + (YR1 - YR0) * (i % 2 ? 1 - f : f), xr = GX + LB * (i + .5);
    if (couleur) { place(rouleau, q, .592, .612, .863, .88, xr, yr, RR); } else place(rouleau, q, .436, .458, .499, .52, CX, ypr, RR);
    const yy = rouleau.position.y, L = 2.45, hy = (couleur ? .3 * yr : .3 * ypr) - .55, dy = T.MathUtils.clamp((hy - yy) / L, -.93, .93); monture.rotation.x = Math.atan2(-Math.sqrt(1 - dy * dy), -dy); mancho.rotation.x = -(couleur ? yr : ypr) / RR;
    // bords au pinceau : haut, angle, bas, d'un seul trait
    const dp = PL3 * lin(q, .532, .605); u.pin.value = dp; let bx, by, rz = 0; if (dp < PL1) { bx = PX - dp; by = HAUT - .02; rz = 0; } else if (dp < PL2) { bx = GX + .09; by = HAUT - (dp - PL1) - .02; } else { bx = GX + dp - PL2; by = BAS + .28; } by = Math.max(by, BAS + .28); place(pinc, q, .515, .532, .605, .618, bx, by, .03); pinc.rotation.z = .35 + .2 * et(dp, PL1 - .5, PL1) * (1 - et(dp, PL2, PL2 + .5));
    // ruban : décollé de la droite vers la gauche
    const tr = et(q, .862, .886), Lr = rubL * (1 - tr); ruban.visible = Lr > .02; ruban.scale.x = Math.max(.001, Lr); ruban.position.x = GX + Lr / 2; pelure.visible = tr > .001 && tr < .999; pelure.position.set(GX + Lr, BAS + .065, .06);
    // bâche retirée vers l'avant avec les éclats, pot emporté
    const tb = et(q, .884, .91); bache.position.z = tb * 9; bache.visible = tb < .999; const tpot = et(q, .868, .892); pot.position.x = 1.75 + tpot * 5; pot.visible = tpot < 1;
    for (let k = 0; k < NE; k++) { const t0 = k / NE, qn = .1 + .09 * t0, t = Math.max(0, (q - qn) * 90), y0 = YH + (YB - YH) * t0, zs = .03 + t * (.12 + al(k, 1) * .25), yl = -2.165 + al(k, 2) * .015, y = y0 - 1.6 * t * t, tf = Math.sqrt((y0 - yl) / 1.6), tt = Math.min(t, tf); v1.set(xF(y0) + (al(k, 3) - .5) * .5 * tt, Math.max(yl, y), .03 + tt * (.12 + al(k, 1) * .3) + tb * 9); q4.setFromEuler(eu.set(tt * 6 * al(k, 4), tt * 7, tt * 3)); const g = q < qn || tb > .99 ? 0 : .5 + al(k, 5) * .9; m4.compose(v1, q4, v2.setScalar(g)); ecl.setMatrixAt(k, m4); } ecl.instanceMatrix.needsUpdate = true;
    for (let k = 0; k < NP; k++) { const t0 = al(k, 1), qn = .355 + .07 * t0, t = Math.max(0, (q - qn) * 60), y0 = YE0 + (YE1 - YE0) * t0, yl = -2.168, vit = .75 + al(k, 2) * .5, y = y0 - vit * t * Math.min(1, t * 1.5), pose = y < yl; v1.set(CX + (al(k, 3) - .5) * .46 + Math.sin(t * 2 + k) * .03, Math.max(yl, y), .04 + Math.min(t, 3) * .07 * (1 + al(k, 4)) + tb * 9); m4.compose(v1, q4.identity(), v2.setScalar(q < qn || tb > .99 ? 0 : pose ? .9 : 1)); pou.setMatrixAt(k, m4); } pou.instanceMatrix.needsUpdate = true;
    // mobilier : le tapis se déroule (le rouleau maigrit vraiment), puis le reste suit
    const tt = et(q, .905, .94), lo = TL * tt, r = Math.sqrt(.03 * (TL - lo) / PI * 1.05 + .0004), vt = q > .9; tapis.visible = tapis2.visible = vt && lo > .03; tapis.scale.x = Math.max(.01, lo); tapis.position.x = TX + lo / 2; tapis2.scale.x = Math.max(.01, lo - .34); tapis2.position.x = TX + .17 + Math.max(.01, lo - .34) / 2; tapis2.visible = vt && lo > .4; roul.visible = vt && tt < .995; const arr = 1 - et(q, .9, .907); roul.scale.set(r, 1, r); roul.position.set(TX + lo, -2.2 + r + .0, 1.75 + arr * 6);
    const ts = 1 - et(q, .945, .978); sofa.position.set(.95 + ts * 6, .022 * (1 - ts), 0); const tl = 1 - et(q, .925, .955); plante.position.set(-1.02 + tl * 6, 0, .62); plante.visible = tl < .99; sofa.visible = ts < .99; const tc = 1 - et(q, .965, .99); cadre.position.set(.95 + tc * 5, .72, .03 + Math.min(1, tc * 5) * .4); cadre.visible = tc < .99;
    // caméra
    pos.set(.7, .2, 9.4 * loin); vise.set(.1, 0, 0); if (tact) { pos.set(.4, -.2, 13.4); vise.set(.2, -.62, 0); }
    tact ? (A.set(.5, .3, 8.7), B.set(CX, .02, 0)) : (A.set(.95, .25, 5.6), B.set(CX, .2, 0)); pos.lerp(A, zoom); vise.lerp(B, zoom); pos.x += o.tour() * 1.2; o.regarder(pos, vise);
    return { yo, ye, yp, ypr, s };
  }
  return poser;
}
