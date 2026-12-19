/** Pages cadeau (référencement) de la carte souvenir : une recherche principale par page. Aucun nom de service de musique. */
export const CODE_SOUVENIR = "carte-souvenir";
export type CleSouvenir = "chanson" | "mariage" | "naissance" | "voyage";

export type PageCadeau = {
  slug: string; titre: string; h1: string; description: string; intro: string; modeles: CleSouvenir[]; photo: CleSouvenir;
  sections: { h: string; p: string[] }[]; faq: [string, string][]; autre: [string, string];
};

/** Texte alternatif : ce que montre vraiment l'image, textes d'exemple compris. */
export const IMAGES_SOUVENIR: Record<CleSouvenir, { alt: string; titre: string; texte: string }> = {
  chanson: { titre: "Notre chanson", alt: "Cadeau personnalisé avec une chanson : carte noire et rouge en relief, disque, prénoms et date",
    texte: "Un disque et une barre de lecture en relief. Vous écrivez le titre, les prénoms, et une date ou un mot." },
  mariage: { titre: "Mariage", alt: "Cadeau de mariage personnalisé : plaque verte en arche, deux alliances, prénoms, date et lieu en relief",
    texte: "Une arche, deux alliances, les prénoms. Le film, l'album ou la chanson d'ouverture du bal s'ouvre derrière." },
  naissance: { titre: "Naissance", alt: "Cadeau de naissance personnalisé : nuage bleu à suspendre, prénom, date, poids et taille en relief",
    texte: "Un nuage à suspendre, avec la lune et les étoiles. Prénom, date, poids et taille restent en relief." },
  voyage: { titre: "Voyage", alt: "Souvenir de voyage personnalisé : grand timbre bleu en relief, montagnes, lieu et coordonnées",
    texte: "Un grand timbre dentelé, avec le lieu et ses coordonnées. Derrière, l'album photo du voyage." },
};
export const imageSouvenir = (m: CleSouvenir, vue: "dessus" | "situation" | "trois_quarts" | "detail" = "dessus") => `/nfc-photos/souvenir-${m}-${vue}.jpg`;

const CE_QUI_SOUVRE = "Vous choisissez un lien : une chanson sur le service d'écoute que vous utilisez, une vidéo, un album photo ou un message. La personne approche son téléphone, une notification s'affiche, elle la touche et votre souvenir s'ouvre. Un QR code au dos sert aux téléphones sans NFC.";
const A_SAVOIR = "Le contenu reste chez le service que vous choisissez. S'il y est supprimé, il ne s'ouvre plus : vous pourrez alors mettre un autre lien depuis votre espace client. Selon le service, un compte peut être demandé pour écouter ou regarder. Pour un album, vérifiez aussi qui peut l'ouvrir avec le lien.";

const FAQ_COMMUNE: [string, string][] = [
  ["Faut-il une application ?", "Non. Les iPhone depuis le XS et la quasi-totalité des Android lisent la puce directement. Pour les autres, il y a un QR code au dos."],
  ["Puis-je changer la chanson ou l'album plus tard ?", "Oui, depuis votre espace client. Ce qui est en relief sur la carte, lui, ne change plus."],
  ["Est-ce que je vois l'objet avant de payer ?", "Oui. Vous écrivez vos textes, vous choisissez la police et les couleurs, et vous voyez votre carte avant de commander."],
];

export const CADEAUX: PageCadeau[] = [
  {
    slug: "cadeau-personnalise-chanson", titre: "Cadeau personnalisé avec une chanson ou des photos", h1: "Un cadeau personnalisé avec une chanson",
    description: "Un cadeau personnalisé en relief, avec vos prénoms et une date : on approche son téléphone, et votre chanson, votre vidéo ou votre album s'ouvre.",
    intro: "Un objet à garder, avec vos mots en relief, et derrière, le souvenir lui-même : votre chanson, une vidéo, un album photo ou un message.",
    modeles: ["chanson", "mariage", "naissance", "voyage"], photo: "chanson",
    sections: [
      { h: "Ce qui s'ouvre sur le téléphone", p: [CE_QUI_SOUVRE, A_SAVOIR] },
      { h: "Des idées pour bien choisir", p: [
        "Pour un couple, la chanson de la rencontre et la date. Pour un mariage, les prénoms, le lieu, et le film de la journée. Pour une naissance, un message enregistré par les grands-parents. Pour un voyage, l'album que personne ne rouvre jamais.",
        "Si vous hésitez sur les mots, restez court. Deux prénoms et une date suffisent : le reste est dans ce qui s'ouvre.",
      ] },
    ],
    faq: FAQ_COMMUNE, autre: ["Un cadeau pour la Saint-Valentin", "/cadeau-saint-valentin"],
  },
  {
    slug: "cadeau-saint-valentin", titre: "Cadeau de Saint-Valentin original et personnalisé", h1: "Un cadeau de Saint-Valentin original",
    description: "Cadeau de Saint-Valentin original, pour homme ou pour femme : une carte en relief à vos deux prénoms, qui ouvre votre chanson ou vos photos.",
    intro: "Vos deux prénoms, une date qui compte, et votre chanson qui s'ouvre quand on approche le téléphone. Un petit objet qu'on garde, même quand les fleurs ont fané.",
    modeles: ["chanson", "voyage", "mariage"], photo: "chanson",
    sections: [
      { h: "Votre chanson, en relief", p: [
        "Le modèle « Notre chanson » dessine un disque et une barre de lecture. Vous écrivez le titre, vos prénoms, et la date de la rencontre ou un mot à vous.",
        CE_QUI_SOUVRE,
      ] },
      { h: "Pas de chanson à vous ? D'autres idées", p: [
        "Un message vidéo, même maladroit, fait souvent plus plaisir qu'une chanson choisie au hasard. Vous pouvez aussi ouvrir un album avec une dizaine de photos, ou prendre le modèle « Voyage » avec le lieu de votre premier week-end.",
        A_SAVOIR,
      ] },
      { h: "Quand commander pour le 14 février ?", p: [
        "Chaque carte est fabriquée à la commande, puis envoyée. Comptez la fabrication et l'acheminement, et gardez quelques jours de marge : commandez de préférence avant la fin du mois de janvier.",
        "Le délai de fabrication est indiqué sur la fiche au moment de commander.",
      ] },
    ],
    faq: [["Est-ce un cadeau pour homme ou pour femme ?", "Les deux. Vous choisissez les couleurs, la police et les mots : le modèle s'adapte à la personne."], ...FAQ_COMMUNE],
    autre: ["Tous les cadeaux personnalisés : mariage, naissance, voyage", "/cadeau-personnalise-chanson"],
  },
];
export const cadeau = (slug: string) => CADEAUX.find((c) => c.slug === slug)!;
