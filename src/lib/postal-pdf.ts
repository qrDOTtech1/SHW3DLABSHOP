import "server-only";
import path from "node:path";
import fs from "node:fs";
import PDFDocument from "pdfkit";
import { texteMot, type Responsable } from "@/lib/postal";

const MM = 72 / 25.4;
const logo = (f: string) => { const p = path.join(process.cwd(), "public", "brand", "postal", f); return fs.existsSync(p) ? p : null; };

export function pdfEnBuffer(doc: PDFKit.PDFDocument): Promise<Buffer> {
  const chunks: Buffer[] = [];
  return new Promise((resolve, reject) => {
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    doc.end();
  });
}

/** pdfkit place le texte par le haut : on écrit à la ligne de base, comme reportlab (y compté depuis le bas). */
function ecrire(doc: PDFKit.PDFDocument, H: number, x: number, yBas: number, t: string, font: string, size: number) {
  doc.font(font).fontSize(size).text(t, x, H - yBas, { lineBreak: false, baseline: "alphabetic" });
}

function couper(doc: PDFKit.PDFDocument, t: string, max: number, font: string, size: number): string[] {
  doc.font(font).fontSize(size);
  const out: string[] = []; let cur = "";
  for (const w of t.split(/[ \t\n]+/).filter(Boolean)) {
    const test = cur ? `${cur} ${w}` : w;
    if (doc.widthOfString(test) <= max || !cur) cur = test; else { out.push(cur); cur = w; }
  }
  if (cur) out.push(cur);
  return out;
}

export type ProspectPdf = { entreprise: string; adresse: string; codePostal: string; ville: string; metier: string; jeton: string; code: string | null; logo: { mime: string; data: Buffer } | null };

/** Étiquettes 80 x 50 mm (imprimante thermique), une par page. */
export function etiquettesPdf(ps: ProspectPdf[]) {
  const W = 80 * MM, H = 50 * MM;
  const doc = new PDFDocument({ size: [W, H], margin: 0, autoFirstPage: false });
  const l = logo("logo_shw3d_thermique.png");
  for (const r of ps) {
    doc.addPage({ size: [W, H], margin: 0 });
    if (l) doc.image(l, 3 * MM, 3 * MM, { fit: [26 * MM, 8 * MM] });
    else ecrire(doc, H, 3 * MM, H - 11 * MM, "SHW3D", "Helvetica-Bold", 14);
    ecrire(doc, H, 3 * MM, H - 15 * MM, "shw3d.pro", "Helvetica", 7);
    doc.lineWidth(0.3).moveTo(32 * MM, H - 4 * MM).lineTo(32 * MM, 4 * MM).stroke();
    const x = 35 * MM;
    ecrire(doc, H, x, H - 8 * MM, r.entreprise.slice(0, 30), "Helvetica-Bold", 10);
    ecrire(doc, H, x, H - 14 * MM, r.adresse.slice(0, 32), "Helvetica", 10);
    ecrire(doc, H, x, H - 19 * MM, `${r.codePostal} ${r.ville}`.slice(0, 32), "Helvetica", 10);
    ecrire(doc, H, x, 5 * MM, "FRANCE", "Helvetica-Bold", 9);
  }
  if (!ps.length) doc.addPage({ size: [W, H], margin: 0 });
  return pdfEnBuffer(doc);
}

function lignesCoupe(doc: PDFKit.PDFDocument, W: number, H: number) {
  doc.save().dash(3, { space: 3 }).lineWidth(0.3).moveTo(W / 2, 0).lineTo(W / 2, H).moveTo(0, H / 2).lineTo(W, H / 2).stroke().undash().restore();
}

