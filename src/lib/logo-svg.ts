import "server-only";
import sharp from "sharp";

export const SVG_MAX = 1_000_000;

/**
 * Fichier envoyé par n'importe qui, jamais gardé ni affiché : il est seulement dessiné en PNG. Mesuré (tests) : le convertisseur
 * n'exécute rien et ne va chercher ni adresse, ni fichier, ni police ; un script ou un foreignObject est ignoré. On ne refuse donc
 * que ce qui donnerait un logo incomplet ou lourd : Illustrator écrit des <!ENTITY> simples et un foreignObject dans presque tous ses fichiers.
 */
export function svgSur(t: string): boolean {
  if (!/<svg[\s>]/i.test(t) || t.includes("\u0000")) return false;
  // entités : seulement de courts textes (pas de fichier extérieur, pas d'entité dans une entité : bombe XML)
  for (const [e] of t.matchAll(/<!ENTITY[^>]*>?/gi)) if (!/^<!ENTITY\s+[\w.-]+\s+(?:"[^"&%]{0,300}"|'[^'&%]{0,300}')\s*>$/i.test(e)) return false;
  // image ou morceau de dessin rangé ailleurs : il manquerait sur la carte (le lien d'une balise <a> ne dessine rien)
  return !/<(?:[\w-]+:)?(?:image|use)\b[^<>]*\bhref\s*=\s*(?!["']\s*(?:#|data:image\/(?:png|jpe?g|gif|webp);))/i.test(t);
}

/** Logo SVG du client -> PNG à fond transparent. Le moteur 3DLAB ne lit que des images : sans cette conversion, une commande
 *  avec un logo SVG n'aurait ni aperçu ni fabrication possible. null : fichier illisible ou vide. */
export async function svgVersPng(data: Buffer): Promise<Buffer | null> {
  if (data.length > SVG_MAX || !svgSur(data.toString("utf8"))) return null;
  try {
    const m = await sharp(data, { limitInputPixels: 40_000_000 }).metadata();
    if (m.format !== "svg" || !m.width || !m.height) return null;
    const densite = Math.min(2400, Math.max(72, (72 * 1600) / Math.max(m.width, m.height)));      // plus grand côté : 1600 px
    const png = await sharp(data, { density: densite, limitInputPixels: 40_000_000 }).resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).ensureAlpha().png().timeout({ seconds: 8 }).toBuffer();
    const { channels } = await sharp(png).stats();
    return channels[3].max > 0 ? png : null;                                                       // rien de visible : refusé
  } catch { return null; }
}
