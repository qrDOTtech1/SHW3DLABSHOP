// Le téléphone en 3D et son écran dessiné en direct : accueil et page « Pourquoi ».
import { T, rectangle, mix } from "./commun.js";

const ECRANS = {
  marius: { titre: "Chez Marius", sous: "Cuisine de saison", coul: "#6d1f2c", ini: "CM", tel: "04 00 00 00 00" },
  carte: { titre: "Garage Ouest", sous: "Mécanique auto", coul: "#f26b1d", ini: "GO", tel: "05 00 00 00 00" },
  porte_cle: { titre: "Atelier Léa", sous: "Coiffure · Barbier", coul: "#9a7a12", ini: "AL" },
  presentoir: { titre: "Le Bistrot du Port", sous: "Votre avis compte", coul: "#6d1f2c", ini: "BP" },
};

/* ---------- l'écran du téléphone, dessiné en direct ---------- */
const EL = 660, EH = 1400, POL = '"Bricolage Grotesque","Segoe UI",sans-serif';
export function dessiner(x, cle, banniere, page, doigt) {
  const e = ECRANS[cle], rr = (a, b, w, h, r, f) => { x.beginPath(); x.roundRect(a, b, w, h, r); x.fillStyle = f; x.fill(); };
  const txt = (s, a, b, t, f, g = 500, al = "left") => { x.font = `${g} ${t}px ${POL}`; x.fillStyle = f; x.textAlign = al; x.fillText(s, a, b); };
  const d = x.createLinearGradient(0, 0, EL, EH); d.addColorStop(0, "#20242c"); d.addColorStop(1, "#0d0f13"); x.fillStyle = d; x.fillRect(0, 0, EL, EH);
  txt("10:24", EL / 2, 450, 168, "#fff", 600, "center"); txt("Approchez-moi", EL / 2, 520, 38, "#c9ced8", 450, "center");
  if (banniere > 0) { const y = mix(-190, 96, banniere); rr(28, y, EL - 56, 158, 40, "#f4f5f7"); rr(56, y + 34, 90, 90, 24, "#ff6410"); x.strokeStyle = "#fff"; x.lineWidth = 9; x.lineCap = "round";
    for (const r of [16, 30, 44]) { x.beginPath(); x.arc(76, y + 79, r, -.75, .75); x.stroke(); } txt("Puce NFC détectée", 172, y + 72, 33, "#15171b", 700); txt(cle === "presentoir" ? "Ouvrir la page d'avis" : "Ouvrir shw3d.pro", 172, y + 114, 30, "#5b616b");
    if (doigt > 0) { const k = Math.sin(doigt * Math.PI); x.beginPath(); x.arc(470, y + 92, 34 + doigt * 46, 0, 7); x.fillStyle = `rgba(255,100,16,${.5 * k})`; x.fill(); x.beginPath(); x.arc(470, y + 92, 30, 0, 7); x.fillStyle = `rgba(28,13,4,${.55 * k})`; x.fill(); } }
  if (page > 0) {
    x.save(); x.translate(0, mix(EH, 0, page)); x.fillStyle = "#f4f3f0"; x.fillRect(0, 0, EL, EH);
    if (cle === "presentoir") {
      x.fillStyle = "#fff"; x.fillRect(0, 0, EL, EH); x.beginPath(); x.arc(EL / 2, 235, 74, 0, 7); x.fillStyle = "#eceae6"; x.fill(); txt(e.ini, EL / 2, 258, 62, "#4a4640", 700, "center");
      txt(e.titre, EL / 2, 388, 52, "#1b1b1d", 700, "center"); txt("Votre avis", EL / 2, 440, 34, "#77716a", 450, "center");
      for (let i = 0; i < 5; i++) { x.save(); x.translate(110 + i * 110, 555); x.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 20 : 45, a = -Math.PI / 2 + k * Math.PI / 5; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); x.lineWidth = 6; x.lineJoin = "round"; x.strokeStyle = "#8a847b"; x.stroke(); x.restore(); }
      rr(50, 660, EL - 100, 330, 26, "#f4f2ef"); txt("Racontez en quelques mots", 84, 722, 31, "#77716a"); rr(50, 1030, EL - 100, 104, 52, "#1b1b1d"); txt("Publier", EL / 2, 1096, 38, "#fff", 700, "center");
    } else {
      const g = x.createLinearGradient(0, 0, EL, 380); g.addColorStop(0, e.coul); g.addColorStop(1, "#1d1d1f"); x.fillStyle = g; x.fillRect(0, 0, EL, 360);
      rr(30, 270, EL - 60, 600, 44, "#fff"); x.beginPath(); x.arc(EL / 2, 275, 92, 0, 7); x.fillStyle = "#fff"; x.fill(); x.beginPath(); x.arc(EL / 2, 275, 80, 0, 7); x.fillStyle = e.coul; x.fill(); txt(e.ini, EL / 2, 299, 68, "#fff", 750, "center");
      txt(e.titre, EL / 2, 436, 52, "#1d1d1f", 700, "center"); txt(e.sous, EL / 2, 484, 32, "#6b6b70", 450, "center");
      ["Appeler", "SMS", "E-mail", "Itinéraire"].forEach((s, i) => { const a = 112 + i * 145; x.beginPath(); x.arc(a, 592, 46, 0, 7); x.fillStyle = e.coul + "26"; x.fill(); x.strokeStyle = e.coul; x.lineWidth = 6; x.lineCap = x.lineJoin = "round"; x.beginPath();
        if (i === 0) x.roundRect(a - 13, 570, 26, 44, 6); else if (i === 1) { x.roundRect(a - 22, 572, 44, 32, 10); x.moveTo(a - 8, 605); x.lineTo(a - 12, 616); } else if (i === 2) { x.rect(a - 22, 576, 44, 32); x.moveTo(a - 22, 578); x.lineTo(a, 595); x.lineTo(a + 22, 578); } else { x.arc(a, 585, 15, Math.PI * .85, Math.PI * 2.15); x.lineTo(a, 616); x.closePath(); }
        x.stroke(); txt(s, a, 672, 25, "#6b6b70", 500, "center"); });
      rr(66, 728, EL - 132, 100, 50, e.coul); txt("Ajouter aux contacts", EL / 2, 791, 38, "#fff", 700, "center");
      rr(30, 896, EL - 60, 330, 40, "#fff"); [["Téléphone", e.tel || "06 00 00 00 00"], ["E-mail", "contact@exemple.fr"], ["Horaires", "Du mardi au samedi"]].forEach(([a, b], i) => { txt(a, 72, 950 + i * 104, 25, "#77777c"); txt(b, 72, 986 + i * 104, 33, "#1d1d1f", 550); if (i) { x.fillStyle = "#eee"; x.fillRect(72, 916 + i * 104, EL - 144, 2); } });
    }
    x.restore();
  }
  rr(EL / 2 - 90, 24, 180, 50, 25, "#000"); rr(EL / 2 - 110, EH - 26, 220, 9, 5, page > .5 ? "#1d1d1f" : "#fff");
}

