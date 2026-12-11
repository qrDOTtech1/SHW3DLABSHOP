/**
 * Couleurs de filament PLA proposées au client : ce qu'on trouve sur le marché (Bambu, Creality, eSun, Sunlu,
 * Polymaker…). Tout est affiché disponible : un atelier qui n'a pas la bobine passe la commande au partenaire
 * (répartition 3DLAB) ; les choix des clients sont mesurés côté back-office (demande réelle).
 *
 * `hex` = couleur envoyée au moteur de rendu (pour un multicolore : la teinte dominante) ; `degrade` = aperçu de la
 * pastille dans l'interface ; `supplement` = surcoût par exemplaire (centimes) des filaments spéciaux.
 */
export type Finition = "unie" | "mate" | "soie" | "multicolore" | "paillete";

export const FINITIONS: Record<Finition, { nom: string; supplement: number }> = {
  unie: { nom: "Unies", supplement: 0 },
  mate: { nom: "Mates", supplement: 0 },
  soie: { nom: "Soie & métallisées", supplement: 300 },
  multicolore: { nom: "Multicolores", supplement: 400 },
  paillete: { nom: "Pailletées", supplement: 300 },
};

/** Multicolore : « degrade » (la couleur change le long du fil : arc-en-ciel, aurore…) ou « coextrusion »
 *  (bi / tricolore : chaque côté du fil a sa couleur ; la teinte change selon l'angle de vue). */
export type ModeMulti = "degrade" | "coextrusion";
export type Couleur = { id: string; nom: string; hex: string; finition: Finition; degrade?: string[]; mode?: ModeMulti };

const c = (id: string, nom: string, hex: string, finition: Finition, degrade?: string[], mode?: ModeMulti): Couleur =>
  ({ id, nom, hex, finition, degrade, mode });

