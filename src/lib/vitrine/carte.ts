import { defaultConfig, type NfcConfig } from "@/lib/nfc-catalog";

/** Carte dessinée dans le nouveau configurateur (sessionStorage « shw-commande ») -> réglages de la commande.
 *  Rien n'est cru sur parole : tout ce qui est inconnu garde la valeur du modèle, et la commande est revalidée au serveur. */
export const MODELE: Record<string, string> = { avocat: "avocat", immobilier: "immobilier", tech: "tech", architecte: "architecte", restaurant: "restaurant", coiffure: "coiffure", garage: "mecanique", batiment: "btp", fleuriste: "fleuriste", boutique: "commerce", photo: "photo", sante: "sante", sport: "coach" };
export const COULEUR: Record<string, string> = { bleu: "bleu", beton: "gris-beton", blanc: "blanc", creme: "creme", noir: "noir", anthracite: "gris-anthracite", nuit: "bleu-nuit", sapin: "vert-sapin", terracotta: "terracotta-mat", bordeaux: "bordeaux", or: "or-soie", cuivre: "cuivre-soie", orange: "orange", jaune: "jaune-chantier", corail: "corail", sauge: "vert-sauge", eau: "vert-eau", rouge: "rouge" };
export const POLICE = ["lobster", "pacifico", "righteous", "bebas"];
export const PICTO = ["balance", "maison", "puce", "equerre", "toque", "ciseaux", "garage", "casque", "fleur", "sac", "appareil_photo", "coeur_pouls", "haltere"];

export function carteVersCommande(brut: unknown): { cfg: NfcConfig; quantite: number } | null {
  if (!brut || typeof brut !== "object") return null;
  const e = brut as Record<string, unknown>, modele = typeof e.metier === "string" && Object.hasOwn(MODELE, e.metier) ? MODELE[e.metier] : null;
  if (!modele) return null;
  const d = defaultConfig("carte", modele), texte = (v: unknown, n: number, defaut: string) => (typeof v === "string" ? v.trim().slice(0, n) : defaut);
  const couleur = (v: unknown, defaut: string) => (typeof v === "string" && Object.hasOwn(COULEUR, v) ? COULEUR[v] : defaut), parmi = (v: unknown, l: string[], defaut: string) => (typeof v === "string" && l.includes(v) ? v : defaut);
  return { quantite: Math.min(50, Math.max(1, Math.trunc(Number(e.nb)) || 1)),
    cfg: { ...d, qr: true, nom: texte(e.nom, 40, d.nom) || d.nom, ligne2: texte(e.l2, 48, d.ligne2), ligne3: texte(e.l3, 48, d.ligne3), fond: couleur(e.fond, d.fond), accent: couleur(e.deco, d.accent),
      police: parmi(e.police, POLICE, d.police), picto: parmi(e.picto, PICTO, d.picto), surface: e.carbone === true ? "carbone" : "originale", grattoir: e.grattoir === true, braille: e.braille === true } };
}
