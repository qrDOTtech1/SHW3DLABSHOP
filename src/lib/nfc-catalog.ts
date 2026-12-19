import { z } from "zod";
import MOTEUR from "@/lib/nfc-moteur.json";            // exporté du moteur 3DLAB : tools/exporter_catalogue_moteur.py
import NOMS_CLES from "@/lib/nfc-noms-cles.json";
import { COULEURS, couleurParId, couleurProche, supplementCouleurs, type Couleur } from "@/lib/nfc-couleurs";
import { contactSchema, profilSchema, type Profil } from "@/lib/contact";

/**
 * Configurateur de cartes / porte-clés / porte-cartes NFC (ou QR seul). Tout vient du moteur SHW 3DLAB :
 * modèles, polices vendables, pictogrammes, formats, formes, pastilles, règles de lisibilité.
 * `toEngineSettings()` produit les réglages que 3DLAB relit tels quels (atelier/boutique/shw3d.py).
 */

export type NfcObjet = "carte" | "porte_cle" | "support" | "presentoir" | "souvenir";
export const OBJETS: Record<NfcObjet, string> = { carte: "Carte de visite", porte_cle: "Porte-clé", support: "Support de cartes", presentoir: "Présentoir avis", souvenir: "Carte souvenir" };

type DefautObjet = { police: string; logo: string | null; picto: string; forme: string | null; texte_face: string | null;
  texte_lignes: number | null; largeur: number | null; hauteur: number | null; nom_exemple?: string;
  couleurs?: "une" | "hauteur" | "details" | null; qr_tient?: boolean };
export type Modele = { nom: string; idee: string; couleurs: [string, string][]; exemple: { nom: string; ligne2: string; ligne3: string } }
  & Record<NfcObjet, DefautObjet>;

const M = MOTEUR as unknown as {
  polices: Record<string, { nom: string; largeur: number }>;
  pictos: Record<string, string>;
  modeles: Record<string, Modele>;
  formats: Record<string, { nom: string; largeur: number; hauteur: number; coins: number }>;
  formes: Record<string, { nom: string; largeur: number; hauteur: number; anneau: string; anneau_type: string }>;
  pastilles: Record<string, { nom: string; forme: "rond" | "carre"; taille: number; epaisseur: number }>;
  regles: { CAP_NOM_MIN: number; CAP_MIN: number; POLICE_MIN: Record<string, number> };
  plaques: Record<string, { nom: string; largeur: number; hauteur: number }>;
  variantes: Record<string, { nom: string; phrase: string; etoiles: boolean }>;
  souvenirs: Record<string, { nom: string; idee: string; couleurs: [string, string][]; exemple: Modele["exemple"]; champs: string[];
    police: string; police2: string; largeur: number; hauteur: number; largeur_texte: number }>;
};

/** Carte souvenir (particuliers). Ses modèles sont rangés avec les autres sous « souvenir_<clé> », mais non énumérables :
 *  les listes de modèles métier (cartes, porte-clés...) ne les montrent pas ; voir modelesDe(). */
export const SOUVENIRS = M.souvenirs;
for (const [k, s] of Object.entries(SOUVENIRS)) {
  Object.defineProperty(M.modeles, `souvenir_${k}`, { enumerable: false, value: { nom: s.nom, idee: s.idee, couleurs: s.couleurs, exemple: s.exemple,
    souvenir: { police: s.police, police2: s.police2, logo: null, picto: "", forme: null, texte_face: "recto", texte_lignes: 3,
      largeur: s.largeur, hauteur: s.hauteur, couleurs: "hauteur" } } });
}
export const cleSouvenir = (modele: string) => modele.replace(/^souvenir_/, "");
/** Un modèle ne va qu'avec son objet (une requête fabriquée à la main pourrait les mélanger). */
export function modeleCompatible(objet: NfcObjet, modele: string): boolean {
  return (objet === "souvenir") === modele.startsWith("souvenir_");
}

export const MODELES = M.modeles;
export const POLICES = M.polices;
export const PICTOS: Record<string, string> = { aucun: "Aucun", monogramme: "Initiales", ...M.pictos };
export const FORMATS = M.formats;
export const FORMES = M.formes;
export const PASTILLES = M.pastilles;
export const RULES = M.regles;
/** Présentoir avis : plaques (A6, carré) et variantes (avis Google, Instagram, rendez-vous, Wi-Fi), du moteur. */
export const PLAQUES = M.plaques;
export const VARIANTES = M.variantes;
export const APPEL_PRESENTOIR = "Approchez votre téléphone";

/** Catégorie de produit de la boutique -> objet du moteur. */
export function objetOf(category: string): NfcObjet | null {
  return category === "nfc" ? "carte" : category === "keychain" ? "porte_cle" : category === "card_holder" ? "support"
    : category === "presentoir" ? "presentoir" : category === "souvenir" ? "souvenir" : null;
}

/* ───────────── configuration (stockée sur la commande) ───────────── */

