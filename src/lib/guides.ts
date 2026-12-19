/** Guides (référencement) : réponses aux questions qu'on tape sur Google, avec un lien vers le bon produit.
 *  Dans les textes : [mot](/adresse) fait un lien, [[p:code-produit]] écrit le prix en vente. Jamais un prix en chiffres. */
export type Bloc = string | { puces: string[] } | { etapes: string[] } | { exemple: string; texte: string };
export type Guide = {
  slug: string; titre: string; h1?: string; description: string; intro: string; publie: string; maj: string;
  sections: { h: string; p: Bloc[] }[]; faq: [string, string][]; cta: { titre: string; texte: string; bouton: string; href: string };
  sources?: [string, string][];
};

const AIDE_AVIS: [string, string] = ["Aide Google : conseils pour obtenir plus d'avis et y répondre", "https://support.google.com/business/answer/3474122?hl=fr"];
const REGLES_AVIS: [string, string] = ["Règles de Google Maps : contenus interdits et engagement artificiel", "https://support.google.com/contributionpolicy/answer/7400114?hl=fr"];
const LIEN_AVIS: [string, string] = ["Aide Google : créer un lien ou un QR code pour demander des avis", "https://support.google.com/business/answer/16816815?hl=fr"];
const GERER_AVIS: [string, string] = ["Aide Google : lire les avis et y répondre", "https://support.google.com/business/answer/3474050?hl=fr"];
const SIGNALER_AVIS: [string, string] = ["Aide Google : signaler un avis inapproprié", "https://support.google.com/business/answer/4596773?hl=fr"];

