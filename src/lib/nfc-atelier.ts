/**
 * Atelier NFC : fonctions pures (testées dans tests/nfc-atelier.test.ts), partagées entre le serveur et le téléphone.
 * But : qu'on ne puisse pas écrire le lien d'une carte sur la puce d'une autre.
 */

/** Un code de carte : lettres minuscules et chiffres, 4 à 16 caractères. */
export const CODE_CARTE = /^[a-z0-9]{4,16}$/;

/**
 * Extrait le code d'un lien de carte (`…/r/<code>`) lu sur une puce ou dans un QR.
 * Accepte http/https, avec ou sans www, barre finale, majuscules, paramètres ; refuse /r/<code>/qr et le reste.
 * Renvoie null si le texte n'est pas un lien de carte.
 */
export function codeDepuisLien(texte: string | null | undefined): string | null {
  if (!texte) return null;
  const t = texte.trim();
  const m = /^(?:https?:\/\/)?[^\s/?#]+\/r\/([A-Za-z0-9]{4,16})\/?(?:[?#].*)?$/i.exec(t);
  return m ? m[1].toLowerCase() : null;
}

/** Hôte du lien (sans www), pour dire si une puce porte un lien de la boutique ou d'ailleurs. */
export function hoteDuLien(texte: string): string | null {
  try {
    const u = new URL(/^[a-z]+:\/\//i.test(texte.trim()) ? texte.trim() : `https://${texte.trim()}`);
    return u.hostname.toLowerCase().replace(/^www\./, "");
  } catch { return null; }
}

/** Contenu lu sur la puce avant écriture : null = puce vide / sans NDEF ; sinon le texte des enregistrements (url ou texte). */
export type ContenuPuce = { liens: string[] } | null;

export type Decision =
  | { action: "ecrire" ; raison: "vide" | "etranger" }
  | { action: "deja-ok" }
  | { action: "conflit"; codeActuel: string };

/**
 * Décide quoi faire avant d'écrire `codeCible` sur une puce dont on vient de lire le contenu.
 * - même carte déjà présente → « deja-ok » (rien à réécrire) ;
 * - un lien /r/<autre> de la boutique → « conflit » (il faut un 2e geste volontaire pour remplacer) ;
 * - puce vide ou contenu étranger → « ecrire ».
 * `hoteBoutique` : si fourni, un /r/<code> d'un autre site est traité comme contenu étranger.
 */
export function deciderAction(contenu: ContenuPuce, codeCible: string, hoteBoutique?: string | null): Decision {
  const cible = codeCible.toLowerCase();
  const liens = contenu?.liens.filter((l) => l.trim()) ?? [];
  if (liens.length === 0) return { action: "ecrire", raison: "vide" };
  const hote = hoteBoutique?.toLowerCase().replace(/^www\./, "") ?? null;
  const codes = liens
    .filter((l) => !hote || hoteDuLien(l) === hote)
    .map(codeDepuisLien).filter((c): c is string => !!c);
  if (codes.length === 0) return { action: "ecrire", raison: "etranger" };
  const autre = codes.find((c) => c !== cible);
  if (autre) return { action: "conflit", codeActuel: autre };
  return { action: "deja-ok" };
}

/** Une carte telle que l'atelier la montre (une ligne par carte). */
export type CarteAtelier = {
  code: string;
  /** commerce (tournée) ou client (commande) ; null pour une carte offerte encore anonyme */
  nom: string | null;
  metier: string | null;
  ville: string | null;
  /** lot de cartes (ShortLink.lot) */
  lot: string | null;
  /** commande associée (Booking.id) et si elle est encore à fabriquer */
  commande: string | null;
  aFabriquer: boolean;
  produit: string | null;
  suspendu: boolean;
  puceEcriteLe: string | null;   // ISO
  puceEcritePar: string | null;
  puceVerifieeLe: string | null; // ISO
};

/** Libellé principal (gros) puis secondaire : le nom du commerce ou du client d'abord, le code en dernier. */
export function libelleCarte(c: Pick<CarteAtelier, "code" | "nom" | "metier" | "ville" | "produit" | "lot">) {
  const titre = c.nom?.trim() || c.produit?.trim() || "Carte sans nom";
  const detail = [c.metier, c.ville].map((x) => x?.trim()).filter(Boolean).join(" · ")
    || (c.nom ? c.produit?.trim() : null) || c.lot?.trim() || "";
  return { titre, detail, code: c.code };
}

/** Texte court « Puce OK : <commerce> (code) ». */
export function nomCourt(c: Pick<CarteAtelier, "code" | "nom" | "produit">) {
  return `${c.nom?.trim() || c.produit?.trim() || "carte"} (${c.code})`;
}

export type StatutPuce = "a-ecrire" | "ecrite" | "verifiee";
export function statutPuce(c: Pick<CarteAtelier, "puceEcriteLe" | "puceVerifieeLe">): StatutPuce {
  return c.puceVerifieeLe ? "verifiee" : c.puceEcriteLe ? "ecrite" : "a-ecrire";
}

/** Date JJ/MM (fuseau de Paris). */
export function jourMois(iso: string | null) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", timeZone: "Europe/Paris" });
}

/** Libellé du statut : « puce à écrire », « écrite ✓ le 17/12 par Steven », « vérifiée ✓ le 17/12 ». */
export function libelleStatut(c: Pick<CarteAtelier, "puceEcriteLe" | "puceEcritePar" | "puceVerifieeLe">) {
  const s = statutPuce(c);
  if (s === "a-ecrire") return "puce à écrire";
  const par = c.puceEcritePar ? ` par ${c.puceEcritePar}` : "";
  if (s === "verifiee") return `vérifiée ✓ le ${jourMois(c.puceVerifieeLe)}${c.puceEcriteLe ? par : ""}`;
  return `écrite ✓ le ${jourMois(c.puceEcriteLe)}${par}`;
}

/** Avancement d'un lot : puces écrites (ou vérifiées) sur le total des cartes actives. */
export function progression(cartes: Pick<CarteAtelier, "puceEcriteLe" | "puceVerifieeLe" | "suspendu">[]) {
  const actives = cartes.filter((c) => !c.suspendu);
  const faites = actives.filter((c) => statutPuce(c) !== "a-ecrire").length;
  const verifiees = actives.filter((c) => statutPuce(c) === "verifiee").length;
  return { faites, verifiees, total: actives.length, restantes: actives.length - faites,
    texte: `${faites} / ${actives.length} puce${actives.length > 1 ? "s" : ""} écrite${actives.length > 1 ? "s" : ""}` };
}

/** Lots de l'atelier : clé d'URL ?lot=… */
export const LOT_TOUTES = "toutes";
export const LOT_COMMANDES = "commandes";

/** Cartes d'un lot (clé d'URL) : un nom de lot, « commandes » (à fabriquer) ou « toutes ». */
export function cartesDuLot<T extends Pick<CarteAtelier, "lot" | "aFabriquer">>(cartes: T[], cle: string): T[] {
  if (cle === LOT_TOUTES) return cartes;
  if (cle === LOT_COMMANDES) return cartes.filter((c) => c.aFabriquer);
  return cartes.filter((c) => c.lot === cle);
}

/** Recherche manuelle dans un lot : code, nom, métier ou ville (sans accents ni casse). */
export function chercher<T extends Pick<CarteAtelier, "code" | "nom" | "metier" | "ville" | "produit">>(cartes: T[], q: string): T[] {
  const n = (s: string | null | undefined) => (s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const t = n(q.trim());
  if (!t) return cartes;
  return cartes.filter((c) => [c.code, c.nom, c.metier, c.ville, c.produit].some((x) => n(x).includes(t)));
}

/** Prénom affiché dans « écrite par … » : premier mot du nom du profil, sinon début de l'email. */
export function prenomProfil(fullName: string | null | undefined, email: string) {
  const p = fullName?.trim().split(/\s+/)[0] || email.split("@")[0].split(/[._-]/)[0] || "atelier";
  return (p.charAt(0).toUpperCase() + p.slice(1)).slice(0, 40);
}

/**
 * Tous les textes de l'atelier NFC, au même endroit (ton « Clarkson » : sec, sûr de lui, une pointe par étape,
 * mais l'instruction reste toujours claire et, pour une erreur, la correction concrète vient après la blague).
 */
export const TEXTES = {
  lots: { titre: "Étape 1 : le lot", consigne: "Choisissez la tournée. Une seule. Nous ne sommes pas des sauvages." },
  carte: { titre: "Étape 2 : la carte", consigne: "Visez le QR de la carte que vous tenez. Pas celle d'à côté. Celle-là.",
    boutonQr: "Scanner le QR de la carte", photoQr: "La caméra boude ? Prendre une photo du QR",
    viseur: "Visez le QR imprimé sur la carte. Tenez bon.",
    liste: "Ou touchez la carte dans la liste. Avec les yeux ouverts.",
    qrIndispo: "Ce navigateur ne lit pas les QR. Choisissez la carte dans la liste, en lisant le nom imprimé sur la carte en main. Lentement.",
    qrPasCarte: "Ce QR n'est pas une carte de la boutique. Scannez le QR imprimé sur la carte, pas l'étiquette du carton.",
    qrInconnu: (c: string) => `Le QR (${c}) ne correspond à aucune carte de cet atelier. Mauvaise pile ? Vérifiez le lot.`,
    qrPhotoRate: "Pas de QR sur cette photo. Rapprochez-vous, carte bien à plat, et recommencez.",
    qrPhotoIllisible: "Photo illisible. Même pour moi. Recommencez.",
    camera: "Caméra inaccessible. Autorisez la caméra pour ce site, ou prenez une photo du QR.",
    parQr: "Identifiée par le QR de la carte en main. Impossible de se tromper. Enfin, presque.",
    parListe: "Choisie dans la liste : vérifiez que le nom imprimé sur la carte en main est bien celui-ci. Ou scannez son QR, c'est plus malin.",
  },
  ecrire: { titre: "Étape 3 : la puce", bouton: "Écrire la puce", reessayer: "Réessayer", encore: "Écrire à nouveau (relit d'abord)",
    lecture: "Posez la carte à plat contre le dos du téléphone. Ne bougez plus. Respirez si nécessaire.",
    ecriture: "Écriture en cours. Immobile. Comme une statue, mais utile.",
    relecture: "Écrit. Éloignez la carte, puis reposez-la pour la vérification. Oui, encore.",
    succes: (nom: string) => `Puce OK : ${nom}. Magnifique. Suivante.`,
    dejaOk: (nom: string) => `Déjà écrite et correcte : ${nom}. Quelqu'un a bien travaillé. Suivante.`,
    conflit: (nom: string) => `Halte. Cette puce contient déjà la carte ${nom}. Écraser le travail d'hier serait, au mieux, idiot.`,
    conflitAide: "Vérifiez la carte en main. Rien n'a été écrit.",
    remplacer: "Remplacer quand même",
    remplacerOui: (avant: string, apres: string) => `Oui, remplacer ${avant} par ${apres}`,
    releVide: "Raté. La puce relue est vide. L'écriture n'a pas pris : reposez la carte et réessayez.",
    releAutre: (nom: string) => `Raté. La puce raconte autre chose que le QR (${nom}). On recommence, calmement.`,
    releBizarre: "Raté. Contenu inattendu sur la puce. On recommence, calmement.",
    nonEnregistre: (e: string) => ` (statut non enregistré : ${e})`,
  },
  fini: (n: number) => `${n} sur ${n}. Rien n'a explosé. On peut appeler ça une réussite.`,
  navigateur: "Ce navigateur ne sait pas écrire de puces. Il faut un Android et Chrome (ou Edge), NFC activé. Oui, c'est injuste. La liste et les statuts restent consultables ici.",
  verifier: { bouton: "Vérifier une carte (lire une puce)", titre: "Vérifier une carte",
    consigne: "Approchez la puce. Voyons ce qu'elle a dans le ventre.", vide: "Puce vide. Rien. Le néant.",
    inconnu: (l: string) => `Lien inconnu : ${l}. Cette puce n'est pas de chez nous.`,
    ok: "Correspond au QR scanné. Parfait.", ko: (nom: string) => `Ne correspond PAS au QR scanné (${nom}). Ne la distribuez pas : réécrivez-la.`,
    encore: "Lire une autre puce", aide: "Pour comparer avec la carte en main : scannez d'abord son QR, puis lisez la puce." },
  verrou: { resume: "Options avancées",
    explication: "Verrouiller la puce : définitif, irréversible, et franchement inutile. Vous êtes sûr ?",
    bouton: "Verrouiller cette puce…", attention: "Définitif : plus aucune correction possible sur cette puce. Jamais.",
    oui: (nom: string) => `Oui, verrouiller définitivement ${nom}`,
    refus: "Verrouillage refusé : cette puce ne contient pas encore le lien de cette carte. Écrivez-la d'abord.",
    fait: (nom: string) => `Puce verrouillée : ${nom}. Pour toujours. Vous l'avez voulu.` },
  erreurs: {
    delai: "Aucune puce en vue. Approchez la carte du dos du téléphone, zone NFC (souvent au milieu), et réessayez.",
    refus: "Le NFC est refusé. Autorisez le NFC pour ce site dans Chrome (cadenas de la barre d'adresse), puis réessayez.",
    nonSupporte: "Cette puce refuse d'écrire : verrouillée ou format non NDEF. Prenez une autre puce.",
    indispo: "NFC éteint. Activez le NFC dans les réglages du téléphone, puis réessayez.",
    bouge: "Vous avez bougé. Évidemment. Recommencez sans bouger.",
    autre: (m: string) => `Quelque chose a cassé : ${m}. Réessayez ; si ça persiste, rechargez la page.`,
  },
} as const;

/** Diagnostic du navigateur quand Web NFC est absent : dit exactement quoi faire. */
export function diagnosticNfc(ua: string, securise: boolean): string {
  if (!securise) return "La page n'est pas en https : ouvrez https://shw3d.pro.";
  if (!/Android/i.test(ua)) return /iPhone|iPad/i.test(ua) ? "iPhone ou iPad : Apple n'autorise pas l'écriture NFC dans un navigateur. Prenez un téléphone Android." : "Ordinateur : l'écriture NFC n'existe que sur téléphone Android.";
  if (/; wv\)|FBAN|FBAV|Instagram|Line\/|GSA\//.test(ua)) return "Cette page est ouverte DANS une autre appli (Gmail, WhatsApp, Google, Facebook…), qui n'a pas le NFC. Ouvrez l'appli Chrome elle-même, puis tapez l'adresse.";
  if (/SamsungBrowser/i.test(ua)) return "Samsung Internet n'écrit pas de puces. Ouvrez l'appli Chrome, puis tapez l'adresse.";
  if (/Firefox|FxiOS/i.test(ua)) return "Firefox n'écrit pas de puces. Ouvrez l'appli Chrome, puis tapez l'adresse.";
  const v = Number((/Chrome\/(\d+)/.exec(ua) ?? [])[1]);
  if (v && v < 89) return `Chrome ${v} est trop ancien (il faut la version 89 ou plus). Mettez Chrome à jour depuis le Play Store.`;
  if (/Brave|OPR\/|YaBrowser|DuckDuckGo/i.test(ua)) return "Ce navigateur bloque le NFC. Ouvrez l'appli Chrome, puis tapez l'adresse.";
  return "Chrome Android détecté mais le NFC web reste coupé : vérifiez chrome://flags (rien à changer normalement), les autorisations du site (cadenas, puis Autorisations, puis NFC) et que le NFC du téléphone est activé.";
}
