import "server-only";
import sharp from "sharp";

export const SVG_MAX = 1_000_000;

/** Fichier envoyé par n'importe qui : rien d'exécutable, rien qui aille chercher un fichier ou une adresse ailleurs, pas d'entités (bombe XML). */
export function svgSur(t: string): boolean {
  if (!/<svg[\s>]/i.test(t) || t.includes("\u0000")) return false;
  if (/<!ENTITY|<script|<foreignObject|<iframe|<\?xml-stylesheet|@import|\son\w+\s*=/i.test(t)) return false;
  // seuls les renvois internes (#id) et les images intégrées sont admis ; le lien d'une balise <a> ne charge rien
  if (/<(?!a[\s>])[^<>]*\bhref\s*=\s*(?!["']\s*(?:#|data:image\/(?:png|jpe?g|gif|webp);))/i.test(t)) return false;
  return !/url\(\s*(?!["']?\s*#|&quot;\s*#)/i.test(t);
}

/** Logo SVG du client -> PNG à fond transparent. Le moteur 3DLAB ne lit que des images : sans cette conversion, une commande
 *  avec un logo SVG n'aurait ni aperçu ni fabrication possible. null : fichier illisible ou vide. */
export async function svgVersPng(data: Buffer): Promise<Buffer | null> {
  if (data.length > SVG_MAX || !svgSur(data.toString("utf8"))) return null;
  try {
    const m = await sharp(data, { limitInputPixels: 40_000_000 }).metadata();
    if (m.format !== "svg" || !m.width || !m.height) return null;
    const densite = Math.min(2400, Math.max(72, (72 * 1600) / Math.max(m.width, m.height)));      // plus grand côté : 1600 px
    const png = await sharp(data, { density: densite, limitInputPixels: 40_000_000 }).resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).ensureAlpha().png().timeout({ seconds: 15 }).toBuffer();
    const { channels } = await sharp(png).stats();
    return channels[3].max > 0 ? png : null;                                                       // rien de visible : refusé
  } catch { return null; }
}