export const nfcConfigSchema = z.object({
  objet: z.enum(["carte", "porte_cle", "support", "presentoir", "souvenir"]),
  modele: z.string().refine((k) => k in MODELES, "Modèle inconnu"),
  nom: z.string().trim().min(1, "Indiquez le nom à imprimer").max(40),
  ligne2: z.string().trim().max(48).default(""),
  ligne3: z.string().trim().max(48).default(""),
  lien: z.string().trim().max(300).default(""),
  police: z.string().refine((k) => k in POLICES, "Police inconnue"),
  picto: z.string().refine((k) => k in PICTOS, "Pictogramme inconnu"),
  format: z.string().refine((k) => k in FORMATS, "Format inconnu").default("eu"),
  forme: z.string().refine((k) => k in FORMES, "Forme inconnue").default("capsule"),
  pastille: z.string().refine((k) => k in PASTILLES, "Pastille inconnue").default("rond25"),
  // présentoir avis : plaque, variante (phrase et étoiles), étoiles, phrase sous le symbole sans contact
  plaque: z.string().refine((k) => k in PLAQUES, "Plaque inconnue").default("a6"),
  variante: z.string().refine((k) => k in VARIANTES, "Variante inconnue").default("avis"),
  etoiles: z.boolean().default(true),
  appel: z.string().trim().max(40).default(APPEL_PRESENTOIR),
  qr: z.boolean().default(false),
  fond: z.string().refine((k) => Boolean(couleurParId(k)), "Couleur inconnue"),
  accent: z.string().refine((k) => Boolean(couleurParId(k)), "Couleur inconnue"),
  sansNfc: z.boolean().default(false),
  // gamme Bi Tag : 2 puces, un lien par face (recto = lien principal / carte de contact, verso = lienVerso)
  biTag: z.boolean().default(false),
  lienVerso: z.string().trim().max(300).default(""),
  appelRecto: z.string().trim().max(40).default("Mon contact"),
  appelVerso: z.string().trim().max(40).default("Laissez un avis"),
  outil: z.enum(["aucun", "aimant", "peigne", "regle", "jauge", "pied", "denudeur"]).default("aucun"),
  grattoir: z.boolean().default(false),          // bord long biseauté gratte-givre   // imposé par le produit
  braille: z.boolean().default(false),
  brailleTexte: z.string().trim().max(30).default(""),
  lumiere: z.enum(["aucune", "fine", "ajouree"]).default("aucune"),
  // surface : originale (relief du modèle), lisse (tout gravé, carte plate), carbone (recto contre plateau carbone)
  surface: z.enum(["originale", "lisse", "carbone"]).default("originale"),
  unicolore: z.boolean().default(false),               // produit « 1 couleur » : le décor prend la couleur du fond
  noms: z.array(z.string().trim().min(1).max(40)).max(50).default([]),   // équipe : un nom par exemplaire
  logoId: z.string().uuid().optional(),                // logo du client (carte Pro), fichier envoyé à /api/upload
  logoMethode: z.enum(["auto", "seuil", "transparence", "couleurs", "silhouette", "traits"]).default("auto"),
  logoInverse: z.boolean().default(false),
  // ce qui s'ouvre au scan : carte de contact numérique (défaut) ou lien
  contact: contactSchema.default({ mode: "carte", profil: {} }),
});

/** Méthodes de vectorisation du moteur 3DLAB (atelier/noyau/image2d.py), expliquées au client. */
export const METHODES_LOGO = {
  auto: { nom: "Automatique", aide: "Le moteur choisit la méthode adaptée à votre image." },
  transparence: { nom: "Détourage", aide: "Pour un PNG au fond transparent : on garde exactement la forme détourée." },
  couleurs: { nom: "Couleurs", aide: "Pour un logo en couleur sur un fond uni : on sépare le logo du fond." },
  seuil: { nom: "Noir et blanc", aide: "Pour un logo sombre sur fond clair (ou l'inverse) : le plus net sur un logo simple." },
  silhouette: { nom: "Silhouette", aide: "Garde tout ce qui n'est pas la couleur du fond, même les teintes claires." },
  traits: { nom: "Traits fins", aide: "Pour un dessin, une signature ou une photo de croquis avec un éclairage inégal." },
} as const;
export type NfcConfig = z.infer<typeof nfcConfigSchema>;

function pictoDuModele(d: DefautObjet): string {
  if (d.logo === "monogramme") return "monogramme";
  return d.logo === "picto" && d.picto && d.picto in PICTOS ? d.picto : "aucun";
}

/** Nom d'exemple : court pour un porte-clé (petite surface). Source partagée avec le script de photos. */
export function nomExemple(objet: NfcObjet, modeleKey: string): string {
  const nom = MODELES[modeleKey].exemple.nom;
  if (objet === "presentoir") return MODELES[modeleKey].presentoir?.nom_exemple || nom;   // un établissement
  return objet === "porte_cle" ? (NOMS_CLES as Record<string, string>)[modeleKey] ?? nom : nom;
}

