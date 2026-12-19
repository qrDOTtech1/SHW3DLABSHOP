import LARGEURS from "@/lib/nfc-largeurs.json";      // largeur réelle de chaque lettre : tools/exporter_catalogue_moteur.py
import PLACES from "@/lib/nfc-places.json";          // place mesurée sur le moteur 3DLAB, contrôlée par tools/verifier_textes_moteur.py

/** Les textes tiennent-ils ? Règle calée sur le vrai moteur : un texte accepté ici doit toujours se fabriquer (tests/fabrication.test.ts et
 *  tools/verifier_textes_moteur.py). Un refus de trop est possible sur un texte très juste, jamais l'inverse. */
const L = LARGEURS as { lettres: string; largeurs: Record<string, number[]> };
const RANG = new Map([...L.lettres].map((c, i) => [c, i]));

/** Largeur imprimée (mm) d'un texte dont les capitales font « cap » mm ; null si la police ne sait pas dessiner une lettre. */
export function largeurTexte(texte: string, police: string, cap: number): number | null {
  const l = L.largeurs[police] ?? L.largeurs.verdana_gras;
  let n = 0, total = 0;
  for (const c of texte) {
    const v = l[RANG.get(c) ?? -1];
    if (!v) return null;
    total += v; n++;
  }
  return n ? (total * cap) / 1000 + (n - 1) * (0.05 + 0.05 * cap) : 0;
}
/** Première lettre que la police ne sait pas dessiner (émoji, alphabet absent). */
export function lettreInconnue(texte: string, police: string): string | null {
  const l = L.largeurs[police] ?? L.largeurs.verdana_gras;
  for (const c of texte) if (!l[RANG.get(c) ?? -1]) return c;
  return null;
}

/** Place (mm) du nom et des lignes 2 et 3, mesurée sur le moteur : les deux peuvent être au maximum ensemble. */
export type Place = { nom: number; lignes: number; ligne2?: number; ligne3?: number };   // ligne2 / ligne3 : Bi Tag, ligne 2 longue si la 3 est courte
export function place(classe: string): Place | null {      // null : combinaison non mesurée, chaque option compte alors séparément
  return (PLACES as Record<string, Place>)[classe] ?? null;
}