/** Mots A6, 4 par A4, avec pointillés de coupe. Logo du prospect (15 x 15 mm, coin bas droit) seulement si `avecLogo`. */
export function motsPdf(ps: ProspectPdf[], responsable: Responsable, avecLogo: boolean) {
  const doc = new PDFDocument({ size: "A4", margin: 0, autoFirstPage: false });
  const W = 210 * MM, H = 297 * MM, LA6 = W / 2, HA6 = H / 2, M = 8 * MM;
  const l = logo("logo_shw3d.png");
  ps.forEach((p, i) => {
    const pos = i % 4;
    if (pos === 0) { if (i > 0) lignesCoupe(doc, W, H); doc.addPage({ size: "A4", margin: 0 }); }
    const x0 = (pos % 2) * LA6, y0 = H - (Math.floor(pos / 2) + 1) * HA6; // origine en bas à gauche (repère reportlab)
    const x = x0 + M, max = LA6 - 2 * M;
    let y = y0 + HA6 - M;
    if (l) doc.image(l, x0 + LA6 - M - 20 * MM, H - y, { fit: [20 * MM, 8 * MM] });
    y -= 10 * MM;
    ecrire(doc, H, x, y, p.entreprise.slice(0, 40), "Helvetica-Bold", 11);
    y -= 7 * MM;
    const t = texteMot({ responsable, metier: p.metier, ville: p.ville, code: p.code, jeton: p.jeton });
    const para = (lst: string[]) => { for (const s of lst) { if (!s) { y -= 3 * MM; continue; } for (const ln of couper(doc, s, max, "Helvetica", 9)) { ecrire(doc, H, x, y, ln, "Helvetica", 9); y -= 4.2 * MM; } } };
    para(t.avant);
    y -= 2 * MM;
    if (t.code) {
      ecrire(doc, H, x, y, t.code, "Helvetica-Bold", 10); y -= 4.5 * MM;
      for (const ln of couper(doc, t.aide, max, "Helvetica", 7)) { ecrire(doc, H, x, y, ln, "Helvetica", 7); y -= 3.3 * MM; }
      y -= 2.5 * MM;
    }
    para(t.apres);
    y -= 2 * MM;
    const maxRgpd = avecLogo && p.logo ? max - 17 * MM : max;
    for (const ln of couper(doc, t.rgpd, maxRgpd, "Helvetica-Oblique", 6.5)) { ecrire(doc, H, x, y, ln, "Helvetica-Oblique", 6.5); y -= 3.5 * MM; }
    if (avecLogo && p.logo && ["image/png", "image/jpeg"].includes(p.logo.mime)) { // pdfkit ne lit pas le WebP
      try { doc.image(p.logo.data, x0 + LA6 - M - 15 * MM, H - (y0 + M + 15 * MM), { fit: [15 * MM, 15 * MM] }); }
      catch { /* image illisible : le mot reste sans logo */ }
    }
  });
  if (!ps.length) doc.addPage({ size: "A4", margin: 0 });
  lignesCoupe(doc, W, H);
  return pdfEnBuffer(doc);
}

/** Gabarit A4 : 4 A6 en pointillés, 2 fentes de 70 mm espacées de 50 mm, pliure centrale. */
export function gabaritPdf() {
  const doc = new PDFDocument({ size: "A4", margin: 0 });
  const W = 210 * MM, H = 297 * MM, LA6 = 105 * MM, HA6 = 148.5 * MM, F = 70 * MM, E = 50 * MM;
  for (let col = 0; col < 2; col++) for (let row = 0; row < 2; row++) {
    const x0 = col * LA6, yTop = row * HA6;
    doc.save().dash(1, { space: 2 }).lineWidth(0.3).rect(x0, yTop, LA6, HA6).stroke().undash().restore();
    const cx = x0 + LA6 / 2, cy = yTop + HA6 / 2;
    for (const yy of [cy - E / 2, cy + E / 2]) {
      doc.lineWidth(1).moveTo(cx - F / 2, yy).lineTo(cx + F / 2, yy).stroke();
      doc.font("Helvetica").fontSize(7).text("FENTE", cx + F / 2 + 2 * MM, yy - 3, { lineBreak: false });
    }
  }
  doc.save().dash(5, { space: 5 }).lineWidth(0.5).moveTo(W / 2, 0).lineTo(W / 2, H).moveTo(0, H / 2).lineTo(W, H / 2).stroke().undash().restore();
  ecrire(doc, H, 5 * MM, 5 * MM, "GABARIT SHW3D - coupe aux pointillés, cutter sur les 2 traits pleins", "Helvetica-Bold", 10);
  return pdfEnBuffer(doc);
}

/** Feuille de tournée A4 : arrêts dans l'ordre, case à cocher, entreprise, adresse. */
export function itinerairePdf(titre: string, sousTitre: string, arrets: { entreprise: string; adresse: string; cumul: string; resultat?: string }[], legende?: string) {
  const doc = new PDFDocument({ size: "A4", margin: 40 });
  doc.font("Helvetica-Bold").fontSize(14).text(titre);
  doc.font("Helvetica").fontSize(9).fillColor("#555").text(sousTitre).fillColor("#000");
  if (legende) doc.font("Helvetica-Bold").fontSize(9).text(legende);
  doc.moveDown(0.8);
  arrets.forEach((a, i) => {
    if (doc.y > 780) doc.addPage();
    const y = doc.y;
    doc.lineWidth(0.8).rect(40, y, 10, 10).stroke();
    if (a.resultat) doc.font("Helvetica-Bold").fontSize(8).text(a.resultat, 40, y + 1.5, { width: 10, align: "center", lineBreak: false });
    doc.font("Helvetica-Bold").fontSize(10).text(`${i + 1}. ${a.entreprise}`, 58, y, { width: 400 });
    doc.font("Helvetica").fontSize(9).text(a.adresse, 58, doc.y, { width: 400 });
    doc.fontSize(8).fillColor("#555").text(a.cumul, 470, y, { width: 85, align: "right" }).fillColor("#000");
    doc.y = Math.max(doc.y, y + 26);
    doc.x = 40;
  });
  return pdfEnBuffer(doc);
}