export const COULEURS: Couleur[] = [
  // unies (dont toutes les couleurs des modèles du moteur, au même code)
  c("blanc", "Blanc", "#f4f2ee", "unie"), c("blanc-pur", "Blanc pur", "#ffffff", "unie"), c("creme", "Crème", "#efe6d2", "unie"),
  c("beige", "Beige", "#e0cda9", "unie"), c("gris-clair", "Gris clair", "#c8c9cb", "unie"), c("gris-beton", "Gris béton", "#b8b5ae", "unie"),
  c("gris", "Gris", "#8a8d91", "unie"), c("gris-anthracite", "Gris anthracite", "#3a3d42", "unie"), c("noir", "Noir", "#1d1d1f", "unie"),
  c("rouge", "Rouge", "#d7263d", "unie"), c("rouge-vif", "Rouge vif", "#e10600", "unie"), c("bordeaux", "Bordeaux", "#6d1f2c", "unie"),
  c("corail", "Corail", "#ff6f61", "unie"), c("rose", "Rose", "#f28cb1", "unie"), c("rose-pastel", "Rose pastel", "#f6c9d6", "unie"),
  c("orange-shw", "Orange SHWork", "#ff6410", "unie"), c("orange", "Orange", "#f26b1d", "unie"), c("jaune", "Jaune", "#ffd23f", "unie"),
  c("jaune-chantier", "Jaune chantier", "#f5c400", "unie"), c("vert-clair", "Vert pomme", "#7bc043", "unie"), c("vert", "Vert", "#2ba84a", "unie"),
  c("vert-sapin", "Vert sapin", "#1f5f3f", "unie"), c("vert-eau", "Vert d'eau", "#4fa89a", "unie"), c("vert-sauge", "Vert sauge", "#7d9a6f", "unie"),
  c("turquoise", "Turquoise", "#00b4b0", "unie"), c("cyan", "Cyan", "#00a6d6", "unie"), c("bleu-ciel", "Bleu ciel", "#8ecae6", "unie"),
  c("bleu", "Bleu", "#1f6feb", "unie"), c("bleu-roi", "Bleu roi", "#2541b2", "unie"), c("bleu-nuit", "Bleu nuit", "#1f2a44", "unie"),
  c("violet", "Violet", "#6b3fa0", "unie"), c("lavande", "Lavande", "#b39ddb", "unie"), c("marron", "Marron", "#6b4226", "unie"),
  c("bois", "Effet bois", "#a47551", "unie"),
  // mates
  c("noir-mat", "Noir mat", "#232325", "mate"), c("blanc-mat", "Blanc mat", "#ecebe6", "mate"), c("gris-mat", "Gris mat", "#7d7f82", "mate"),
  c("marine-mat", "Bleu marine mat", "#243b5a", "mate"), c("olive-mat", "Vert olive mat", "#6b7a3a", "mate"),
  c("terracotta-mat", "Terracotta mat", "#c0603a", "mate"), c("sable-mat", "Sable mat", "#d8c3a0", "mate"),
  c("rose-mat", "Vieux rose mat", "#c98f8f", "mate"),
  // soie & métallisées
  c("or-soie", "Or soie", "#c9a227", "soie", ["#f3d77a", "#c9a227", "#8a6b12"]),
  c("argent-soie", "Argent soie", "#c0c0c8", "soie", ["#f2f2f5", "#b8b8c2", "#7c7c86"]),
  c("cuivre-soie", "Cuivre soie", "#b87333", "soie", ["#e8a66a", "#b87333", "#6e3f17"]),
  c("bronze-soie", "Bronze soie", "#8c6a3d", "soie", ["#c49a5f", "#8c6a3d", "#4f3a1f"]),
  c("or-rose", "Or rose", "#d4a59a", "soie", ["#f3d2c8", "#d4a59a", "#9c6b60"]),
  c("bleu-metal", "Bleu métallisé", "#3a6ea5", "soie", ["#7fb0e0", "#3a6ea5", "#1c3a5e"]),
  c("vert-metal", "Vert métallisé", "#2e7d5b", "soie", ["#69c29a", "#2e7d5b", "#164431"]),
  c("rouge-metal", "Rouge métallisé", "#a4161a", "soie", ["#e05b5e", "#a4161a", "#5c0b0d"]),
  c("violet-metal", "Violet métallisé", "#6a3d9a", "soie", ["#a77fd6", "#6a3d9a", "#3a1f57"]),
  c("noir-soie", "Noir soie", "#2a2a2e", "soie", ["#5a5a62", "#2a2a2e", "#0d0d0f"]),
  // multicolores : dégradés (la couleur change le long du fil)
  c("arc-en-ciel", "Arc-en-ciel soie", "#e0569a", "multicolore", ["#ff4d4d", "#ffb84d", "#f7f34d", "#4dd96b", "#4da6ff", "#a64dff"], "degrade"),
  c("aurore", "Aurore (rose / bleu / vert)", "#8a7bd6", "multicolore", ["#ff7eb3", "#7f9cf5", "#4fd1c5"], "degrade"),
  c("galaxie", "Galaxie (dégradé nuit)", "#2b1f4f", "multicolore", ["#0b0f2e", "#4b2c7a", "#1f6feb"], "degrade"),
  c("coucher-soleil", "Coucher de soleil", "#f2784b", "multicolore", ["#ffcf56", "#f2784b", "#c2185b"], "degrade"),
  c("ocean", "Océan", "#1f8fb3", "multicolore", ["#a8e6f0", "#1f8fb3", "#1f2a6b"], "degrade"),
  c("foret", "Forêt", "#3f7d3a", "multicolore", ["#c5e384", "#3f7d3a", "#1f3b24"], "degrade"),
  // multicolores : bi / tricolores coextrudés (soie bi-ton, la teinte change avec l'angle)
  c("or-argent", "Bicolore or / argent", "#c9a227", "multicolore", ["#d4af37", "#c0c0c8"], "coextrusion"),
  c("or-cuivre", "Bicolore or / cuivre", "#c08a3e", "multicolore", ["#d4af37", "#b87333"], "coextrusion"),
  c("rouge-or", "Bicolore rouge / or", "#b8372d", "multicolore", ["#c0392b", "#d4af37"], "coextrusion"),
  c("noir-or", "Bicolore noir / or", "#5a4a1e", "multicolore", ["#1d1d1f", "#d4af37"], "coextrusion"),
  c("bleu-violet", "Bicolore bleu / violet", "#4a54c9", "multicolore", ["#2f80ed", "#8e44ad"], "coextrusion"),
  c("vert-bleu", "Bicolore vert / bleu", "#1f8f8a", "multicolore", ["#27ae60", "#2f80ed"], "coextrusion"),
  c("rouge-bleu", "Bicolore rouge / bleu", "#7a2f6e", "multicolore", ["#d62828", "#1f6feb"], "coextrusion"),
  c("rose-blanc", "Bicolore rose / blanc", "#f0a7c2", "multicolore", ["#f28cb1", "#f4f2ee"], "coextrusion"),
  c("cameleon", "Caméléon violet / vert", "#5f6f7a", "multicolore", ["#6a3d9a", "#2e7d5b"], "coextrusion"),
  c("or-argent-cuivre", "Tricolore or / argent / cuivre", "#c9a227", "multicolore", ["#d4af37", "#c0c0c8", "#b87333"], "coextrusion"),
  c("rouge-bleu-vert", "Tricolore rouge / bleu / vert", "#5a5a5a", "multicolore", ["#d62828", "#1f6feb", "#27ae60"], "coextrusion"),
  c("bleu-blanc-rouge", "Tricolore bleu / blanc / rouge", "#8a8aa8", "multicolore", ["#1f3fa8", "#f4f2ee", "#d62828"], "coextrusion"),
  // pailletées
  c("noir-paillete", "Noir pailleté", "#1d1d22", "paillete", ["#1d1d22", "#3a3a46", "#1d1d22"]),
  c("bleu-paillete", "Bleu nuit pailleté", "#1c2550", "paillete", ["#1c2550", "#36468f", "#1c2550"]),
  c("marbre", "Marbre", "#e6e4de", "paillete", ["#f1efe9", "#c9c6bf", "#f1efe9"]),
  c("granit", "Granit", "#6f6e6b", "paillete", ["#8a8986", "#4f4e4b", "#8a8986"]),
];

