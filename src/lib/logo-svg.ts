import "server-only";
import sharp from "sharp";

/** Logo SVG du client -> PNG à fond transparent. Le moteur 3DLAB ne lit que des images : sans cette conversion, une commande
 *  avec un logo SVG n'aurait ni aperçu ni fabrication possible. null : fichier illisible ou vide. */
export async function svgVersPng(data: Buffer): Promise<Buffer | null> {
  try {
    const m = await sharp(data, { limitInputPixels: 40_000_000 }).metadata();
    if (m.format !== "svg" || !m.width || !m.height) return null;
    const densite = Math.min(2400, Math.max(72, (72 * 1600) / Math.max(m.width, m.height)));      // plus grand côté : 1600 px
    const png = await sharp(data, { density: densite, limitInputPixels: 40_000_000 }).resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).ensureAlpha().png().timeout({ seconds: 8 }).toBuffer();   // fichier envoyé par n'importe qui : jamais plus de 8 s
    const { channels } = await sharp(png).stats();
    return channels[3].max > 0 ? png : null;                                                       // rien de visible : refusé
  } catch { return null; }
}