export function defaultConfig(objet: NfcObjet, modeleKey = objet === "souvenir" ? "souvenir_chanson" : "mecanique", sansNfc = false): NfcConfig {
  if (!modeleCompatible(objet, modeleKey)) modeleKey = objet === "souvenir" ? "souvenir_chanson" : "mecanique";
  const m = MODELES[modeleKey], d = m[objet], pres = objet === "presentoir", souv = objet === "souvenir";
  return {
    objet, modele: modeleKey, nom: nomExemple(objet, modeleKey), ligne2: pres ? VARIANTES.avis.phrase : m.exemple.ligne2,
    ligne3: pres ? "" : m.exemple.ligne3, plaque: "a6", variante: "avis", etoiles: true, appel: APPEL_PRESENTOIR,
    lien: "https://shw3d.pro", police: d.police in POLICES ? d.police : "segoe_gras", picto: pictoDuModele(d),
    format: "eu", forme: d.forme && d.forme in FORMES ? d.forme : "capsule", pastille: "rond25", qr: sansNfc || pres || souv,
    fond: couleurProche(m.couleurs[0][1]).id, accent: couleurProche(m.couleurs[1][1]).id, sansNfc,
    surface: "originale", unicolore: false, noms: [], logoMethode: "auto", logoInverse: false,
    biTag: false, lienVerso: "", appelRecto: "Mon contact", appelVerso: "Laissez un avis",
    outil: "aucun", grattoir: false, braille: false, brailleTexte: "", lumiere: "aucune",
    contact: { mode: pres || souv ? "lien" : "carte", profil: profilSchema.parse({}) },   // présentoir : la page d'avis
    ...(pres || souv ? { lien: "" } : {}),
  };
}

/** Présentoir : nouvelle variante -> sa phrase (si le client ne l'a pas réécrite) et ses étoiles. */
export function applyVariante(cfg: NfcConfig, variante: string): NfcConfig {
  const avant = VARIANTES[cfg.variante], v = VARIANTES[variante];
  return { ...cfg, variante, etoiles: v.etoiles, ligne2: !cfg.ligne2 || cfg.ligne2 === avant?.phrase ? v.phrase : cfg.ligne2 };
}

/** Nouveau modèle : son design (police, picto, forme, couleurs) ; l'identité saisie par le client est gardée. */
export function applyModele(cfg: NfcConfig, modeleKey: string): NfcConfig {
  if (!modeleCompatible(cfg.objet, modeleKey)) return cfg;
  const prev = MODELES[cfg.modele], m = MODELES[modeleKey];
  const untouched = cfg.objet === "presentoir" ? cfg.nom === nomExemple(cfg.objet, cfg.modele)
    : cfg.nom === nomExemple(cfg.objet, cfg.modele) && cfg.ligne2 === prev.exemple.ligne2 && cfg.ligne3 === prev.exemple.ligne3;
  const d = defaultConfig(cfg.objet, modeleKey, cfg.sansNfc);
  return {
    ...cfg, modele: modeleKey, police: d.police, picto: d.picto, forme: d.forme, fond: d.fond, accent: d.accent,
    ...(untouched ? (cfg.objet === "presentoir" ? { nom: d.nom } : { nom: d.nom, ligne2: d.ligne2, ligne3: d.ligne3 }) : {}),
  };
}

export function couleurs(cfg: NfcConfig): { fond: Couleur; accent: Couleur } {
  const fond = couleurParId(cfg.fond) ?? COULEURS[0];
  return { fond, accent: cfg.unicolore ? fond : couleurParId(cfg.accent) ?? COULEURS[8] };
}

export const SURFACES = {
  originale: { nom: "Originale", detail: "Le relief du modèle : textes et décor en volume." },
  lisse: { nom: "Gravée deux couleurs", detail: "Carte plate, tout gravé : le texte apparaît dans la couleur du dessous, à fleur. Glisse dans un portefeuille." },
  carbone: { nom: "Face carbone", detail: "Recto imprimé contre le plateau carbone : finition texturée premium." },
} as const;
export const SUPPLEMENT_CARBONE = 300;

export function dims(cfg: NfcConfig) {
  if (cfg.objet === "porte_cle") { const f = FORMES[cfg.forme]; return { w: f.largeur, h: f.hauteur }; }
  if (cfg.objet === "presentoir") { const p = PLAQUES[cfg.plaque] ?? PLAQUES.a6; return { w: p.largeur, h: p.hauteur }; }
  if (cfg.objet === "souvenir") { const s = SOUVENIRS[cleSouvenir(cfg.modele)]; return { w: s.largeur, h: s.hauteur }; }
  const f = FORMATS[cfg.format]; return { w: f.largeur, h: f.hauteur };
}

/** Lignes de texte réellement imprimées par le moteur pour cet objet. */
export function lignesImprimees(cfg: NfcConfig): number {
  return MODELES[cfg.modele][cfg.objet].texte_lignes ?? (cfg.objet === "carte" ? 3 : 1);
}

/* ───────────── lisibilité (règles du moteur) ───────────── */

export type Fit = { cap: number; min: number; ok: boolean };

