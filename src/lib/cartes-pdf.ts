import "server-only";
import PDFDocument from "pdfkit";
import QRCode from "qrcode";
import { pdfEnBuffer } from "@/lib/postal-pdf";

const MM = 72 / 25.4;

export type CartePlanche = { code: string; lien: string; libelle: string; codeSecret: string | null; limite: string | null };

/**
 * Planche A4 d'étiquettes (3 x 7 cases de 63,5 x 38 mm) : QR, code court, nom interne
 * et, pour une carte offerte, son code secret et sa date limite. Pour étiqueter les cartes à la main.
 */
export async function plancheCartesPdf(cartes: CartePlanche[]) {
  const W = 210 * MM, H = 297 * MM, cols = 3, rows = 7, cw = 63.5 * MM, ch = 38 * MM;
  const mx = (W - cols * cw) / 2, my = (H - rows * ch) / 2;
  const doc = new PDFDocument({ size: "A4", margin: 0, autoFirstPage: false, info: { Title: "Planche de cartes NFC / QR" } });
  const qrs = await Promise.all(cartes.map((c) => QRCode.toBuffer(c.lien, { type: "png", width: 360, margin: 1, errorCorrectionLevel: "M" })));
  cartes.forEach((c, i) => {
    const k = i % (cols * rows);
    if (k === 0) doc.addPage({ size: "A4", margin: 0 });
    const x = mx + (k % cols) * cw, y = my + Math.floor(k / cols) * ch;
    doc.save().lineWidth(0.2).strokeColor("#bbbbbb").dash(2, { space: 2 }).rect(x, y, cw, ch).stroke().undash().restore();
    const q = 30 * MM;
    doc.image(qrs[i], x + 3 * MM, y + 4 * MM, { width: q, height: q });
    const tx = x + 35 * MM, tw = cw - 37 * MM;
    doc.fillColor("#000").font("Courier-Bold").fontSize(11).text(c.code, tx, y + 5 * MM, { width: tw, lineBreak: false });
    doc.font("Helvetica").fontSize(7).text(c.libelle.slice(0, 70), tx, y + 10 * MM, { width: tw, height: 9 * MM, ellipsis: true });
    if (c.codeSecret) {
      doc.font("Helvetica").fontSize(6).text("Code secret", tx, y + 21 * MM, { width: tw, lineBreak: false });
      doc.font("Courier-Bold").fontSize(10).text(c.codeSecret, tx, y + 24 * MM, { width: tw, lineBreak: false });
      if (c.limite) doc.font("Helvetica").fontSize(6).text(`À réclamer avant le ${c.limite}`, tx, y + 29.5 * MM, { width: tw, lineBreak: false });
    }
    doc.font("Helvetica").fontSize(5.5).fillColor("#555").text(c.lien.replace(/^https?:\/\//, ""), tx, y + 33.5 * MM, { width: tw, lineBreak: false });
  });
  if (!cartes.length) doc.addPage({ size: "A4", margin: 0 });
  return pdfEnBuffer(doc);
}