const PAR_ID = new Map(COULEURS.map((x) => [x.id, x]));

export function couleurParId(id: string): Couleur | undefined {
  return PAR_ID.get(id);
}

function rgb(h: string) {
  const s = h.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16));
}

/** Couleur de la palette la plus proche d'un code (les couleurs des modèles du moteur y sont à l'identique). */
export function couleurProche(hex: string): Couleur {
  const [r, g, b] = rgb(hex);
  let best = COULEURS[0], d = Infinity;
  for (const x of COULEURS) {
    if (x.finition === "multicolore") continue;
    const [r2, g2, b2] = rgb(x.hex);
    const dd = (r - r2) ** 2 + (g - g2) ** 2 + (b - b2) ** 2;
    if (dd < d) { d = dd; best = x; }
  }
  return best;
}

/** Fond CSS d'une pastille de couleur (dégradé pour les soies, multicolores et pailletées). */
export function pastilleCss(x: Couleur): string {
  if (!x.degrade) return x.hex;
  if (x.finition === "multicolore" && x.mode === "coextrusion") {      // bi / tricolore : parts nettes
    const n = x.degrade.length;
    return `conic-gradient(${x.degrade.map((c, i) => `${c} ${(i * 360) / n}deg ${((i + 1) * 360) / n}deg`).join(", ")})`;
  }
  return x.finition === "multicolore"
    ? `linear-gradient(135deg, ${x.degrade.join(", ")})`
    : x.finition === "paillete"
      ? `radial-gradient(circle at 30% 30%, #ffffff55 0 2px, transparent 3px), radial-gradient(circle at 70% 60%, #ffffff44 0 1.5px, transparent 2.5px), linear-gradient(135deg, ${x.degrade.join(", ")})`
      : `linear-gradient(135deg, ${x.degrade.join(", ")})`;
}

/** Surcoût par exemplaire : le plus élevé des deux filaments choisis. */
export function supplementCouleurs(fondId: string, accentId: string): number {
  const f = couleurParId(fondId), a = couleurParId(accentId);
  return Math.max(f ? FINITIONS[f.finition].supplement : 0, a ? FINITIONS[a.finition].supplement : 0);
}
