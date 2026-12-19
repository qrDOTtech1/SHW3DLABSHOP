/** Guides (référencement) : réponses aux questions qu'on tape sur Google, avec un lien vers le bon produit. */
export type Guide = {
  slug: string; titre: string; description: string; intro: string;
  sections: { h: string; p: string[] }[]; faq: [string, string][]; cta: { texte: string; href: string };
};

export const GUIDES: Guide[] = [
  {
    slug: "carte-nfc-ou-qr-code", titre: "Carte de visite NFC ou QR code : laquelle choisir ?",
    description: "NFC ou QR code pour votre carte de visite : différences, compatibilité des téléphones, prix et cas d'usage. Le bon choix selon votre métier.",
    intro: "Les deux font la même chose : ouvrir votre contact, votre site ou votre page d'avis sur le téléphone de votre client. La différence est dans le geste, et dans le prix.",
    sections: [
      { h: "Le QR code : universel et économique", p: [
        "Votre client ouvre l'appareil photo, vise le code, et touche le lien qui apparaît. Ça marche avec tous les téléphones récents, sans application.",
        "C'est la solution la moins chère, idéale pour une carte que vous distribuez en nombre : salons, comptoir, boîtes aux lettres. Une carte QR coûte à partir de 9 €.",
      ] },
      { h: "Le NFC : un seul geste", p: [
        "Votre client approche simplement son téléphone de la carte : une notification s'affiche, un appui et la page s'ouvre, sans viser ni ouvrir d'application. C'est plus rapide, et ça surprend toujours un peu, ce qui aide à se faire retenir.",
        "Le NFC est lu par les iPhone depuis le XS (2018) et par la quasi-totalité des Android. Sur nos cartes NFC, un QR code de secours est aussi imprimé au dos.",
      ] },
      { h: "Notre conseil", p: [
        "Gardez une carte NFC sur vous pour les rencontres importantes, et distribuez des cartes QR au même design. C'est exactement le principe du Pack Lancement : 1 carte NFC et 10 cartes QR.",
        "Pour un commerce, le présentoir NFC posé sur le comptoir transforme un client satisfait en avis Google en quelques secondes.",
      ] },
    ],
    faq: [
      ["Faut-il une application pour lire une carte NFC ?", "Non. Les iPhone récents et la quasi-totalité des Android lisent le NFC directement, comme le QR code avec l'appareil photo."],
      ["Une carte NFC a-t-elle besoin d'une pile ?", "Non. La puce est alimentée par le téléphone au moment où il s'approche. Elle ne s'use pas."],
      ["Peut-on changer le lien après l'impression ?", "Oui : nos cartes pointent vers une adresse courte que l'on redirige où vous voulez. Selon la formule, la modification est incluse ou fait partie d'une option."],
    ],
    cta: { texte: "Comparer nos cartes", href: "/boutique" },
  },
  {
    slug: "comment-fonctionne-une-carte-nfc", titre: "Comment fonctionne une carte de visite NFC ?",
    description: "Carte de visite NFC : comment elle marche, quels téléphones la lisent, ce qui s'ouvre au scan, sécurité et durée de vie. Explications simples.",
    intro: "Une carte de visite NFC contient une petite puce, la même technologie que le paiement sans contact. Quand un téléphone s'approche, elle lui transmet un lien.",
    sections: [
      { h: "Ce qui se passe quand on approche le téléphone", p: [
        "Le téléphone émet un petit champ qui alimente la puce le temps d'un instant. La puce lui envoie alors une adresse web, que le téléphone propose d'ouvrir.",
        "Chez nous, cette adresse ouvre une page de contact à votre nom : photo, métier, boutons pour appeler, écrire ou venir, et un bouton « Ajouter aux contacts » qui enregistre votre fiche dans le téléphone.",
      ] },
      { h: "Quels téléphones sont compatibles ?", p: [
        "Les iPhone XS et plus récents lisent le NFC automatiquement, écran allumé. Sur Android, le NFC est présent sur la quasi-totalité des modèles ; il doit simplement être activé dans les réglages (il l'est souvent par défaut).",
        "Pour les rares téléphones sans NFC, un QR code imprimé au dos fait le même travail.",
      ] },
      { h: "Sécurité et durée de vie", p: [
        "La puce ne contient qu'un lien, aucune donnée personnelle de votre client. Elle se lit à quelques centimètres seulement : impossible de la lire à distance sans que vous le voyiez.",
        "Sans pile ni batterie, elle ne s'use pas. Nos cartes sont imprimées en relief, la puce est noyée dans la matière : elle ne se décolle pas.",
      ] },
    ],
    faq: [
      ["Ma carte NFC fonctionne-t-elle avec un iPhone ?", "Oui, avec tous les iPhone depuis le XS (2018), sans application."],
      ["Que voit la personne qui scanne ma carte ?", "Une page à votre nom avec vos coordonnées, vos liens et un bouton « Ajouter aux contacts »."],
      ["Une carte NFC peut-elle être piratée ?", "Elle ne contient qu'un lien public. Elle ne transmet rien du téléphone de votre client et ne se lit qu'à quelques centimètres."],
    ],
    cta: { texte: "Créer ma carte NFC", href: "/boutique" },
  },
  {
    slug: "obtenir-plus-avis-google", titre: "Obtenir plus d'avis Google : la méthode du présentoir NFC",
    description: "Comment obtenir plus d'avis Google pour votre commerce : demander au bon moment, en un geste, avec un présentoir NFC ou une carte Bi Tag. Les règles à respecter.",
    intro: "La plupart des clients satisfaits ne laissent jamais d'avis. Pas par manque d'envie : parce que chercher votre fiche Google demande trop d'étapes. Le secret, c'est de réduire ces étapes à un seul geste.",
    sections: [
      { h: "Demander au bon moment", p: [
        "Le meilleur moment est juste après le service, quand le client vous remercie : au paiement, en rendant les clés, à la fin d'une coupe. Une phrase simple suffit : « Si vous êtes content, un petit avis nous aide beaucoup. »",
      ] },
      { h: "Un seul geste avec le NFC", p: [
        "Un présentoir NFC posé sur le comptoir ouvre directement votre page d'avis Google quand le client y pose son téléphone. Plus besoin de chercher le nom du commerce : la page est déjà ouverte, il n'a plus qu'à choisir ses étoiles.",
        "La carte Bi Tag va plus loin : d'un côté votre contact, de l'autre votre page d'avis. Le client repart avec, et peut laisser son avis plus tard d'un geste.",
      ] },
      { h: "Les règles à respecter", p: [
        "Google interdit d'offrir une contrepartie en échange d'un avis (réduction, cadeau) et de ne solliciter que les clients contents. Demandez à tout le monde, sans rien promettre : c'est aussi ce qui rend vos avis crédibles.",
        "Répondez aux avis, positifs comme négatifs : c'est ce que les futurs clients lisent en premier.",
      ] },
    ],
    faq: [
      ["Où trouver le lien de ma page d'avis Google ?", "Dans votre fiche Google Business Profile, bouton « Demander des avis » : Google vous donne un lien court à copier."],
      ["Peut-on offrir une réduction contre un avis ?", "Non, c'est interdit par Google et peut entraîner la suppression de vos avis."],
      ["Le présentoir marche-t-il avec tous les téléphones ?", "Avec les iPhone récents et la quasi-totalité des Android, sans application."],
    ],
    cta: { texte: "Voir le présentoir et le Bi Tag", href: "/bi-tag" },
  },
];

export const guideParSlug = (s: string) => GUIDES.find((g) => g.slug === s);