export function telephone() {
  /* le téléphone : 71 × 147 × 8 mm */
  const tel = new T.Group(), dedans = new T.Group(); tel.add(dedans); 
  const coque = new T.Mesh(new T.ExtrudeGeometry(rectangle(69, 145, 10), { depth: 5.4, bevelSize: 1.2, bevelThickness: 1.2, bevelSegments: 6, curveSegments: 20 }), new T.MeshPhysicalMaterial({ color: "#2a2c31", metalness: .85, roughness: .3 })); coque.position.z = -6.7; coque.castShadow = true;
  const ec = document.createElement("canvas"); ec.width = EL; ec.height = EH; const ex = ec.getContext("2d", { willReadFrequently: true }), tex = new T.CanvasTexture(ec); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
  const gv = new T.ShapeGeometry(rectangle(67, 143, 9), 20), uv = gv.attributes.uv, pv = gv.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, pv.getX(i) / 67 + .5, pv.getY(i) / 143 + .5);
  const verre = new T.Mesh(gv, new T.MeshBasicMaterial({ map: tex, toneMapped: false })); verre.position.z = .03;
  const reflet = new T.Mesh(gv, new T.MeshPhysicalMaterial({ color: "#000", transparent: true, opacity: .1, roughness: .06, envMapIntensity: 1 })); reflet.position.z = .1;
  reflet.visible = false; dedans.add(coque, verre, reflet); dedans.traverse((o) => { o.userData.tel = true; });
  return { tel, dedans, coque, ex, tex };
}