function fit(text: string, largeurDispo: number, capMax: number, min: number, largeurPolice: number, tol: number): Fit {
  // le moteur ajoute entre les lettres a + b × capitales (ESPACE_LETTRES) : largeur = n × (police × cap + a + b × cap)
  const [a, b] = (RULES as { ESPACE_LETTRES?: number[] }).ESPACE_LETTRES ?? [0, 0];
  const n = Math.max(1, text.length);
  const cap = Math.min(capMax, Math.max(0, largeurDispo - n * a) / (n * (largeurPolice + b)));
  return { cap, min, ok: cap >= min - tol };
}

export function layoutFor(cfg: NfcConfig) {
  const { w } = dims(cfg);
  const lp = POLICES[cfg.police]?.largeur ?? 0.6;
  const p2 = (MODELES[cfg.modele]?.[cfg.objet] as { police2?: string } | undefined)?.police2;   // lignes 2-3 : police2 du modele
  const lp2 = (p2 && POLICES[p2]?.largeur) || lp;
  const facteur: Record<string, number> = { hexagone: 0.95, bouclier: 0.9, cercle: 0.9, medaille: 0.9, goutte: 0.95, ovale: 0.9 };
  const souv = cfg.objet === "souvenir" ? SOUVENIRS[cleSouvenir(cfg.modele)] : undefined;
  const textW = souv ? souv.largeur_texte : cfg.objet === "porte_cle" ? (w - 5) * (facteur[cfg.forme] ?? 1) : w - 10;
  // cartes : tailles minimales propres (CAP_CARTE) ; porte-cles et supports : CAP_NOM_MIN / CAP_MIN
  const [capNom, capLigne] = cfg.objet === "carte"
    ? ((RULES as { CAP_CARTE?: number[] }).CAP_CARTE ?? [RULES.CAP_NOM_MIN, RULES.CAP_MIN]) : [RULES.CAP_NOM_MIN, RULES.CAP_MIN];
  if (souv) {          // une ligne trop longue passe en police étroite (moteur : ETROITE) ; contrôle un peu plus strict que le moteur
    const large = (t: string, f: number) => f * (1 + 0.3 * ((t.match(/[A-ZÀ-Þ&°]/g)?.length ?? 0) / Math.max(1, t.length)));
    const ligne = (t: string, min: number, police: string, f: number) => {
      const a = fit(t, textW, 8, Math.max(min, RULES.POLICE_MIN[police] ?? 0), large(t, f), -0.25);
      return a.ok ? a : fit(t, textW, 8, Math.max(min, RULES.POLICE_MIN.bebas ?? 0), (POLICES.bebas?.largeur ?? 0.5) * 1.06, -0.1);
    };
    const nom = cfg.modele === "souvenir_mariage"      // deux prénoms, deux lignes : le plus long compte
      ? cfg.nom.split(/\s+(?:&|et|\+)\s+/).reduce((a, b) => (b.length > a.length ? b : a), "") : cfg.nom;
    return { textW, nom: ligne(nom, RULES.CAP_NOM_MIN, cfg.police, lp), l2: ligne(cfg.ligne2, RULES.CAP_MIN, p2 ?? cfg.police, lp2),
      l3: ligne(cfg.ligne3, RULES.CAP_MIN, p2 ?? cfg.police, lp2) };
  }
  const minNom = Math.max(capNom, RULES.POLICE_MIN[cfg.police] ?? 0);
  return {
    textW,
    nom: fit(cfg.nom, textW, cfg.objet === "presentoir" ? 9 : 8, minNom, lp, 0.3),   // tolerance calee sur le moteur (espacement des lettres, 15/12)
    l2: fit(cfg.ligne2, textW, 5, capLigne, lp2, 0.3),
    l3: fit(cfg.ligne3, textW, 5, capLigne, lp2, 0.3),
  };
}