export const GUIDES: Guide[] = [
  {
    slug: "demander-un-avis-google", titre: "Demander un avis Google : phrases prêtes à dire", publie: "2026-12-19", maj: "2026-12-19",
    h1: "Comment demander un avis Google à un client, sans le gêner",
    description: "Des phrases simples pour demander un avis Google à un client, de vive voix, par SMS ou par e-mail, et ce que Google autorise ou interdit.",
    intro: "Demandez juste après le service, en une phrase, avec un lien direct. Et demandez à tout le monde, sans rien offrir : c'est la règle de Google.",
    sections: [
      { h: "Le bon moment", p: [
        "Demandez quand le travail vient d'être rendu et que tout est encore frais : au paiement, à la remise des clés, à la fin du rendez-vous.",
        "Évitez le milieu du repas, l'attente ou un échange tendu. S'il reste un problème à régler, réglez-le d'abord.",
      ] },
      { h: "De vive voix : une phrase suffit", p: [
        { exemple: "Au comptoir", texte: "« Merci de votre visite. Si vous avez un moment, vous pouvez donner votre avis sur Google, le code est juste ici. »" },
        { exemple: "Après un chantier", texte: "« Le chantier est terminé. Je vous envoie le lien pour donner votre avis sur Google : dites simplement comment ça s'est passé. »" },
        { exemple: "Au restaurant", texte: "« Merci d'être venus. Si vous voulez raconter votre repas, notre page d'avis est sur le présentoir. »" },
        "Puis changez de sujet. Une demande courte laisse la personne libre. N'attendez pas devant elle qu'elle écrive : Google interdit de faire pression pour obtenir un avis sur place.",
      ] },
      { h: "Par SMS", p: [
        { exemple: "Message court", texte: "Bonjour, merci de votre confiance. Vous pouvez donner votre avis sur notre travail ici : [votre lien]. Bonne journée, [votre prénom], [votre entreprise]" },
        "Signez toujours avec le nom de votre entreprise : un lien envoyé par un numéro inconnu inquiète. Un seul message suffit.",
      ] },
      { h: "Par e-mail", p: [
        { exemple: "Objet : Votre avis sur notre intervention", texte: "Bonjour, nous sommes intervenus chez vous le [date]. Votre avis, quel qu'il soit, aide les prochains clients à choisir et nous aide à progresser. Vous pouvez le donner ici : [votre lien]. Si quelque chose ne va pas, répondez simplement à ce message. Merci, [votre nom]" },
        "Vous pouvez aussi ajouter le lien sous votre signature ou au bas de vos factures. Google conseille lui-même les reçus et les e-mails de remerciement.",
      ] },
      { h: "Ce que Google interdit", p: [
        { puces: [
          "Offrir une remise, un cadeau ou un service contre un avis, ou contre le retrait d'un avis négatif.",
          "Ne demander un avis qu'aux clients satisfaits, ou décourager les avis négatifs.",
          "Imposer un avis sur place, ou dire quoi écrire, même le prénom d'un membre de l'équipe.",
          "Publier des avis sur sa propre entreprise, ou en faire écrire par ses proches ou ses salariés.",
        ] },
        "Dans la pratique, évitez donc « si vous êtes content, laissez un avis » et préférez « donnez votre avis ». La première phrase fait un tri, la seconde non.",
      ] },
      { h: "Raccourcir le chemin", p: [
        "Chercher la fiche, puis le bouton, décourage vite. Donnez le lien direct. Vous pouvez [créer gratuitement votre lien et votre QR code](/outils/lien-qr-code-avis-google), puis l'imprimer.",
      ] },
    ],
    faq: [
      ["Peut-on demander un avis Google à un client ?", "Oui. Google l'autorise et propose même un lien et un QR code pour le faire. Il faut demander un avis sincère, sans contrepartie et sans trier les clients."],
      ["Peut-on offrir une réduction en échange d'un avis ?", "Non. Google considère cela comme de l'engagement artificiel, strictement interdit, et peut supprimer les avis concernés."],
      ["Faut-il un compte Google pour laisser un avis ?", "Oui, la personne doit être connectée à un compte Google. Il peut être créé avec une adresse qui n'est pas Gmail."],
      ["Peut-on relancer un client qui n'a pas répondu ?", "Nous conseillons de ne pas insister. Un seul message reste poli, plusieurs deviennent une pression."],
    ],
    cta: { titre: "Votre lien d'avis, prêt à partager", texte: "Collez l'adresse de votre fiche et téléchargez votre QR code. Gratuit, sans compte.", bouton: "Créer mon QR code", href: "/outils/lien-qr-code-avis-google" },
    sources: [REGLES_AVIS, LIEN_AVIS, AIDE_AVIS],
  },
  {
    slug: "repondre-avis-negatif", titre: "Répondre à un avis négatif : exemples à adapter", publie: "2026-12-19", maj: "2026-12-19",
    h1: "Répondre à un avis négatif sur Google : méthode et exemples",
    description: "Que répondre à un avis négatif sur Google ? Une méthode simple, des exemples pour restaurant, artisan et commerce, et quand demander un retrait.",
    intro: "Répondez calmement, en quelques lignes, sur les faits. Votre réponse s'adresse à la personne mécontente, mais surtout à toutes celles qui la liront ensuite.",
    sections: [
      { h: "Avant d'écrire", p: [
        { etapes: [
          "Laissez passer la colère. Une réponse écrite à chaud se relit mal.",
          "Retrouvez ce qui s'est passé : la date, la commande, la personne présente.",
          "Décidez ce que vous reconnaissez, et ce que vous pouvez proposer.",
        ] },
      ] },
      { h: "Une réponse en quatre temps", p: [
        { etapes: [
          "Dites bonjour et remerciez pour le retour.",
          "Reprenez le problème précis, pour montrer que vous avez lu.",
          "Reconnaissez l'erreur si elle existe. Sinon, expliquez les faits sans accuser.",
          "Proposez de poursuivre par téléphone ou par e-mail, et signez.",
        ] },
        "Restez bref. Google conseille des réponses aimables, simples, sans argument de vente.",
      ] },
      { h: "Exemples à adapter", p: [
        { exemple: "Restaurant : une attente trop longue", texte: "Bonjour, merci pour votre retour. Vous avez trop attendu samedi soir, et nous en sommes désolés. Nous étions en retard en cuisine et nous aurions dû vous prévenir. Vous pouvez m'écrire à [adresse] si vous souhaitez en parler. [Prénom], [restaurant]" },
        { exemple: "Artisan : un chantier en retard", texte: "Bonjour, vous avez raison, le chantier s'est terminé plus tard que prévu. Une pièce est arrivée en retard et nous vous l'avons dit trop tard. Je reste joignable au [numéro] pour toute reprise. [Prénom], [entreprise]" },
        { exemple: "Commerce : un accueil jugé froid", texte: "Bonjour, merci de nous l'avoir dit. Ce n'est pas l'accueil que nous voulons donner. Si vous acceptez de me raconter ce qui s'est passé, vous pouvez me joindre à [adresse]. [Prénom], [boutique]" },
        { exemple: "Vous ne retrouvez pas cette personne", texte: "Bonjour, nous prenons votre message au sérieux, mais nous ne retrouvons pas votre passage avec ces éléments. Pouvez-vous nous écrire à [adresse] avec la date de votre visite ? Nous pourrons alors vous répondre précisément. [Prénom], [entreprise]" },
        "N'écrivez que ce qui est vrai chez vous : une mesure annoncée et jamais prise se retourne contre vous.",
      ] },
      { h: "Ce qu'il vaut mieux éviter", p: [
        { puces: [
          "Donner des informations privées : nom complet, adresse, montant, détail d'une commande.",
          "Attaquer la personne ou se moquer d'elle.",
          "Copier la même réponse sous chaque avis.",
          "Proposer une remise contre la modification ou le retrait de l'avis : Google l'interdit.",
        ] },
        "Dans la santé ou le droit, ne confirmez même pas que la personne a été reçue chez vous. Répondez de façon générale et proposez un contact direct.",
      ] },
      { h: "Peut-on faire supprimer un avis négatif ?", p: [
        "Seulement s'il enfreint les règles de Google : faux avis, injures, conflit d'intérêts, par exemple. Un avis sévère mais sincère reste en ligne, et Google ne tranche pas les désaccords.",
        "Pour le signaler, ouvrez votre fiche, choisissez « Voir les avis », puis « Signaler » à côté de l'avis. L'examen prend en général plusieurs jours.",
      ] },
      { h: "Et après ?", p: [
        "Quand vous répondez, la personne est prévenue par Google et peut modifier son avis. Ne le lui demandez pas en échange de quelque chose : réglez le problème, elle décidera.",
        "Ensuite, continuez à demander leur avis à tous vos clients. Nos [phrases pour demander un avis](/guides/demander-un-avis-google) vous y aideront.",
      ] },
    ],
    faq: [
      ["Faut-il répondre à tous les avis négatifs ?", "Nous le conseillons dès que vous avez un fait utile à apporter. Google recommande de répondre, et de rester bref."],
      ["Combien de temps faut-il pour que ma réponse s'affiche ?", "Google examine chaque réponse. Cela prend en général une dizaine de minutes, mais peut aller jusqu'à 30 jours."],
      ["Puis-je modifier ma réponse ?", "Oui. Dans votre fiche, ouvrez « Voir les avis », puis choisissez « Modifier » ou « Supprimer » sous votre réponse."],
      ["Un avis négatif fait-il fuir les clients ?", "Pas forcément. Google rappelle qu'un mélange d'avis positifs et négatifs est souvent perçu comme plus fiable. Votre réponse montre comment vous réglez un problème."],
    ],
    cta: { titre: "Donner à chaque client un chemin simple", texte: "Un QR code qui ouvre directement votre page d'avis, gratuit et sans compte.", bouton: "Créer mon QR code", href: "/outils/lien-qr-code-avis-google" },
    sources: [AIDE_AVIS, GERER_AVIS, SIGNALER_AVIS, REGLES_AVIS],
  },
  {
    slug: "que-mettre-sur-une-carte-de-visite", titre: "Que mettre sur une carte de visite d'artisan ?", publie: "2026-12-19", maj: "2026-12-19",
    description: "Nom, métier, téléphone, SIREN : ce qu'il faut mettre sur une carte de visite d'artisan ou de micro-entreprise, et ce qu'on peut enlever.",
    intro: "Votre nom, votre métier, votre zone et un téléphone facile à lire. Le reste peut passer derrière un QR code ou une puce NFC.",
    sections: [
      { h: "L'essentiel, dans l'ordre", p: [
        { etapes: [
          "Le nom qu'on retiendra : le vôtre ou celui de l'entreprise.",
          "Le métier, en mots simples : « Plombier chauffagiste » parle mieux que « Solutions thermiques ».",
          "Le téléphone, en grand.",
          "La zone où vous intervenez.",
          "Un seul autre moyen de vous joindre : le site ou l'e-mail.",
        ] },
        "Faites le test : montrez la carte trois secondes. Si la personne ne sait pas dire ce que vous faites, il y a trop de choses dessus.",
      ] },
      { h: "Les mentions obligatoires", p: [
        "Les deux pages officielles citées plus bas ne donnent pas de liste propre à la carte de visite. Elles en donnent une pour les documents publicitaires, et une carte distribuée pour trouver des clients peut s'en approcher.",
        "Pour un document publicitaire de micro-entreprise, Service Public demande notamment :",
        { puces: [
          "le numéro SIREN,",
          "la mention d'immatriculation : RCS et ville du greffe pour une activité commerciale, RNE pour une activité artisanale ou libérale,",
          "le lieu de domiciliation de l'entreprise.",
        ] },
        "En entreprise individuelle, le nom s'accompagne de « Entrepreneur individuel » ou « EI » sur les documents commerciaux. Si vous affichez un prix à des particuliers, il doit être en euros et toutes taxes comprises.",
        "Le plus prudent : une petite ligne au dos avec ces informations. Pour votre cas précis, demandez à votre chambre de métiers ou à votre comptable. Ce guide n'est pas un conseil juridique.",
      ] },
      { h: "Ce qu'on peut enlever", p: [
        { puces: [
          "Le fax, et les réseaux que vous n'utilisez plus.",
          "La liste de toutes vos prestations : gardez-en trois, ou mettez-les sur votre page.",
          "Les slogans que n'importe qui pourrait écrire.",
        ] },
      ] },
      { h: "Des lettres assez grandes", p: [
        "Nous avons fait l'erreur nous-mêmes, sur nos premières impressions. Sur nos cartes imprimées en 3D, nous visons maintenant au moins 4 mm de haut pour le nom et 3 mm pour les autres lignes. En dessous, le relief se lit mal.",
        "Les lettres à empattements, très fines par endroits, demandent encore plus de place : nous les gardons pour les textes de 6 mm et plus.",
        "Prenez aussi deux couleurs bien différentes pour le fond et le texte. Un gris sur gris élégant à l'écran disparaît dans un couloir mal éclairé.",
      ] },
      { h: "Des idées selon votre métier", p: [
        { puces: [
          "Plombier, chauffagiste : une [carte aimantée](/produits/carte-aimantee) reste sur le frigo, là où on la cherche le jour de la fuite.",
          "Électricien : une [carte avec dénudeur](/produits/carte-denudeur) sert encore après le chantier.",
          "Menuisier, mécanicien : une [jauge de perçage](/produits/carte-jauge) ou un [pied à coulisse](/produits/carte-pied) de poche.",
          "Barbier : une [carte peigne](/produits/carte-peigne), avec de vraies dents.",
        ] },
        "Une carte originale n'est pas une carte compliquée : c'est une carte qu'on a une raison de garder.",
      ] },
      { h: "QR code ou NFC : où mettre le reste", p: [
        "Horaires, photos de chantiers, avis, devis : tout cela tient sur une page. Le QR code se scanne avec l'appareil photo. Avec une puce NFC, on approche son téléphone, une notification s'affiche, on la touche. Notre guide vous aide à [choisir entre NFC et QR code](/guides/carte-nfc-ou-qr-code).",
        "Gardez quand même votre numéro écrit en clair. Une carte doit fonctionner sans téléphone.",
      ] },
    ],
    faq: [
      ["Le SIREN est-il obligatoire sur une carte de visite ?", "Service Public le demande sur les documents publicitaires, sans citer la carte de visite. Le mettre au dos est la solution prudente."],
      ["Faut-il écrire « EI » sur sa carte de visite ?", "En entreprise individuelle, la mention accompagne votre nom sur les documents commerciaux. Nous conseillons de l'ajouter aussi sur la carte."],
      ["Quelle taille pour une carte de visite ?", "Le format courant en Europe est 85 × 55 mm. C'est aussi notre format de départ."],
      ["Faut-il mettre sa photo ?", "Seulement si elle aide à vous reconnaître, par exemple dans l'immobilier. Pour un artisan, le métier et le téléphone passent avant."],
    ],
    cta: { titre: "Voir votre carte avant de la commander", texte: "Écrivez votre nom, choisissez votre métier et vos couleurs.", bouton: "Dessiner ma carte", href: "/configurateur" },
    sources: [
      ["Service Public Entreprendre : documents commerciaux d'une micro-entreprise", "https://entreprendre.service-public.gouv.fr/vosdroits/F36008"],
      ["Bpifrance Création : mentions à porter sur les documents commerciaux", "https://bpifrance-creation.fr/encyclopedie/creer-developper-fideliser-sa-clientele/vendre/mentions-a-porter-documents-commerciaux"],
    ],
  },
  {
    slug: "obtenir-plus-avis-google", titre: "Comment avoir plus d'avis Google, dans les règles", publie: "2026-12-13", maj: "2026-12-19",
    h1: "Comment avoir plus d'avis Google, gratuitement et dans les règles",
    description: "Comment avoir des avis Google gratuitement : le bon moment, un lien direct, un QR code ou un présentoir sur le comptoir, et les règles à respecter.",
    intro: "Laisser un avis demande de chercher votre fiche, puis le bon bouton : même un client content laisse tomber. Demandez à tout le monde, au bon moment, et raccourcissez le chemin.",
    sections: [
      { h: "Commencez par votre lien d'avis", p: [
        "Tout part de là, et c'est gratuit. Ouvrez votre fiche d'établissement Google, choisissez « Voir les avis », puis « Recevoir plus d'avis », et copiez le lien.",
        "Vous pouvez ensuite [en faire un QR code](/outils/lien-qr-code-avis-google), à mettre sur vos factures, votre porte ou votre comptoir.",
      ] },
      { h: "Demander au bon moment", p: [
        "Juste après le service : au paiement, en rendant les clés, à la fin d'une coupe. Une phrase simple suffit : « Vous pouvez donner votre avis sur Google, le code est ici. » D'autres exemples sont dans notre guide pour [demander un avis à un client](/guides/demander-un-avis-google).",
      ] },
      { h: "Laisser la demande sur le comptoir", p: [
        "Un QR code imprimé fait déjà l'affaire. Un [présentoir avis Google](/presentoir-avis-google) ajoute une puce NFC : on approche son téléphone, une notification s'affiche, on la touche, et la page d'avis s'ouvre.",
        "La [carte Bi Tag](/bi-tag) suit le client chez lui : votre contact d'un côté, votre page d'avis de l'autre.",
      ] },
      { h: "Les règles à respecter", p: [
        "Google interdit d'offrir une contrepartie contre un avis et de ne solliciter que les clients contents. Demandez à tout le monde, sans rien promettre.",
        "Répondez aussi aux avis, surtout aux plus critiques. Voici [comment répondre à un avis négatif](/guides/repondre-avis-negatif).",
      ] },
    ],
    faq: [
      ["Où trouver le lien de ma page d'avis Google ?", "Dans votre fiche d'établissement Google, choisissez « Voir les avis », puis « Recevoir plus d'avis » : Google vous donne un lien à copier."],
      ["Peut-on acheter des avis Google ?", "Non. Google interdit les avis payés, en argent ou en nature, et les supprime."],
      ["Peut-on offrir une réduction contre un avis ?", "Non, c'est interdit par Google, même si l'avis est sincère."],
      ["Le présentoir marche-t-il avec tous les téléphones ?", "La puce est lue par les iPhone récents et la quasi-totalité des Android, sans application. Pour les autres, un QR code mène à la même page."],
    ],
    cta: { titre: "Un présentoir à votre nom", texte: "Votre établissement, vos couleurs, votre lien d'avis. [[p:presentoir-avis]] €.", bouton: "Voir le présentoir", href: "/presentoir-avis-google" },
    sources: [LIEN_AVIS, REGLES_AVIS, AIDE_AVIS],
  },
  {
    slug: "carte-nfc-ou-qr-code", titre: "Carte de visite NFC ou QR code : laquelle choisir ?", publie: "2026-12-13", maj: "2026-12-19",
    description: "NFC ou QR code pour votre carte de visite : différences, compatibilité des téléphones, prix et cas d'usage. Le bon choix selon votre métier.",
    intro: "Les deux font la même chose : ouvrir votre contact, votre site ou votre page d'avis sur le téléphone de votre client. La différence est dans le geste, et dans le prix.",
    sections: [
      { h: "Le QR code : universel et économique", p: [
        "Votre client ouvre l'appareil photo, vise le code, et touche le lien qui apparaît. Ça marche avec tous les téléphones récents, sans application.",
        "C'est la solution la moins chère, idéale pour une carte que vous distribuez en nombre : salons, comptoir, boîtes aux lettres. Notre [carte QR](/produits/carte-qr) coûte [[p:carte-qr]] € à l'unité.",
      ] },
      { h: "Le NFC : un seul geste", p: [
        "Votre client approche son téléphone de la carte : une notification s'affiche, il la touche et la page s'ouvre, sans viser ni ouvrir d'application. C'est plus rapide, et ça surprend toujours un peu, ce qui aide à se faire retenir.",
        "Le NFC est lu par les iPhone depuis le XS (2018) et par la quasi-totalité des Android. Pour les autres téléphones, la plupart de nos cartes peuvent porter aussi un QR code.",
      ] },
      { h: "Notre conseil", p: [
        "Gardez une carte NFC sur vous pour les rencontres importantes, et distribuez des cartes QR au même design. C'est le principe du [Pack Lancement](/produits/pack-lancement).",
        "Pour un commerce, posez plutôt un [présentoir](/presentoir-avis-google) sur le comptoir.",
      ] },
    ],
    faq: [
      ["Faut-il une application pour lire une carte NFC ?", "Non. Les iPhone récents et la quasi-totalité des Android lisent le NFC directement, comme le QR code avec l'appareil photo."],
      ["Une carte NFC a-t-elle besoin d'une pile ?", "Non. La puce est alimentée par le téléphone au moment où il s'approche."],
      ["Peut-on changer le lien après l'impression ?", "Cela dépend du produit. Chaque fiche produit indique si la page est modifiable, pendant combien de temps, et à quel prix ensuite."],
    ],
    cta: { titre: "Comparer avant de choisir", texte: "Cartes QR, cartes NFC, porte-clés : toute la gamme avec les prix.", bouton: "Voir la boutique", href: "/boutique" },
  },
  {
    slug: "comment-fonctionne-une-carte-nfc", titre: "Carte de visite NFC : iPhone, Android, comment ça marche", publie: "2026-12-13", maj: "2026-12-19",
    h1: "Carte de visite NFC : comment ça marche sur iPhone et Android ?",
    description: "Carte de visite NFC sur iPhone et Android : quels téléphones la lisent, ce qui s'affiche quand on l'approche, sécurité et durée de vie.",
    intro: "Une carte de visite NFC contient une petite puce, la même technologie que le paiement sans contact. Quand un téléphone s'approche, elle lui transmet un lien.",
    sections: [
      { h: "Sur iPhone", p: [
        "Les iPhone XS (2018) et plus récents lisent la puce sans application, écran allumé. Approchez le haut du téléphone de la carte : une notification s'affiche, touchez-la et la page s'ouvre.",
        "Rien ne s'affiche ? Déplacez lentement le haut du téléphone sur la carte. Une coque épaisse ou métallique peut gêner la lecture.",
      ] },
      { h: "Sur Android", p: [
        "Le NFC est présent sur la quasi-totalité des modèles. Il doit être activé dans les réglages. Approchez le dos du téléphone de la carte : selon les modèles, une notification s'affiche ou la page s'ouvre directement.",
        "Pour les téléphones sans NFC, un QR code fait le même travail. Notre guide compare [le NFC et le QR code](/guides/carte-nfc-ou-qr-code).",
      ] },
      { h: "Ce que la carte ouvre", p: [
        "Chez nous, le lien ouvre votre page de contact : métier, boutons pour appeler, écrire ou venir, et un bouton pour enregistrer votre fiche dans le téléphone. Vous pouvez aussi choisir une autre adresse, comme votre site.",
      ] },
      { h: "Sécurité et durée de vie", p: [
        "La puce ne contient qu'un lien, aucune donnée sur la personne qui la lit. Elle se lit à quelques centimètres seulement.",
        "Elle n'a ni pile ni batterie. Sur nos cartes imprimées en 3D, elle est noyée dans la matière : elle ne se décolle pas.",
      ] },
    ],
    faq: [
      ["Ma carte NFC fonctionne-t-elle avec un iPhone ?", "Oui, avec les iPhone depuis le XS (2018), sans application."],
      ["Que voit la personne qui approche son téléphone ?", "Une notification. En la touchant, elle arrive sur la page que vous avez choisie, par exemple vos coordonnées à enregistrer."],
      ["Une carte NFC peut-elle être piratée ?", "Elle ne contient qu'un lien public, ne transmet rien du téléphone qui la lit et ne se lit qu'à quelques centimètres."],
    ],
    cta: { titre: "Essayez avec votre nom", texte: "Votre carte se dessine en 3D à l'écran, avant toute commande.", bouton: "Dessiner ma carte", href: "/configurateur" },
  },
];

export const guideParSlug = (s: string) => GUIDES.find((g) => g.slug === s);
