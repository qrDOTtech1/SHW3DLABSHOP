// « Comment il est fait » : en descendant dans la page, l'objet du client s'approche puis s'ouvre, comme il est vraiment fabriqué.
// Un seul canvas, un seul objet : scene.js garde la main et prête ses outils (brancher) ; ici, seulement la mise en scène et l'intérieur.
// Hauteurs et places : mêmes règles que le moteur 3DLAB (cartes_nfc.py : _grille, _hauteurs_poche, _outil, _pied_3d, construire). mm, z depuis le dos.
import { booleen, boite, dedans, deplacer, disque, rect, rectArrondi } from "./geometrie.js";
import { lier, textesFabrication } from "@/lib/vitrine/fabrication";

const RAD = Math.PI / 180, borne = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, lisse = (a, b, x) => { const t = borne((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const tours = (a, pres) => a + Math.round((pres - a) / (2 * Math.PI)) * 2 * Math.PI, monte = (v) => Math.ceil(v / .2 - 1e-6) * .2, net = (x) => +x.toFixed(3);   // couches de 0,2 mm, la première aussi

/* ================================================================== ce qu'il y a dedans ================================================================== */
/** La gravure passe-t-elle à moins de 1 mm du logement de la puce ? */
function survole(polys, x, y, r) {
  for (const p of polys) {
    if (dedans(p[0], x, y) && !p.slice(1).some((t) => dedans(t, x, y))) return true;
    for (const a of p) for (let i = 0, j = a.length - 1; i < a.length; j = i++) { const [x0, y0] = a[j], dx = a[i][0] - x0, dy = a[i][1] - y0, t = borne(((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1), 0, 1); if (Math.hypot(x0 + t * dx - x, y0 + t * dy - y) <= r) return true; }
  }
  return false;
}
/** Bas et haut du logement de la puce (règle _hauteurs_poche du moteur). puce : { taille, epaisseur } ; double : deux puces et leur écran. */
export function hauteursPuce(recto, verso, puce, double) {
  const e = recto.ep, prof = monte(puce.epaisseur * (double ? 2 : 1) + (double ? .45 : 0) + .05), plaf = .6, pmin = double ? .6 : .4, r = puce.taille / 2 + 1.3, [x, y] = recto.puce;
  const creux = (plan, cx) => Math.max(0, ...plan.couches.filter((c) => (c.genre === "creux" || c.genre === "incruste") && c.z1 === 0 && c.z0 > .2 - e + .01 && survole(c.polys, cx, y, r)).map((c) => -c.z0)), dh = creux(recto, x), db = verso ? creux(verso, -x) : 0;
  const couv = Math.max(plaf, dh ? dh + .4 : 0), planch = Math.max(pmin, db ? monte(db + .4) : 0), tient = e - couv - prof >= planch - 1e-6;
  const z = double ? (tient ? planch : Math.max(pmin, Math.min(planch, e - plaf - prof))) : tient ? e - couv - prof : e - planch - prof >= plaf - 1e-6 ? planch : e - plaf - prof;
  return [net(z), net(z + prof)];
}
/** Tout ce qui est enfermé, dans l'ordre de pose. Chaque logement va de a à b ; l'impression s'arrête à b. */
export function interieur(recto, verso, cfg, pastille) {
  const l = [], { w, h, ep } = recto, outil = cfg.objet === "carte" ? cfg.outil : "aucun", led = cfg.lumiere !== "aucune" && !cfg.sansNfc && !cfg.biTag;
  if (!cfg.sansNfc) {
    const { forme, taille, epaisseur } = led ? { forme: "rond", taille: 25, epaisseur: 1 } : pastille, r = taille / 2, carre = forme !== "rond", [x, y] = recto.puce, [a, b] = hauteursPuce(recto, verso, { taille, epaisseur }, cfg.biTag), p = { x, y, r, carre, ep: epaisseur, led };
    const ecran = (type, nom) => ({ ...p, type, ep: .15, r: r + .2, nom });
    l.push({ a, b, poche: carre ? deplacer([rectArrondi(taille + .6, taille + .6, 1.3)], x, y) : [disque(x, y, r + .3, 72)],
      pieces: cfg.biTag ? [{ ...p, type: "puce", nom: "Puce du dos" }, ecran("ferrite"), ecran("alu", "L'écran"), ecran("ferrite"), { ...p, type: "puce", nom: "Puce du devant" }] : [{ ...p, type: "puce", nom: "La puce" }] });
  }
  if (outil === "aimant") { const x = w / 2 - 9.65, y = h / 2 - 9.65, centres = [[-x, -y], [x, -y], [x, y], [-x, y]]; l.push({ a: .4, b: 1.6, poche: centres.map(([i, j]) => disque(i, j, 5.15, 40)), pieces: [{ type: "aimants", centres, ep: 1, nom: "Les aimants" }] }); }
  if (outil === "denudeur") { const y = 12 - h / 2, x = w / 2 - 41, a = monte(Math.max(.8, (ep - .6) / 2)); l.push({ a: net(a), b: net(monte(a + .45)), poche: [rect(x - 4.4, y - 9.2, x + 35.9, y)], pieces: [{ type: "lame", x0: x - 4.4, x1: x + 35.9, y, ep: .4, nom: "La lame" }] }); }
  return l.sort((p, q) => p.b - q.b);
}
/** Pièces d'un même logement, posées l'une sur l'autre. */
const empiler = (x) => { let z = x.a; return x.pieces.map((q) => { const r = { ...q, z }; z += q.ep; return r; }); };

/* ---------- pied à coulisse : cotes de _pied_geo ---------- */
const reperePied = ({ w, h }) => ({ y: -h / 2, s0: 6 - h / 2, s1: 10.6 - h / 2, a: 8 - w / 2, b: w / 2 - 5, xs: 18 - w / 2, L: 18, D: 13 });
/** La carte sans sa règle ni son curseur : bords, dessus, bec fixe. */
function corpsPied(plan, { y, s1, a, b, xs, L }) {
  const l = [[rect(a, y - .01, b, s1)], [rect(xs - .3, y - 14, xs + L + .3, s1)]].reduce((q, p) => booleen(q, p, "moins"), plan.morceaux || [plan.contour]);
  return l.filter((q) => { const c = boite([q]); return (c[2] - c[0]) * (c[3] - c[1]) > 4; });
}

/* ================================================================== les plans de caméra ================================================================== */
const PAS = { plat: 25, presentoir: 46, support: 24 };   // écart entre deux étages une fois l'objet ouvert, mm
/** Étapes de chaque objet : el hauteur du regard, lac rotation (degrés), D recul, zone à garder à l'écran. */
function plansDeVue(genre, cfg, ids) {
  const plat = genre === "plat", pres = genre === "presentoir", base = plat ? { el: 30, lac: -26, D: 360 } : pres ? { el: 14, lac: -24, D: 520 } : { el: 34, lac: -28, D: 460 };
  const [lac, el, D] = { peigne: [14, 44, 260], regle: [-16, 42, 260], jauge: [12, 50, 270], pied: [-16, 44, 290], denudeur: [-14, 50, 260] }[cfg.outil] || [0, 40, 300];
  const o = {
    relief: { ...base, ...(plat ? { el: 29, lac: -22, D: 175 } : pres ? { el: 16, lac: -32, D: 300 } : { lac: -30, D: 260 }), zone: "nom" },
    outil: { ...base, lac, el, D, zone: "outil" }, socle: { ...base, lac: -32, el: 17, sort: 1, zone: "tout" }, cartes: { ...base, el: 30, lac: -40, D: 320, zone: "fente" },
    coeur: cfg.sansNfc ? { ...base, el: 13, lac: -40, D: 190, zone: "bord" } : plat ? { ...base, el: 29, lac: -31, D: 330, ouvre: 1, zone: "tout" } : pres ? { ...base, el: 20, lac: 50, D: 620, ouvre: 1, sort: 1, zone: "plaque" } : { ...base, el: 25, lac: -32, D: 540, ouvre: 1, zone: "tout" },
    lumiere: { ...base, el: 44, lac: -20, D: 260, lueur: 1, zone: "onde" }, dos: { ...base, el: 50, lac: -16, fl: Math.PI, D: 300, zone: "qr" },
    geste: { ...base, ...(plat ? { el: 50, lac: -16, D: 460 } : pres ? { el: 24, lac: -30, D: 700 } : { el: 40, lac: -26, D: 600 }), tel: 1, zone: "tel" },
    faces: { ...base, el: 50, lac: -16, fl: Math.PI, D: 460, tel: 1, zone: "tel" }, pack: { ...base, el: 36, lac: -18, D: 420, zone: "tout" },
  }; return ids.map((i) => o[i] || o.pack);
}
const VIDE = { pk: 0, fe: 0, pla: 0, gl: 1, ox: 0, oy: 0, oz: 0, orz: 0, ax: 0, ay: 0, az: 0, arz: 0, rol: 0, bx: 0, by: 0, pit: 0, sou: 0, svl: 0, px: 0, py: 0, lz: 0, til: 72 * RAD, pose: 1 };

/** racine : la section #fabrique ; scene : le cadre de l'objet ; pastille(clé) : { forme, taille, epaisseur } ; auChange : la page refait sa mise en place. */
export function creerFabrication({ racine, scene, produit, calme, Compose, pastille, auChange = () => {} }) {
  const etapes = () => [...racine.querySelectorAll("[data-pas]")].filter((n) => !n.hidden), noeud = (c) => { const n = document.createElement("div"); n.className = c; n.hidden = true; scene.append(n); return n; };
  const coupe = noeud("fab-coupe"), etiquettes = noeud("fab-noms"); etiquettes.setAttribute("aria-hidden", "true"); coupe.setAttribute("role", "img"); coupe.setAttribute("aria-label", "Votre objet ouvert, vu en coupe");
  let O = null, donnees = null, p = 0, but = 0, brut = 0, brutDoux = 0, actif = false, suspendu = false, version = 0, faite = -1, liste = [], rangs = [], E = null, etatVu = null, cle = "", vuPas = "", tOnde = 9, mots = []; const cache = new Map();

  /* ---------- où en est la lecture : 0 tout en haut, 1 première étape, 2 deuxième… Chaque étape tient un moment, le temps de lire ---------- */
  const collee = () => getComputedStyle(scene).position === "sticky";
  function lire() {
    const l = etapes(); if (!l.length || !racine.offsetParent) return 0; const a = document.querySelector("#achat")?.getBoundingClientRect(), ht = collee() ? scene.getBoundingClientRect().bottom : 0, bas = Math.max(ht + 80, a ? Math.min(innerHeight, a.top) : innerHeight), mil = (ht + bas) / 2;
    const pts = l.map((n) => { const b = (n.firstElementChild || n).getBoundingClientRect(); return (b.top + b.bottom) / 2; }); pts.unshift(Math.min(racine.getBoundingClientRect().top + mil - bas, pts[0] - 120)); let x = 0;
    if (mil >= pts.at(-1)) x = l.length; else for (let i = 1; i < pts.length; i++) if (mil >= pts[i - 1] && mil < pts[i]) x = i - 1 + (mil - pts[i - 1]) / (pts[i] - pts[i - 1]);
    return x;
  }
  function suivre() {
    const x = suspendu ? 0 : lire(); if (x === brut) return; brut = x; but = Math.floor(x) + lisse(.2, .84, x % 1); const i = Math.round(but), o = but > .02; liste.forEach((e, k) => e.classList.toggle("ici", k + 1 === i));
    if (o !== actif) { actif = o; document.body.toggleAttribute("data-fabrique", o); auChange(); } if (O) O.reveiller(); else figer();
  }

  /* ---------- les textes suivent les choix : surface lisse, une seule couleur, puce lumineuse… ---------- */
  function ecrire() {
    const { cfg, plans } = donnees, f = plans.recto.zones.some((x) => x.id === "nom") ? "recto" : "verso", nom = plans[f]?.couches.find((c) => c.zone === "nom");
    for (const e of textesFabrication(produit, { lisse: cfg.surface !== "originale" && cfg.objet !== "souvenir", unicolore: cfg.unicolore, lumiere: cfg.lumiere !== "aucune", braille: cfg.braille, sansNom: !nom, nomAuDos: f === "verso" && Boolean(nom), nomGrave: Boolean(nom) && nom.genre !== "relief" })) {
      const n = racine.querySelector(`[data-pas="${e.id}"]`); if (!n) continue; n.hidden = Boolean(e.cachee); for (const [q, t] of [["h3", lier(e.titre)], ["p", lier(e.texte)]]) { const m = n.querySelector(q); if (m.textContent !== t) m.textContent = t; }
    } liste = etapes();
  }

  /* ================= l'intérieur, construit seulement quand on descend ================= */
  function batir() {
    const { T, Tas, maille, rentrer, ranger: propres, croiser } = O, { cfg, plans } = donnees, plan = plans.recto, ep = plan.ep, genre = O.genre(); defaire(); faite = version;
    const dans = interieur(plan, plans.verso, cfg, pastille(cfg.pastille)), G = new T.Group(); E = { G, genre, ep, pieces: [], couches: [], bas: [], montee: 0, zc: 0 }; O.face.add(G);
    const tranches = plan.tranches || [], coul = (z) => (tranches.find((q) => z >= q.z0 && z <= q.z1) || {}).coul || "fond", c = Math.min(.35, ep * .25), niveaux = [[0, .15], [.2, 0], [ep - c, 0], [ep, c]];   // même profil que la plaque de scene.js
    const retrait = (z) => { for (let i = 1; i < 4; i++) if (z <= niveaux[i][0]) { const [a, b] = [niveaux[i - 1], niveaux[i]]; return mix(a[1], b[1], (z - a[0]) / (b[0] - a[0])); } return c; }, aux = (r, z) => { const d = retrait(z); return d ? r.map((a) => rentrer(a, d)) : r; };
    // gratte-givre : le dessus descend en biseau jusqu'à 0,6 mm ; au-delà du biseau, une couche n'existe plus
    const B = plan.grattoir, surf = (y) => (B ? Math.min(ep, .6 + (ep - .6) * borne((B.y - y) * B.sens / B.largeur, 0, 1)) : ep), seuil = (z) => B.y - B.sens * B.largeur * (z - .6) / (ep - .6), f = (x, y, z) => [x, y, Math.min(z, surf(y)) - ep];
    const percee = { stencilWrite: true, stencilFunc: T.NotEqualStencilFunc, stencilRef: 1 };   // les gravures percent la surface au pochoir, comme dans scene.js
    const poser = (tas, k, ou, plus, creux) => { if (!tas.p.length) return; const m = maille(tas.geo(), k); Object.assign(m.material, plus); m.userData.creux = creux; O.habiller(m); O.extra.push(m); ou.add(m); };

    const pied = cfg.objet === "carte" && cfg.outil === "pied" ? reperePied(plan) : null, corps = pied ? corpsPied(plan, pied) : plan.morceaux || [plan.contour], zs = [0, ...new Set(dans.map((x) => x.b)), ep]; E.dessus = Boolean(pied || B);
    for (let i = 1; i < zs.length; i++) {
      const lo = zs[i - 1], hi = zs[i], haut = i === zs.length - 1, g = new T.Group(), t = { fond: new Tas(), accent: new Tas() }, sur = new Tas(), fonds = new Tas(); G.add(g); let polys = corps; if (B && lo > .6) { const y = seuil(lo), loin = y - B.sens * 400; polys = booleen(polys, [rect(-400, Math.min(y, loin), 400, Math.max(y, loin))], "inter"); }
      const lignes = (m) => (B ? [lo, hi].filter((z) => z >= .6).reduce((q, z) => q.map((a) => croiser(a, seuil(z))), propres(m)) : propres(m)), poches = haut ? [] : dans.filter((x) => x.b >= hi - 1e-6 && x.a < hi);
      const plat = (ou, l, z, sens) => { for (const m of l) { const r = aux(lignes(m), z); if (!B || sens < 0 || z <= .6) { ou.plat(r, z, sens, null, 1, f); continue; } const y0 = seuil(z); for (const k of [-1, 1]) { const part = r.map((a) => a.filter((q) => (q[1] - y0) * k > -1e-6)).filter((a) => a.length > 2); if (part.length) ou.plat(part, z, 1, null, 1, f); } } };
      const niv = [...new Set([lo, hi, ...niveaux.map((n) => n[0]), ...tranches.flatMap((q) => [q.z0, q.z1])].map(net))].filter((z) => z >= lo - 1e-6 && z <= hi + 1e-6).sort((a, b) => a - b);
      for (const m of polys) { const r = lignes(m); for (let k = 1; k < niv.length; k++) { const A = aux(r, niv[k - 1]), Z = aux(r, niv[k]), ou = t[coul((niv[k - 1] + niv[k]) / 2)]; A.forEach((a, n) => ou.mur(a, niv[k - 1], Z[n], niv[k], null, 1, f)); } }
      if (haut) { if (E.dessus) plat(sur, polys, hi, 1); } else {
        plat(t[coul(hi - .05)], poches.reduce((a, x) => booleen(a, x.poche, "moins"), polys), hi, 1);
        for (const x of poches) { const b0 = Math.max(x.a, lo); for (const q of booleen(x.poche, polys, "inter")) { const r = propres(q); for (const a of r) fonds.mur(a, hi, a, b0, null, 1, f); if (x.a >= lo - 1e-6) fonds.plat(r, b0, 1, null, 1, f); } }   // logement : parois et fond
      }
      if (i > 1) plat(t[coul(lo + .05)], dans.filter((x) => x.b > lo + 1e-6 && x.a < lo).reduce((a, x) => booleen(a, x.poche, "moins"), polys), lo, -1);
      for (const k of ["fond", "accent"]) poser(t[k], k, g); poser(fonds, coul(hi - .05), g, null, true); poser(sur, plan.dessus || "fond", g, percee); E.pieces.push({ g, lo, hi, haut });
      for (const x of haut ? [] : dans.filter((y) => y.b === hi)) for (const q of empiler(x)) { const s = new T.Group(), m = objetInterne(q); m.position.z = q.z - ep; s.add(m); G.add(s); E.pieces.push({ g: s, insert: q }); }
    }
    if (pied) {
      curseur(pied, plan, poser, percee);   // les creux dessinés pour le curseur immobile laissent la place à la vraie pièce ; le vernier, lui, la suit
      for (const [k, o] of O.couches) { if (!k.startsWith("recto|decor|") || !o.creux || !o.polys.length) continue; const b = boite(o.polys.map((q) => q.r)); if (b[3] <= pied.s1 + .02) E.couches.push({ o, suit: b[2] - b[0] < 10 && o.polys.length === 11 }); }
    }
    // support : tout ce qui est au-dessus de la puce se lève, bloc et cartes compris ; la coupe pleine de la matière (commun.js) ferme le dessous
    if (genre === "support" && zs.length > 2) { E.zc = zs[1]; for (const m of [O.tour, O.pied]) { const n = maille(m.geometry, m.userData.coul), u = n.material.userData.u; u.uBalai.value = 1e4; u.uCoupe.value = 1; u.uHaut.value = E.zc; O.habiller(n); O.extra.push(n); n.visible = false; O.autour.add(n); E.bas.push({ n, m }); } }
    telephone(); E.ondes = [0, 1, 2].map(() => { const m = new T.Mesh(new T.RingGeometry(.93, 1, 72), new T.MeshBasicMaterial({ transparent: true, opacity: 0, side: T.DoubleSide, depthTest: false, toneMapped: false, color: "#ff7a2e" })); m.renderOrder = 9; m.visible = false; G.add(m); return m; });
    if (cfg.lumiere !== "aucune" && !cfg.sansNfc) { const m = E.halo = new T.Mesh(new T.PlaneGeometry(46, 46), new T.MeshBasicMaterial({ map: tache(), transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: T.AdditiveBlending })); m.position.set(...plan.puce, .5); m.renderOrder = 8; G.add(m); }
    G.traverse((m) => { if (m.isMesh && ![m.material].flat()[0].transparent) m.castShadow = m.receiveShadow = true; }); cache.clear(); noms(); O.chauffer(G);
  }
  function defaire() {
    if (!E) return; ranger(); const x = E; E = null; O.extra.length = 0; x.G.removeFromParent(); x.G.traverse((m) => { if (!m.isMesh) return; m.geometry.dispose(); for (const q of [m.material].flat()) if (!q.userData.garder) { if (q.map && q.map !== garde.tache) q.map.dispose(); q.dispose(); } if (m.customDepthMaterial) m.customDepthMaterial.dispose(); });
    for (const { n } of x.bas) { n.removeFromParent(); n.material.dispose(); }
  }
  /** Règle en queue d'aronde, curseur en C qui l'entoure, bec mobile (profil de _pied_3d). */
  function curseur({ y, s0, s1, a, b, xs, L, D }, plan, poser, percee) {
    const { T, Tas } = O, e = plan.ep, f = (u, z, x) => [x, u, z - e], g = E.curseur = new T.Group(), t = new Tas(), d = new Tas(), socle = E.pieces[0].g;
    poser(new Tas().prisme([[[y + .7, 0], [s0 - .7, 0], [s0, .7], [s0, 2], [y, 2], [y, .7]]], a - .5, b + .5, f), "fond", socle);
    t.prisme([[[y - 2.2, 0], [y + .276, 0], [y - .3, .576], [y - .3, 2.3], [s0 + .3, 2.3], [s0 + .3, .576], [s0 - .276, 0], [s1 - .3, 0], [s1 - .3, e - .01], [y - 2.2, e - .01]]], xs, xs + L, f); t.prisme(rect(xs, y - D, xs + 5, y - 2), -e, -.01);
    d.plat(rect(xs, y - 2.2, xs + L, s1 - .3), 0); d.plat(rect(xs, y - D, xs + 5, y - 2.2), 0); poser(t, "fond", g); poser(d, plan.dessus || "fond", g, percee); socle.add(g);
  }

  /* ---------- puce, écran, aimants, lame : matières réelles ---------- */
  const garde = {}, mat = (nom, f) => { if (!garde[nom]) { garde[nom] = f(); garde[nom].userData.garder = true; } return garde[nom]; }, metal = (nom, color, metalness, roughness) => mat(nom, () => new O.T.MeshStandardMaterial({ color, metalness, roughness }));
  function image(w, h, f) { const c = document.createElement("canvas"); c.width = w; c.height = h; f(c.getContext("2d"), w, h); const t = new O.T.CanvasTexture(c); t.colorSpace = O.T.SRGBColorSpace; t.anisotropy = 8; return t; }
  /** Bobine de cuivre et puce, vues de dessus ; couleur, puis rugosité et métal, tracés avec les mêmes traits. */
  function antenne(carre, led) {
    const n = 1024, m = n / 2, R = 478, tracer = (x, fil, fond, noir) => {
      x.fillStyle = fond; x.fillRect(0, 0, n, n); x.strokeStyle = x.fillStyle = fil; x.lineWidth = 15; x.lineJoin = "round"; x.beginPath();
      if (carre) for (let k = 0; k < 8; k++) { const r = R - 20 - k * 27; x.moveTo(m - r, m - r + 27); x.lineTo(m - r, m + r); x.lineTo(m + r, m + r); x.lineTo(m + r, m - r); x.lineTo(m - r + 27, m - r); } else for (let a = 0; a <= Math.PI * 16; a += .03) { const r = R - a * 4.5; x[a ? "lineTo" : "moveTo"](m + Math.cos(a) * r, m + Math.sin(a) * r); }
      x.stroke(); const r = carre ? R - 209 : R - 226; x.beginPath(); x.moveTo(m + r, m); x.lineTo(m + 52, m); x.moveTo(m - 52, m); x.lineTo(m - 130, m + 70); x.lineTo(m - R * .7, m + R * .68); x.stroke(); x.fillRect(m - 92, m - 34, 48, 68); x.fillRect(m + 44, m - 34, 48, 68); x.fillStyle = noir; x.fillRect(m - 56, m - 48, 112, 96);
    };
    const c = image(n, n, (x) => { tracer(x, "#c4733a", "#efeae0", "#17181b"); if (led) { x.fillStyle = "#fff3c4"; x.beginPath(); x.arc(m, m - 150, 46, 0, 7); x.fill(); x.strokeStyle = "#b9b1a2"; x.lineWidth = 10; x.stroke(); } }), k = image(n, n, (x) => tracer(x, "#0050ff", "#009000", "#004800")); k.colorSpace = O.T.NoColorSpace;
    return new O.T.MeshStandardMaterial({ map: c, roughnessMap: k, metalnessMap: k, metalness: 1, roughness: 1 });
  }
  function objetInterne(q) {
    const { T } = O, g = new T.Group(), ajoute = (geo, m) => { const o = new T.Mesh(geo, m); g.add(o); return o; }, rond = (r, e, n = 80) => new T.CylinderGeometry(r, r, e, n).rotateX(Math.PI / 2).translate(0, 0, e / 2);
    if (q.type === "aimants") for (const [x, y] of q.centres) ajoute(rond(5, q.ep, 56), metal("chrome", "#e6e8ea", 1, .16)).position.set(x, y, 0);
    else if (q.type === "lame") {
      const { x0, x1, y } = q, pas = (x1 - x0) / 6, s = new T.Shape([[x0 + .1, y - 9.1], [x1 - .1, y - 9.1], [x1 - .1, y - .05], [x0 + .1, y - .05]].map((x) => new T.Vector2(...x)));
      ajoute(new T.ExtrudeGeometry(s, { depth: q.ep, bevelEnabled: false }), metal("acier", "#aeb6bd", 1, .34)); ajoute(new T.PlaneGeometry(x1 - x0 - .2, 1.5).translate((x0 + x1) / 2, y - .8, q.ep + .02), metal("fil", "#f3f6f8", 1, .14)); for (let i = 1; i < 6; i++) ajoute(new T.PlaneGeometry(.24, 9.4).rotateZ(-.4), metal("trait", "#59616a", .7, .6)).position.set(x0 + i * pas, y - 4.6, q.ep + .04);   // six segments sécables
    } else {
      g.position.set(q.x, q.y, 0); if (q.type !== "puce") ajoute(rond(q.r, q.ep), q.type === "alu" ? metal("alu", "#dfe3e6", 1, .28) : metal("ferrite", "#34302e", .35, .62)); else { const f = mat(`puce${q.carre}${q.led}`, () => antenne(q.carre, q.led)), b = metal("bord", "#efeae0", 0, .5); if (q.carre) ajoute(new T.BoxGeometry(2 * q.r, 2 * q.r, q.ep).translate(0, 0, q.ep / 2), [b, b, b, b, f, f]); else ajoute(rond(q.r, q.ep), [b, f, f]); }
    } return g;
  }
  const tache = () => (garde.tache ||= image(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, "rgba(255,214,130,.95)"); g.addColorStop(.35, "rgba(255,170,60,.4)"); g.addColorStop(1, "rgba(255,150,40,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }));

  /* ---------- le téléphone : neutre, avec la même notification que l'essai du configurateur ---------- */
  function telephone() {
    const { T } = O, g = new T.Group(), L = 71, H = 147, police = "'Bricolage Grotesque','Segoe UI',system-ui,sans-serif", rond = (x, X, Y, l, h, r) => { x.beginPath(); x.roundRect(X, Y, l, h, r); x.fill(); };
    const forme = new T.Shape(rectArrondi(L - 1.6, H - 1.6, 10.2, 12)[0].map((q) => new T.Vector2(...q))), corps = new T.Mesh(new T.ExtrudeGeometry(forme, { depth: 6, bevelEnabled: true, bevelSize: .8, bevelThickness: .8, bevelSegments: 4 }).translate(0, 0, .8), metal("tel", "#24262b", .75, .34));
    const ecran = (w, h, n, f) => new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: image(n, Math.round(n * h / w), f), transparent: true, toneMapped: false }));
    const fond = ecran(L - 4, H - 4, 640, (x, w, h) => { const d = x.createLinearGradient(0, 0, w * .4, h), o = x.createRadialGradient(w * .8, h * .85, 0, w * .8, h * .85, w * .9); for (const [k, c] of [[0, "#2c3340"], [.55, "#171b23"], [1, "#0c0e12"]]) d.addColorStop(k, c); o.addColorStop(0, "rgba(255,100,16,.5)"); o.addColorStop(1, "rgba(255,100,16,0)"); for (const c of [d, o]) { x.fillStyle = c; rond(x, 0, 0, w, h, 84); } x.fillStyle = "#fff"; x.textAlign = "center"; x.font = `650 168px ${police}`; x.fillText("10:24", w / 2, h * .46); x.fillStyle = "#08090b"; rond(x, w / 2 - 70, 22, 140, 40, 20); });
    const note = ecran(L - 9, 19, 600, (x, w, h) => { x.fillStyle = "#f6f6f8"; rond(x, 0, 0, w, h, 46); x.fillStyle = "#ff6410"; rond(x, 26, h / 2 - 56, 112, 112, 30); x.strokeStyle = "#fff"; x.lineWidth = 9; x.lineCap = "round"; for (const r of [20, 38, 56]) { x.beginPath(); x.arc(48, h / 2, r, -.62, .62); x.stroke(); } x.fillStyle = "#15171b"; x.font = `700 42px ${police}`; x.fillText("Puce détectée", 164, h / 2 - 10); x.font = `480 35px ${police}`; x.fillText("Toucher pour ouvrir", 164, h / 2 + 40, w - 190); });
    fond.position.z = 7.65; note.position.set(0, H / 2 - 22, 8.1); fond.renderOrder = 2; note.renderOrder = 3; g.add(corps, fond, note); for (const m of g.children) m.position.y -= H / 2 - 16; g.visible = false; E.G.add(g); E.tel = { g, note };   // origine : en haut du téléphone, là où se trouve l'antenne
  }

  /* ================= la mise en scène ================= */
  function zoneOutil() { const { w, h } = donnees.plans.recto; return { peigne: [-w / 2, -h / 2, w / 2, 12 - h / 2], regle: [-w / 2, h / 2 - 12, w / 2, h / 2], jauge: [8 - w / 2, 2 - h / 2, w / 2 - 8, 21 - h / 2], pied: [-w / 2, -h / 2 - 13, w / 2, 20 - h / 2], denudeur: [w / 2 - 52, 5 - h / 2, w / 2 - 3, 23 - h / 2] }[donnees.cfg.outil] || [-w / 2, -h / 2, w / 2, h / 2]; }
  const faceDe = (zone) => ["recto", "verso"].find((k) => donnees.plans[k]?.zones.some((z) => z.id === zone)) || "recto";
  /** Coins à garder à l'écran, en repère de la scène. */
  function points(zone) {
    const { T, face, dos, objet } = O, plan = donnees.plans.recto, pl = boite(plan.morceaux || [plan.contour]), quatre = (g, [a, b, c, d], ...zs) => (zs.length ? zs : [0]).flatMap((z) => [[a, b, z], [c, b, z], [c, d, z], [a, d, z]]).map((q) => g.localToWorld(new T.Vector3(...q))), boites = (l) => O.huit(l).map((q) => objet.localToWorld(q));
    const tout = () => [...quatre(face, pl, 0, -plan.ep - E.montee), ...(E.genre === "plat" ? [] : boites(O.corps()).map((q) => { if (E.genre === "support") q.z += E.montee; return q; }))];
    if (zone === "nom" || zone === "qr" || zone === "onde") { const f = faceDe(zone), l = O.lire(donnees.plans[f]).zones, z = l.find((q) => q.id === zone) || l.find((q) => q.id === "fond"), m = zone === "onde" ? 23 : 13, x = Math.max(z.w * .56, m), y = Math.max(z.h * .6, zone === "onde" ? 17 : 5); return quatre(f === "recto" ? face : dos, [z.x - x, z.y - y, z.x + x, z.y + y]); }
    if (zone === "outil") return quatre(face, zoneOutil()); if (zone === "plaque") return quatre(face, pl, 0, -plan.ep - E.montee); if (zone === "bord") return quatre(face, [pl[0] + 2, pl[1], pl[0] + (pl[2] - pl[0]) * .62, pl[1] + 8], 0, -plan.ep);
    if (zone === "fente") { const [a, b] = O.corps(); return boites([new T.Vector3(a.x, b.y * .42, 0), b.clone()]); }
    if (zone === "tel") return [...tout(), ...quatre(E.tel.g, [-36, -108, 36, 16], 8)]; return tout();
  }
  /** Place chaque pièce. u : ouverture, de 0 à 1 ; le dessus se lève d'abord, puis chaque pièce quitte son logement. */
  function ouvrir({ ouvre: u = 0, sort = 0, tel = 0, lueur = 0, fl = 0 }, glisse = 0) {
    const { T, face, dessous, dos, autour } = O, n = E.pieces.length - 1, rang = (k) => lisse(k * .1, .62 + k * .38 / Math.max(1, n), u), places = [0], haute = E.genre === "plat" ? borne(donnees.plans.recto.h / 55, 1, 1.9) : 1, pas = PAS[E.genre] * haute, pres = E.genre === "presentoir", pile = n > 4 && donnees.cfg.biTag;
    for (let i = 1; i <= n; i++) { const a = E.pieces[i - 1].insert, b = E.pieces[i].insert; places[i] = places[i - 1] + pas * (pile && a && b ? .42 : a && !b ? (n > 2 && !pile && a.type === "puce" ? 1.75 : haute > 1.2 ? 1.7 : 1.25) : 1); }
    const total = E.montee = places[n] * rang(0); E.pieces.forEach((x, i) => { x.g.position.z = i === n ? 0 : Math.min(0, (i ? places[i] * rang(n - i) : 0) - total); }); dessous.position.z = -total; dos.position.z = -E.ep - total;
    face.position.copy(O.posFace()); autour.position.set(0, 0, 0); if (pres) face.position.add(new T.Vector3(0, sort * donnees.plans.recto.h * .3, total * .5).applyQuaternion(face.quaternion)); else if (E.genre === "support") { face.position.z += total; autour.position.z = total; for (const { n: b } of E.bas) b.position.z = -total; }
    if (E.curseur) { E.curseur.position.x = glisse; for (const { o, suit } of E.couches) if (suit) o.m.position.x = o.p.position.x = glisse; } if (E.halo) E.halo.material.opacity = Math.max(lueur * .62, lisse(.6, 1, tel) * .5); nuit(lueur);
    const { g, note } = E.tel; g.visible = tel > .01; if (!g.visible) return; const [x, y] = donnees.plans.recto.puce, loin = 1 - lisse(0, .9, tel), a = lisse(.82, 1, tel);
    if (pres) { g.position.set(x, y - 4 - 60 * loin, 12 + 130 * loin); g.rotation.set(-62 * RAD, 0, .16, "ZXY"); } else if (Math.cos(fl) < 0) { g.position.set(x - 33 + 45 * loin, y - 5 - 170 * loin, -E.ep - 13 - 25 * loin); g.rotation.set(0, Math.PI, .5 - .4 * loin, "XYZ"); } else { g.position.set(x + 33 - 45 * loin, y - 5 - 170 * loin, 13 + 25 * loin); g.rotation.set(0, 0, .56 - .4 * loin, "XYZ"); }
    note.material.opacity = a; note.scale.setScalar(mix(.86, 1, a));
  }
  /** La pièce s'assombrit pour laisser voir la petite lumière ; 0 : le jour habituel, remis exactement. */
  let jour = null; function nuit(k) { const { lum, scene: s } = O; jour ||= [lum.intensity, s.environmentIntensity]; lum.intensity = jour[0] * (1 - .86 * k); s.environmentIntensity = jour[1] * (1 - .8 * k); }
  /** État complet d'une étape : les angles, puis l'agrandissement et le déplacement pour que le sujet remplisse la place libre. */
  function regler(i) {
    if (cache.has(i)) return cache.get(i); const m = rangs[i], { c, etat: { W, H, cad } } = O, large = cad.w * W, fl = m.fl || (m.zone === "nom" && faceDe("nom") === "verso" ? Math.PI : 0), s = { ...c, ...VIDE, el: m.el * RAD, lac: m.lac * RAD, fl, D: m.D, rx: c.rx, ry: c.ry, ouvre: m.ouvre || 0, sort: m.sort || 0, tel: m.tel || 0, lueur: m.lueur || 0 };
    ouvrir(s); s.haut = E.genre === "plat" ? E.ep + 5 + E.montee : O.base().haut; O.placer(s); const noms = s.ouvre && nommable() ? Math.min(160, large * .25) : 0, q = boite([[points(m.zone).map((v) => O.ecran(v))]]), serre = m.zone === "nom" ? [1.06, .62] : m.zone === "bord" ? [1.05, .9] : [.94, .94];
    const k = borne(Math.min((large - noms) * serre[0] / (q[2] - q[0]), cad.h * H * serre[1] / (q[3] - q[1])), .2, 7); s.lz = Math.log(k); s.px = k * ((cad.x + cad.w / 2) * W - (q[0] + q[2]) / 2) - noms / 2;
    if (cad.x + cad.w < .9) {   // ordinateur : le texte est à droite, l'objet peut déborder à gauche, jamais sous le texte
      const tout = boite([[points("tout").map((v) => O.ecran(v))]]), mil = W / 2 + c.rx, bord = (cad.x + cad.w) * W + 6, gauche = cad.x * W, d = (z, x) => mil + z * (x - mil); let z = k; if (d(z, tout[2]) + s.px > bord) { z = Math.min(k, (bord - gauche) / (tout[2] - q[0])); s.lz = Math.log(z); s.px = bord - d(z, tout[2]); }
      s.py = z * ((cad.y + cad.h / 2) * H - (q[1] + q[3]) / 2); cache.set(i, s); return s;
    } s.py = k * ((cad.y + cad.h / 2) * H - (q[1] + q[3]) / 2); cache.set(i, s); return s;
  }
  const melange = (a, b, t) => { const r = {}; for (const k in b) r[k] = mix(a[k] ?? 0, b[k], t); return r; };
  /** Appelée par la scène à chaque image : rend la vue à montrer à la place du réglage du client (v). */
  function vue(v) {
    etatVu = null; if (!donnees || p < .002) { ranger(); return v; } if (faite !== version) batir(); const { etat: e, PLAQUE } = O, k = [e.W, e.H, ...Object.values(e.cad), version].join(); if (k !== cle) { cle = k; cache.clear(); }
    const i = Math.min(rangs.length, Math.floor(p)), t = i < rangs.length ? p - i : 0, A = i ? regler(i - 1) : null, Z = i < rangs.length ? regler(i) : A, a = A || { ...v, lac: tours(v.lac, Z.lac), fl: tours(v.fl, Z.fl), rol: tours(v.rol, 0) }, s = melange(a, Z, t);
    if (A) { s.lac += tours(v.lac - O.base().lac, 0); s.pit += v.pit; s.sou = v.sou; s.svl = v.svl; s.lz -= Math.sin(Math.PI * t) * .1; }   // le doigt et la souris tournent toujours l'objet ; léger recul entre deux plans
    const q = borne(brutDoux - donnees.pasOutil, -1, 1); ouvrir(s, E.curseur ? 26 * lisse(-.8, -.1, q) - 34 * lisse(0, .45, q) + 8 * lisse(.5, .9, q) : 0); if (E.genre === "plat") s.haut = mix(v.haut, E.ep + 5 + E.montee, A ? 1 : t);
    PLAQUE[0].visible = PLAQUE[1].visible = false; PLAQUE[2].visible = !E.dessus; E.G.visible = true; for (const { n, m } of E.bas) { const o = n.visible = m.visible && s.ouvre > .001, u = m.material.userData.u; u.uBalai.value = 1e4; u.uCoupe.value = o ? 1 : 0; u.uBas.value = o ? E.zc : -1e4; }
    etatVu = s; return s;
  }
  /** Juste après le placement : les creux du pied à coulisse, les ondes, les noms des pièces. */
  function apres() {
    if (!etatVu) return; const s = etatVu; for (const { o, suit } of E.couches) if (!suit) o.m.visible = o.p.visible = false;
    const [x, y] = donnees.plans.recto.puce, z = Math.cos(s.fl) < 0 ? -E.ep - .6 : .9; E.ondes.forEach((m, i) => { const f = tOnde * .62 - i * .2; m.visible = s.tel > .5 && f > 0 && f < 1; m.position.set(x, y, z); m.scale.setScalar(9 + Math.max(0, f) * 34); m.material.opacity = (1 - f) * .85; }); nommer(s);
  }
  /** Remet la scène exactement comme elle était. */
  function ranger() {
    if (!E || !E.G.visible) return; nuit(0); const { PLAQUE, dessous, dos, face, autour } = O; E.G.visible = false; for (const m of PLAQUE) m.visible = true; dessous.position.z = 0; dos.position.z = -E.ep; face.position.copy(O.posFace()); autour.position.set(0, 0, 0); etiquettes.hidden = true;
    for (const { o } of E.couches) { o.m.visible = o.p.visible = true; o.m.position.x = o.p.position.x = 0; } for (const { n, m } of E.bas) { n.visible = false; const u = m.material.userData.u; u.uCoupe.value = 0; u.uBas.value = -1e4; u.uBalai.value = 1; }
  }

  /* ---------- noms des pièces, à côté de l'objet ouvert ---------- */
  const nommable = () => E.genre !== "presentoir" && O.etat.cad.w * O.etat.W > 17 * parseFloat(getComputedStyle(racine).fontSize);
  function noms() {
    etiquettes.replaceChildren(); mots = []; const b = boite(donnees.plans.recto.morceaux || [donnees.plans.recto.contour]), dire = (texte, g, pt) => { const t = document.createElement("i"), n = document.createElement("span"); n.textContent = texte; etiquettes.append(t, n); mots.push({ n, t, g, pt }); };
    E.pieces.forEach((x, i) => { const q = x.insert; if (!q) { if (!i || x.haut) dire(x.haut ? "Le dessus" : "Le dessous", x.g, [b[2] - 1, b[1] * .4 + b[3] * .6, (x.haut ? x.lo : x.hi) - E.ep]); } else if (q.nom) dire(q.nom, x.g, [...(q.type === "aimants" ? [q.centres[1][0] + 5, q.centres[1][1]] : q.type === "lame" ? [q.x1, q.y - 5] : [q.x + q.r, q.y]), q.z - E.ep]); });
  }
  function nommer(s) {
    const { W, cad, H } = O.etat, o = lisse(.72, 1, s.ouvre); etiquettes.hidden = o < .01 || !nommable(); if (etiquettes.hidden) return; etiquettes.style.opacity = o.toFixed(3); for (const m of mots) m.l ||= [m.n.offsetWidth, m.n.offsetHeight];
    const l = mots.map((m) => { const [x, y] = O.ecran(m.g.localToWorld(new O.T.Vector3(...m.pt))); return { m, x, y }; }).sort((a, b) => a.y - b.y), X = Math.min(Math.max(...l.map((q) => q.x)) + 30, (cad.x + cad.w) * W - Math.max(...mots.map((m) => m.l[0])) - 2), pas = mots[0].l[1] + 2; let avant = -1e9; for (const q of l) avant = q.Y = Math.max(q.y, avant + pas);
    const trop = Math.max(0, avant + pas / 2 - (cad.y + cad.h) * H); for (const q of l) { q.Y -= trop; const dx = X - 8 - q.x, dy = q.Y - q.y; q.m.n.style.transform = `translate(${X.toFixed(1)}px,${(q.Y - pas / 2).toFixed(1)}px)`; q.m.t.style.cssText = `width:${Math.max(0, Math.hypot(dx, dy)).toFixed(1)}px;transform:translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px) rotate(${Math.atan2(dy, dx).toFixed(4)}rad);visibility:${dx > 4 ? "visible" : "hidden"}`; }
  }

  /** Une image de plus est-elle nécessaire ? Rien ne se dessine quand la page ne bouge pas. */
  function avancer(dt) {
    if (!donnees) return false; let b = false; const k = 1 - Math.exp(-dt * 7), d = but - p, f = brut - brutDoux; if (Math.abs(d) > .0006) { p += d * k; b = true; } else if (d) { p = but; b = true; } if (Math.abs(f) > .002) { brutDoux += f * k; b ||= Boolean(E && E.curseur); } else brutDoux = brut;
    const n = Math.round(p), m = rangs[n - 1], pas = m?.tel && Math.abs(p - n) < .06 ? String(n) : ""; if (pas && pas !== vuPas) tOnde = 0; vuPas = pas; if (pas && tOnde < 2.4) { tOnde += dt; b = true; } return b;   // les ondes passent une fois, puis plus rien ne bouge
  }

  /* ================= sans 3D, ou mouvement réduit : une coupe dessinée, fixe ================= */
  function figer() {
    const id = liste[Math.max(0, Math.round(but) - 1)]?.dataset.pas, face = /relief|lumiere|outil|geste|pack/.test(id) ? "recto" : /dos|faces/.test(id) ? "verso" : "", voir = !O && actif && Boolean(donnees); scene.toggleAttribute("data-coupe", voir); coupe.hidden = !voir; if (!voir) return;
    const k = version + face; if (coupe._k === k) return; coupe._k = k; const { cfg, logo } = donnees; coupe.innerHTML = face || cfg.sansNfc ? Compose.svg(cfg, { logo, face: face || "recto" }) : dessinCoupe(donnees, Compose, pastille(cfg.pastille));
  }

  for (const t of ["scroll", "resize"]) addEventListener(t, suivre, { passive: true }); new ResizeObserver(suivre).observe(racine);
  document.addEventListener("click", (e) => {   // les liens écrits restent de vrais liens ; ici, ils n'ajoutent rien à l'historique (le bouton retour garde son rôle)
    const a = e.target.closest?.('a[href="#fabrique"],.fab-retour a'); if (!a) return; e.preventDefault(); const behavior = calme.matches ? "instant" : "smooth", retour = a.closest(".fab-retour"), t = retour ? document.querySelector("#ecran .question") : racine.querySelector("h2");
    scrollTo({ top: retour ? document.querySelector("#creer").offsetTop : scrollY + t.getBoundingClientRect().top - (collee() ? scene.offsetHeight + 12 : innerHeight * .14), behavior }); t?.focus({ preventScroll: true });
  });
  return {
    actif: () => actif,
    /** Plein écran : l'objet se remonte, quel que soit l'endroit de la page ; en sortant, la lecture reprend où elle était. */
    suspendre(oui) { if (oui === suspendu) return; suspendu = oui; suivre(); },
    /** Le dessin du client a changé : { recto, verso, couleurs } de composer(), sa configuration, son logo. */
    montrer(plans, cfg, logo) { donnees = { plans, cfg, logo }; version++; ecrire(); const ids = liste.map((n) => n.dataset.pas); donnees.pasOutil = ids.indexOf("outil") + 1 || 99; rangs = plansDeVue(plans.recto.solide ? plans.recto.solide.type : "plat", cfg, ids); brut = -1; suivre(); if (O) O.reveiller(); else figer(); },
    /** La scène 3D est prête ; null : elle a été abandonnée. */
    scene(S3) { if (S3?.brancher) { S3.brancher((outils) => { O = outils; return { vue, apres, avancer, ranger, actif: () => actif }; }); O.reveiller(); } else { O = E = null; etiquettes.hidden = true; } coupe._k = ""; figer(); },
    mesure: () => ({ p, but, brut, pas: liste.map((n) => n.dataset.pas), dans: donnees && interieur(donnees.plans.recto, donnees.plans.verso, donnees.cfg, pastille(donnees.cfg.pastille)).map(({ a, b, pieces }) => ({ a, b, n: pieces.map((q) => q.type) })) }),   // pour les essais
  };
}

/* ================================================================== la coupe en SVG ================================================================== */
/** L'objet ouvert, vu de trois quarts, tiré du dessin du client (compose.js). Aucun DOM : marche aussi dans Node. */
export function dessinCoupe({ plans, cfg, logo }, Compose, pastille) {
  const r = plans.recto, K = plans.couleurs, ca = Math.cos(-.52), sa = Math.sin(-.52), se = Math.sin(.66), ce = Math.cos(.66), S = r.solide?.type === "support" ? r.solide : null, base = S ? deplacer([rectArrondi(S.w, S.d, S.coins)], 0, S.d / 2 - S.t / 2) : r.morceaux || [r.contour], out = [];
  const N = (v) => String(+v.toFixed(3)), vu = (z) => `matrix(${[ca, -sa * se, sa, ca * se, 0, -100 * z * ce].map(N).join(" ")})`, fonce = (h, k) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(h.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join(""), trace = Compose.trace, P = trace(base), hex = K.fond.hex, flanc = fonce(hex, .6);
  const dans = interieur(r, plans.verso, cfg, pastille), chemin = (d, z, plus) => out.push(`<path d="${d}" transform="${vu(z)}" ${plus}/>`), mur = (z0, z1) => { const n = Math.max(2, Math.round((z1 - z0) / .3)); for (let i = 0; i < n; i++) chemin(P, mix(z0, z1, i / n), `fill="${flanc}"`); };
  const rond = (x, y, q, z, f, t) => { const d = trace([disque(x, y, q, 48)]); chemin(d, z - .6, 'opacity=".3"'); chemin(d, z, `fill="${f}" stroke="${t}" stroke-width="30"`); }; let z = 0, lo = 0; const loin = 30 * borne(r.h / 55, 1, 1.8);   // assez d'écart pour voir la puce entre les deux
  for (const x of dans) {
    mur(z, z + x.b - lo); z += x.b - lo; lo = x.b; chemin(P, z, `fill="${hex}" stroke="#fff" stroke-opacity=".3" stroke-width="18"`); chemin(trace(x.poche), z, `fill="${fonce(hex, .48)}"`);
    for (const q of x.pieces) {
      z += x.pieces.length > 1 ? 11 : loin * .8; if (q.type === "aimants") for (const [a, b] of q.centres) rond(a, b, 5, z, "#dfe3e6", "#8d949a"); else if (q.type === "lame") { chemin(trace([rect(q.x0, q.y - 9.1, q.x1, q.y)]), z, 'fill="#b7bec4" stroke="#6d757c" stroke-width="25"'); chemin(trace([rect(q.x0, q.y - 1.5, q.x1, q.y)]), z, 'fill="#f3f6f8"'); } else if (q.type !== "puce") rond(q.x, q.y, q.r, z, q.type === "alu" ? "#dfe3e6" : "#34302e", q.type === "alu" ? "#8d949a" : "#57504c");
      else { rond(q.x, q.y, q.r, z, "#efeae0", "#c4733a"); out.push(`<g transform="${vu(z)}" fill="none" stroke="#c4733a" stroke-width="46">${[.9, .8, .7, .6].map((k) => `<circle cx="${N(q.x * 100)}" cy="${N(-q.y * 100)}" r="${N(q.r * k * 100)}"/>`).join("")}<rect x="${N(q.x * 100 - 170)}" y="${N(-q.y * 100 - 140)}" width="340" height="280" fill="#17181b" stroke="none"/></g>`); }
    } z += loin;
  }
  mur(z, z + r.ep - lo); z += r.ep - lo; out.push(`<g transform="${vu(z)}">${Compose.svg(cfg, { logo, face: "recto", ombre: false, marge: 0 }).replace(/^<svg[^>]*>|<\/svg>$/g, "")}</g>`);
  const b = boite(base), c = [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]].flatMap(([x, y]) => [0, z + 1].map((h) => [100 * (ca * x - sa * y), -100 * ((sa * x + ca * y) * se + h * ce)])), X = c.map((q) => q[0]), Y = c.map((q) => q[1]), x0 = Math.min(...X) - 300, y0 = Math.min(...Y) - 300;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${[x0, y0, Math.max(...X) + 300 - x0, Math.max(...Y) + 300 - y0].map(Math.round).join(" ")}">${out.join("")}</svg>`;
}