/** Problèmes bloquants de lisibilité (le moteur refuserait ou imprimerait illisible). */
export function legibilite(cfg: NfcConfig): string[] {
  if (!modeleCompatible(cfg.objet, cfg.modele)) return ["Ce modèle n'existe pas pour cet objet."];
  const L = layoutFor(cfg), n = lignesImprimees(cfg), out: string[] = [];
  const champs = cfg.objet === "souvenir" ? SOUVENIRS[cleSouvenir(cfg.modele)].champs : null;
  if (!L.nom.ok) out.push(champs ? `${champs[0]} : texte trop long pour rester net, raccourcissez-le.`
    : `Le nom est trop long pour rester net : raccourcissez-le ou choisissez une police plus étroite.`);
  const tropLong = cfg.noms.filter((x) => !layoutFor({ ...cfg, nom: x }).nom.ok);
  if (tropLong.length) out.push(`Nom trop long pour rester net : ${tropLong.slice(0, 3).join(", ")}.`);
  if (n >= 2 && cfg.ligne2 && !L.l2.ok) out.push(champs ? `${champs[1]} : texte trop long pour rester net, raccourcissez-le.` : "La ligne 2 est trop longue.");
  if (n >= 3 && cfg.ligne3 && !L.l3.ok) out.push(champs ? `${champs[2]} : texte trop long pour rester net, raccourcissez-le.` : "La ligne 3 est trop longue.");
  const p = PASTILLES[cfg.pastille], { w, h } = dims(cfg);
  if (!cfg.sansNfc && p.taille + 6 > Math.min(w, h)) out.push("Puce trop grande pour cette forme : choisissez-en une plus petite.");
  if (cfg.lumiere === "fine") {          // la lueur traverse 0,4 mm de filament : il faut un fond clair
    const h = couleurs(cfg).fond.hex.replace("#", ""), [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
    if (0.299 * r + 0.587 * g + 0.114 * b < 170) out.push("La lueur traverse le filament : choisissez un fond blanc ou clair, ou les ondes ajourées.");
  }
  if ((cfg.objet === "souvenir" || (cfg.objet === "presentoir" && cfg.contact.mode === "lien")) && !/^https?:\/\/\S{3,}$/.test(cfg.lien))
    out.push(cfg.objet === "souvenir" ? LIEN_SOUVENIR : LIEN_MANQUANT);
  if (!qrPossible(cfg)) out.push(QR_TROP_PETIT);
  if ((cfg.qr || cfg.sansNfc || cfg.objet === "presentoir" || cfg.objet === "souvenir") && !cfg.unicolore) {   // QR : contraste suffisant pour se lire
    const { fond, accent } = couleurs(cfg);
    if (contrasteCouleurs(fond.hex, accent.hex) < 2) out.push("Ces deux couleurs sont trop proches pour que le QR code se lise : choisissez une couleur nettement plus claire ou plus foncée.");
  }
  // deux combinaisons que le moteur ne sait pas loger (tests/fabrication.test.ts) : dites avant l'achat, jamais après
  if (cfg.outil === "denudeur" && cfg.lumiere !== "aucune" && !cfg.sansNfc) out.push("La puce lumineuse ne tient pas sur la carte dénudeur : choisissez-la sans lumière.");
  if (cfg.objet === "carte" && cfg.biTag && cfg.grattoir && Math.max(cfg.ligne2.length, cfg.ligne3.length) > 20)
    out.push("Avec le bord gratte-givre, une ligne de la Bi Tag tient 20 caractères : raccourcissez-la ou retirez le gratte-givre.");
  if (cfg.biTag && !/^https?:\/\/\S{3,}$/.test(cfg.lienVerso)) out.push("Indiquez le lien de la face verso (par exemple votre page d'avis Google).");
  return out;
}

/** Rapport de contraste (1 à 21, WCAG) : même calcul que le moteur (atelier/boutique/shw3d.py, contraste). */
export function contrasteCouleurs(a: string, b: string): number {
  const lum = (h: string) => {
    const c = [1, 3, 5].map((i) => parseInt(h.replace("#", "").padEnd(6, "0").slice(i - 1, i + 1), 16) / 255)
      .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/** Une commande exige-t-elle un AMS / CFS ? Oui dès qu'un de ses objets (pack compris) a un modèle à couleurs
 *  « détails séparés » (2 corps imprimés ensemble) en 2 couleurs. Ces commandes vont à l'atelier de Hugo (A1 + AMS) ;
 *  celui de Steven n'a que le changement de filament manuel (couleurs « à la hauteur »). */
export function amsRequis(reglages: Record<string, unknown> | null | undefined): boolean {
  if (!reglages || reglages.unicolore) return false;
  const m = MODELES[String(reglages.modele ?? "")];
  if (!m) return false;
  const objets = new Set<string>([String(reglages.objet ?? "carte")]);
  if (Array.isArray(reglages.pack)) for (const l of reglages.pack as { objet?: string }[]) if (l?.objet) objets.add(l.objet);
  return [...objets].some((o) => (m as unknown as Record<string, DefautObjet | undefined>)[o]?.couleurs === "details");
}
export const ATELIER_AMS = "hugo";

/** Le QR tient-il sur cet objet ? (calculé par le moteur, réglages par défaut : catalogue « qr_tient ».) Porte-clés et
 *  supports : souvent trop petits ; avec la puce NFC, le QR n'est alors pas demandé (la puce suffit). */
export const LIEN_MANQUANT = "Indiquez le lien qui s'ouvre au scan (votre page d'avis Google, votre Instagram, votre prise de rendez-vous…).";
export const LIEN_SOUVENIR = "Indiquez le lien qui s'ouvre au scan (une chanson, une vidéo, un album photo, un message…).";
export const QR_TROP_PETIT = "Trop petit pour un QR lisible : la puce NFC suffit. Choisissez la version NFC, ou une carte pour le QR.";
/** Jauge et pied à coulisse : l'outil occupe le dos, aucun QR lisible n'y tient ; la puce seule ouvre le lien. */
export function sansQrAuDos(outil: string | null | undefined): boolean {
  return outil === "jauge" || outil === "pied";
}
export function qrPossible(cfg: NfcConfig): boolean {
  if (cfg.objet !== "porte_cle" && cfg.objet !== "support") return true;
  if (!cfg.sansNfc) return true;                // avec la puce, le QR est simplement retiré (toEngineSettings)
  return (MODELES[cfg.modele]?.[cfg.objet] as DefautObjet | undefined)?.qr_tient !== false;
}

/* ───────────── prix, résumé, export moteur ───────────── */

export function supplement(cfg: NfcConfig): number {
  if (cfg.objet === "souvenir") return supplementCouleurs(cfg.fond, cfg.accent);       // ni surface, ni option : jamais facturées
  return supplementCouleurs(cfg.fond, cfg.unicolore ? cfg.fond : cfg.accent) + (cfg.surface === "carbone" ? SUPPLEMENT_CARBONE : 0)
    + (cfg.lumiere !== "aucune" && !cfg.sansNfc ? SUPPLEMENT_LED : 0)
    + (cfg.grattoir && cfg.objet === "carte" ? SUPPLEMENT_GRATTOIR : 0);
}

export function summarize(cfg: NfcConfig): string {
  const { fond, accent } = couleurs(cfg), n = lignesImprimees(cfg);
  const support = cfg.objet === "porte_cle" ? `Porte-clé ${FORMES[cfg.forme].nom}`
    : cfg.objet === "presentoir" ? `Présentoir ${VARIANTES[cfg.variante].nom} ${PLAQUES[cfg.plaque].nom}${cfg.etoiles ? " étoiles" : ""}`
    : cfg.objet === "souvenir" ? OBJETS.souvenir
    : `${OBJETS[cfg.objet]} ${FORMATS[cfg.format].nom}`;
  return [
    `${support} ${cfg.sansNfc ? "QR" : "NFC"} — modèle ${MODELES[cfg.modele].nom}`, `Nom : ${cfg.nom}`,
    n >= 2 && cfg.ligne2 && `Ligne 2 : ${cfg.ligne2}`, n >= 3 && cfg.ligne3 && `Ligne 3 : ${cfg.ligne3}`,
    cfg.lien && `Lien : ${cfg.lien}`, `Police : ${POLICES[cfg.police].nom}`, `Picto : ${PICTOS[cfg.picto]}`,
    cfg.unicolore ? `Couleur : ${fond.nom}` : `Couleurs : ${fond.nom} / ${accent.nom}`, `Surface : ${SURFACES[cfg.surface].nom}`,
    !cfg.sansNfc && `Puce : ${PASTILLES[cfg.pastille].nom}`, cfg.qr && !sansQrAuDos(cfg.outil) && "QR code", cfg.logoId && "Logo du client",
    cfg.outil !== "aucun" && `Outil : ${cfg.outil}`, cfg.grattoir && "Bord gratte-givre", cfg.braille && `Braille : ${cfg.brailleTexte || cfg.nom}`,
    cfg.lumiere !== "aucune" && `Puce lumineuse (${cfg.lumiere === "fine" ? "lueur à travers le filament" : "ondes ajourées"})`,
    cfg.biTag && `Bi Tag : recto « ${cfg.appelRecto} », verso « ${cfg.appelVerso} » → ${cfg.lienVerso}`,
    cfg.noms.length > 0 && `Noms : ${cfg.noms.join(", ")}`,
  ].filter(Boolean).join(" · ").slice(0, 500);
}

/** Réglages au format du moteur SHW 3DLAB (cartes_nfc.reglages), relus par atelier/boutique/shw3d.py. */
export function toEngineSettings(cfg: NfcConfig) {
  const d = MODELES[cfg.modele][cfg.objet], p = PASTILLES[cfg.pastille], { fond, accent } = couleurs(cfg);
  const col = (x: Couleur) => ({ id: x.id, nom: x.nom, hex: x.hex, finition: x.finition,
    ...(x.degrade ? { degrade: x.degrade, mode: x.mode ?? "degrade" } : {}) });
  const base: Record<string, unknown> = {
    objet: cfg.objet, modele: cfg.modele, nom: cfg.nom, ligne2: cfg.ligne2, ligne3: cfg.ligne3, lien: cfg.lien,
    police: cfg.police, police_style: cfg.police, police_defaut: d.police,
    picto: cfg.picto, picto_defaut: pictoDuModele(d),
    logo: cfg.picto === "aucun" ? "aucun" : cfg.picto === "monogramme" ? "monogramme" : "picto",
    logo_picto: cfg.picto === "aucun" || cfg.picto === "monogramme" ? "" : cfg.picto,
    nfc_forme: p.forme, nfc_taille: p.taille, nfc_epaisseur: p.epaisseur, nfc_mode: "noyee",
    // porte-clé / support NFC : pas de QR (souvent trop petit, la puce suffit) ; QR seul : refusé avant par legibilite
    qr: (cfg.qr || cfg.sansNfc) && !sansQrAuDos(cfg.outil) && (cfg.sansNfc || (cfg.objet !== "porte_cle" && cfg.objet !== "support")) ? 1 : 0, sans_nfc: cfg.sansNfc,
    couleurs_filament: { fond: col(fond), accent: col(accent) },
    unicolore: cfg.unicolore,
    finition: cfg.surface === "originale" ? "modele" : "grave",
    face_plateau: cfg.surface === "carbone" && cfg.objet === "carte",
    noms: cfg.noms,
    ...(cfg.outil !== "aucun" && cfg.objet === "carte" ? { outil: cfg.outil } : {}),
    ...(cfg.grattoir && cfg.objet === "carte" ? { grattoir: 1 } : {}),
    ...(cfg.braille && cfg.objet !== "support" && cfg.objet !== "presentoir" ? { braille: 1, braille_texte: cfg.brailleTexte } : {}),
    ...(cfg.lumiere !== "aucune" && !cfg.sansNfc && !cfg.biTag ? { lumiere: cfg.lumiere, nfc_modele: "led",
      nfc_forme: PASTILLES.led.forme, nfc_taille: PASTILLES.led.taille, nfc_epaisseur: PASTILLES.led.epaisseur } : {}),
    ...(cfg.biTag && !cfg.sansNfc ? { bi_tag: true, lien_verso: cfg.lienVerso, appel_recto: cfg.appelRecto, appel_verso: cfg.appelVerso } : {}),
    ...(cfg.logoId ? { logo: "image", logo_picto: "", logo_upload: cfg.logoId, logo_methode: cfg.logoMethode,
      logo_inverser: cfg.logoInverse ? 1 : 0 } : {}),
  };
  if (cfg.objet === "souvenir") {
    const { w, h } = dims(cfg);              // recto propre au modèle : ni logo, ni surface, ni options de carte
    Object.assign(base, { souvenir: cleSouvenir(cfg.modele), largeur: w, hauteur: h, qr: 1, sans_nfc: false, unicolore: false,
      finition: "modele", logo: "aucun", logo_picto: "" });
  } else if (cfg.objet === "presentoir") {
    const f = PLAQUES[cfg.plaque];
    Object.assign(base, { plaque: cfg.plaque, variante: cfg.variante, etoiles: cfg.etoiles ? 1 : 0, appel: cfg.appel,
      largeur: f.largeur, hauteur: f.hauteur, qr: cfg.qr ? 1 : 0 });
  } else if (cfg.objet === "porte_cle") {
    const f = FORMES[cfg.forme];
    Object.assign(base, { forme: cfg.forme, largeur: f.largeur, hauteur: f.hauteur, anneau: f.anneau, anneau_type: f.anneau_type,
      forme_defaut: d.forme });
  } else {
    const f = FORMATS[cfg.format];
    Object.assign(base, { format: cfg.format, largeur: f.largeur, hauteur: f.hauteur, coins: f.coins });
  }
  return base;
}

/* ───────────── photos de la bibliothèque (rendues par le moteur) ───────────── */

export const VUES = ["trois_quarts", "face", "dessus", "detail", "situation", "dos"] as const;
export type Vue = (typeof VUES)[number];
export const VUE_LABEL: Record<Vue, string> = {
  trois_quarts: "Trois quarts", face: "En main", dessus: "Dessus", detail: "Détail", situation: "En situation", dos: "Dos",
};

/** Photo de la bibliothèque si la configuration a le design du modèle (textes, police, forme… et couleurs du modèle,
 *  normales ou inversées), sinon null (il faut le rendu exact). */
export function libraryPhotos(cfg: NfcConfig): Partial<Record<Vue, string>> | null {
  const d = defaultConfig(cfg.objet, cfg.modele, cfg.sansNfc);
  const memeDesign = d.nom === cfg.nom && d.ligne2 === cfg.ligne2 && d.ligne3 === cfg.ligne3 && d.picto === cfg.picto
    && d.police === cfg.police && (cfg.objet !== "porte_cle" || d.forme === cfg.forme) && cfg.format === "eu"
    && (cfg.objet !== "presentoir" || (cfg.plaque === "a6" && cfg.variante === "avis" && cfg.etoiles && cfg.appel === APPEL_PRESENTOIR))
    && cfg.surface === "originale" && !cfg.unicolore && !cfg.logoId && cfg.noms.length === 0 && !cfg.biTag && !cfg.braille && cfg.lumiere === "aucune" && cfg.outil === "aucun";   // le QR est au dos : pas sur les photos
  // présentoir d'un autre usage (Instagram, rendez-vous, Wi-Fi) : sa phrase et ses étoiles, photos dédiées
  const v = cfg.objet === "presentoir" ? VARIANTES[cfg.variante] : null;
  if (v && cfg.variante !== "avis" && cfg.ligne2 === v.phrase && cfg.etoiles === v.etoiles && cfg.plaque === "a6"
      && cfg.appel === APPEL_PRESENTOIR && memeDesignHorsVariante(cfg, d) && cfg.fond === d.fond && cfg.accent === d.accent) {
    const b = `/nfc-photos/presentoir-${cfg.modele}-v${cfg.variante}`;
    return { trois_quarts: `${b}-trois_quarts.jpg`, face: `${b}-face.jpg` };
  }
  if (!memeDesign) return null;
  const base = `/nfc-photos/${cfg.objet}-${cleSouvenir(cfg.modele)}`;
  if (cfg.fond === d.fond && cfg.accent === d.accent) return Object.fromEntries(VUES.filter((v) => v !== "dos").map((v) => [v, `${base}-${v}.jpg`]));
  if (cfg.fond === d.accent && cfg.accent === d.fond) return { trois_quarts: `${base}-inv-trois_quarts.jpg`, face: `${base}-inv-face.jpg` };
  return null;
}

function memeDesignHorsVariante(cfg: NfcConfig, d: NfcConfig): boolean {
  return d.nom === cfg.nom && d.picto === cfg.picto && d.police === cfg.police && cfg.surface === "originale" && !cfg.unicolore
    && !cfg.logoId && cfg.noms.length === 0 && cfg.lumiere === "aucune";
}

/** Vignette d'attente du présentoir : la photo de son usage (jamais « Laissez-nous un avis » pour le Wi-Fi). */
export function vignetteConfig(cfg: NfcConfig, vue: "trois_quarts" | "face" = "trois_quarts"): string {
  if (cfg.objet === "presentoir" && cfg.variante !== "avis" && cfg.variante in VARIANTES)
    return `/nfc-photos/presentoir-${cfg.modele}-v${cfg.variante}-${vue}.jpg`;
  return vignetteModele(cfg.objet, cfg.modele).replace("trois_quarts", vue);
}

/** Modèles proposés dans le configurateur de cet objet. */
export function modelesDe(objet: NfcObjet): [string, Modele][] {
  if (objet === "souvenir") return Object.keys(SOUVENIRS).map((k) => [`souvenir_${k}`, MODELES[`souvenir_${k}`]]);
  return Object.entries(MODELES).filter(([k]) => !MODELES_SPECIAUX.includes(k));
}

/** Photo du modèle pour une vignette (choix du modèle), quelle que soit la configuration. */
export function vignetteModele(objet: NfcObjet, modele: string): string {
  return `/nfc-photos/${objet}-${cleSouvenir(modele)}-${objet === "souvenir" ? "dessus" : "trois_quarts"}.jpg`;   // souvenir : le dessin se lit de face
}

/** Image d'un produit : celle de l'atelier, sinon la photo moteur des produits configurables. */
/** Photo propre à chaque produit du catalogue (sinon une photo par type d'objet). */
const PHOTO_PRODUIT: Record<string, string> = {
  "carte-nfc-pro": "carte-avocat-trois_quarts", "carte-nfc-essentiel": "carte-tech-trois_quarts",
  "carte-qr": "carte-commerce-dessus", "porte-cle-nfc": "porte_cle-coiffure-trois_quarts",
  "presentoir-avis": "presentoir-restaurant-trois_quarts", "carte-souvenir": "souvenir-chanson-situation", "support-cartes-nfc": "support-restaurant-trois_quarts", "pack-lancement": "carte-mecanique-situation",
  "pack-artisan": "carte-btp-situation", "carte-bi-tag": "bitag-carte-verso", "porte-cle-bi-tag": "bitag-porte-cle-verso",
  "carte-aimantee": "carte-outil_aimant-trois_quarts", "carte-regle": "carte-outil_regle-trois_quarts",
  "carte-peigne": "carte-outil_peigne-trois_quarts", "carte-jauge": "carte-outil_jauge-trois_quarts",
  "carte-pied": "carte-outil_pied-trois_quarts", "carte-denudeur": "carte-outil_denudeur-trois_quarts",
};

export function productImage(category: string, imageUrl: string | null, code?: string | null): string | null {
  if (imageUrl) return imageUrl;
  if (code && PHOTO_PRODUIT[code]) return `/nfc-photos/${PHOTO_PRODUIT[code]}.jpg`;
  if (category === "pack") return "/nfc-photos/carte-mecanique-situation.jpg";
  const o = objetOf(category);
  return o ? vignetteModele(o, o === "support" ? "tech" : o === "porte_cle" ? "mecanique" : o === "presentoir" ? "restaurant" : o === "souvenir" ? "souvenir_chanson" : "avocat") : null;
}

/** Carte de contact effective : les champs vides reprennent les textes, la couleur et le logo de l'objet. */
export function profilEffectif(cfg: NfcConfig): Profil {
  const p = cfg.contact.profil, { accent, fond } = couleurs(cfg);
  const tel = /^[+\d][\d .\-()]{7,}$/.test(cfg.ligne3) ? cfg.ligne3 : "";
  const teinte = accent.hex.toLowerCase() === "#f4f2ee" || accent.hex.toLowerCase() === "#ffffff" ? fond.hex : accent.hex;
  return {
    ...p, nom: p.nom || cfg.nom, metier: p.metier || cfg.ligne2, telephone: p.telephone || tel,
    site: p.site || (cfg.contact.mode === "carte" && /^https?:\/\//.test(cfg.lien) && !cfg.lien.includes("shw3d.pro") ? cfg.lien : ""),
    couleur: p.couleur || teinte, logoId: p.logoId ?? cfg.logoId,
  };
}

/** Modèles réservés à un produit (cartes-outils, recto / verso) : absents du choix de modèle général. */
export const MODELES_SPECIAUX = ["essai", "recto_verso", "outil_aimant", "outil_peigne", "outil_regle", "outil_jauge", "outil_pied", "outil_denudeur"];
export const SUPPLEMENT_GRATTOIR = 200;
export const SUPPLEMENT_LED = 400;
