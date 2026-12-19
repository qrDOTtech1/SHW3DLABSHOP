import { db } from "@/lib/db";
import { SHOP_SLUG } from "@/lib/seo";

/** Présentoir avis Google (plaque debout + socle, NFC + QR) : contenu des pages de référencement.
 *  Requêtes visées : plaque avis Google, présentoir avis Google, plaque NFC avis Google, présentoir NFC,
 *  plaque avis Google personnalisée, sans abonnement. */

export const CODE_PRESENTOIR = "presentoir-avis";
export const URL_PRESENTOIR = "/presentoir-avis-google";

/** Le produit tel qu'il est en vente (prix fixé dans le back-office) ; null tant qu'il n'est pas activé. */
export async function produitPresentoir(): Promise<{ priceCents: number; name: string } | null> {
  return db.service.findFirst({
    where: { code: CODE_PRESENTOIR, isActive: true, business: { slug: SHOP_SLUG } },
    select: { priceCents: true, name: true },
  }).catch(() => null);
}

export const photoPresentoir = (modele: string, vue = "trois_quarts") => `/nfc-photos/presentoir-${modele}-${vue}.jpg`;

export const lienConfigurateur = (modele?: string) => `/boutique?p=${CODE_PRESENTOIR}${modele ? `&m=${modele}` : ""}`;

export type MetierPresentoir = {
  slug: string; modele: string; nom: string; titre: string; description: string; intro: string;
  ou: [string, string][]; conseil: string;
};

export const METIERS_PRESENTOIR: MetierPresentoir[] = [
  { slug: "restaurant", modele: "restaurant", nom: "Restaurants et bars",
    titre: "Plaque avis Google pour restaurant", description: "Présentoir avis Google NFC pour restaurant, bar ou café : vos clients laissent un avis depuis la table ou le comptoir, en un geste. Personnalisé à votre nom, fabriqué en France, sans abonnement.",
    intro: "Le meilleur moment pour demander un avis, c'est au café, quand le repas vient de bien se passer. Posé sur la table ou près de la caisse, le présentoir fait la demande à votre place : le client approche son téléphone, une notification s'affiche, il la touche et arrive sur votre page d'avis Google. Il n'a plus qu'à choisir ses étoiles.",
    ou: [["Sur les tables", "Un présentoir par table ou pour deux tables, à côté du sel et du poivre."], ["À la caisse", "Au moment de l'addition, quand le client a son téléphone en main."], ["En terrasse", "La plaque est rigide et ne s'envole pas : le socle la tient droite."]],
    conseil: "Gardez le QR code de secours : il sert aux téléphones sans NFC et aux clients qui préfèrent scanner." },
  { slug: "coiffeur-barbier", modele: "coiffure", nom: "Coiffeurs, barbiers et instituts",
    titre: "Plaque avis Google pour coiffeur et barbier", description: "Plaque avis Google NFC pour salon de coiffure, barbier ou institut : un avis laissé au moment où la cliente se trouve belle. Personnalisée, fabriquée en France.",
    intro: "Au moment de payer, la cliente se regarde une dernière fois dans le miroir : c'est là qu'elle est la plus contente de sa coupe. Le présentoir à côté du terminal de paiement transforme ce moment en avis Google, sans que vous ayez à le demander.",
    ou: [["À la caisse", "Juste à côté du terminal de paiement."], ["Au poste de coiffage", "Un petit présentoir par poste, au carré, devant le miroir."], ["En salle d'attente", "Version Instagram : vos réalisations pendant l'attente."]],
    conseil: "Prenez une deuxième plaque en version prise de rendez-vous : la cliente réserve la prochaine coupe avant de partir." },
  { slug: "commerce-boutique", modele: "commerce", nom: "Commerces et boutiques",
    titre: "Présentoir avis Google pour commerce et boutique", description: "Présentoir NFC avis Google pour boutique, épicerie, caviste ou magasin : plus d'avis, posé sur le comptoir, à votre nom. Fabriqué en France, sans abonnement.",
    intro: "Vos clients fidèles vous adorent, mais ils pensent rarement à le dire sur Google. Un présentoir à votre nom près de la caisse leur rappelle au bon moment, et leur évite de chercher votre fiche : ils approchent leur téléphone, touchent la notification et y sont.",
    ou: [["Près de la caisse", "Là où chaque client passe, téléphone souvent en main."], ["En vitrine", "Version Instagram, pour ceux qui passent devant le soir."], ["Sur le comptoir", "Version Wi-Fi : vos clients approchent leur téléphone pour y accéder."]],
    conseil: "Le nom de votre boutique en grand, dans la police de votre enseigne : la plaque fait partie du décor." },
  { slug: "sante-bien-etre", modele: "sante", nom: "Santé et bien-être",
    titre: "Plaque avis Google pour cabinet de santé et bien-être", description: "Présentoir NFC pour kiné, ostéopathe, praticien bien-être : avis Google ou prise de rendez-vous en ligne en un geste à l'accueil. Fabriqué en France.",
    intro: "En fin de séance, le patient a déjà la tête ailleurs. À l'accueil, il approche son téléphone du présentoir, touche la notification et arrive sur votre page de prise de rendez-vous ou votre fiche Google : moins d'appels pour vous, et des avis qui rassurent les nouveaux patients.",
    ou: [["À l'accueil", "Version prise de rendez-vous : le patient réserve seul la séance suivante."], ["En salle d'attente", "Version avis Google, discrète, sur une table basse."], ["Au cabinet", "Un présentoir par praticien, chacun avec son lien."]],
    conseil: "Pour un cabinet à plusieurs praticiens, une plaque par praticien évite de mélanger les fiches." },
  { slug: "garage-mecanicien", modele: "mecanique", nom: "Garages et mécaniciens",
    titre: "Plaque avis Google pour garage automobile", description: "Plaque avis Google NFC pour garage et centre auto : vos clients laissent un avis au moment de récupérer leur voiture. Robuste, personnalisée, fabriquée en France.",
    intro: "Le client récupère sa voiture, elle roule comme neuve, il règle la facture. C'est le bon moment. Il approche son téléphone du présentoir, touche la notification et arrive sur votre page d'avis : pas d'appli, pas de recherche, pas d'oubli.",
    ou: [["À l'accueil", "Près du terminal de paiement, là où se rendent les clés."], ["En salle d'attente", "Version Wi-Fi : les clients patientent connectés."], ["Sur le comptoir atelier", "Plaque rigide, épaisse, qui supporte un atelier."]],
    conseil: "Choisissez un fond sombre et un relief orange ou blanc : lisible même sous la lumière d'un atelier." },
  { slug: "artisan-batiment", modele: "btp", nom: "Artisans du bâtiment",
    titre: "Présentoir avis Google pour artisan du bâtiment", description: "Présentoir NFC avis Google pour artisan, plombier, électricien, menuisier : au showroom ou au bureau, vos clients laissent un avis en un geste. Fabriqué en France.",
    intro: "Les avis Google comptent énormément quand on choisit un artisan. Au bureau, au showroom ou lors de la remise des clés d'un chantier, le présentoir permet au client satisfait de le dire tout de suite, sans chercher votre fiche.",
    ou: [["Au showroom", "Sur le comptoir où vous recevez les clients."], ["Au bureau", "Près de l'endroit où l'on signe les devis."], ["En fin de chantier", "Une petite plaque carrée à apporter lors de la réception des travaux."]],
    conseil: "Le présentoir se range dans la camionnette : la plaque se retire du socle et voyage à plat." },
  { slug: "coach-salle-de-sport", modele: "coach", nom: "Coachs et salles de sport",
    titre: "Plaque avis Google pour salle de sport et coach", description: "Plaque NFC avis Google ou Instagram pour salle de sport, studio ou coach : à l'accueil, un geste du téléphone. Personnalisée, fabriquée en France.",
    intro: "Après une bonne séance, l'adhérent est fier de lui et plutôt bien disposé envers vous. À l'accueil, son téléphone approché du présentoir affiche une notification : un appui, et il arrive sur votre fiche Google ou votre Instagram.",
    ou: [["À l'accueil", "Version avis Google, à la sortie."], ["Aux vestiaires", "Version Instagram : vos cours et vos défis du mois."], ["Au bar", "Version Wi-Fi."]],
    conseil: "Une couleur vive en relief sur fond noir rappelle l'univers sportif et se lit de loin." },
  { slug: "fleuriste", modele: "fleuriste", nom: "Fleuristes",
    titre: "Plaque avis Google pour fleuriste", description: "Présentoir avis Google NFC pour fleuriste : un avis laissé au moment où le bouquet est remis. Élégant, personnalisé, fabriqué en France.",
    intro: "Le client repart avec un bouquet et un sourire. Le présentoir posé à côté de la caisse lui permet de laisser un avis avant même d'avoir passé la porte, et à vous d'être trouvé par les clients de la prochaine fête des Mères.",
    ou: [["À la caisse", "À côté du papier d'emballage."], ["En vitrine", "Version Instagram, pour vos créations."], ["Sur les stands", "Marchés et salons : la plaque se transporte à plat."]],
    conseil: "Les couleurs pastel avec un relief blanc mettent en valeur vos créations sans les concurrencer." },
];

export const metierPresentoir = (slug: string) => METIERS_PRESENTOIR.find((m) => m.slug === slug);

/** Questions fréquentes (affichées et balisées en FAQPage). Aucune promesse chiffrée inventée. */
export const FAQ_PRESENTOIR: [string, string][] = [
  ["Comment fonctionne une plaque avis Google NFC ?", "Une puce NFC est noyée dans la plaque pendant l'impression. Votre client approche son téléphone de la plaque : une notification s'affiche, il la touche et arrive sur votre page d'avis, sans application. Sur certains Android, la page s'ouvre même sans cette étape. Pour les téléphones sans NFC, le QR code en relief mène à la même page."],
  ["Faut-il payer un abonnement ?", "Non. La puce et le QR code contiennent votre lien d'avis Google : il n'y a aucun service intermédiaire à payer chaque mois. Vous payez le présentoir, une seule fois."],
  ["Où trouver mon lien d'avis Google ?", "Dans votre fiche d'établissement Google (Google Business Profile), bouton « Demander des avis » : copiez le lien proposé et collez-le dans le configurateur. Si vous ne le trouvez pas, nous vous aidons à le récupérer."],
  ["Le logo Google est-il imprimé ?", "Non : le logo Google est une marque déposée. Votre présentoir porte des étoiles en relief, la phrase de votre choix et votre propre logo, ce qui le rend plus personnel qu'une plaque générique."],
  ["Fonctionne-t-il avec un iPhone ?", "Oui. Les iPhone récents lisent le NFC sans application : une notification s'affiche en haut de l'écran, il suffit de la toucher. La quasi-totalité des téléphones Android le lisent aussi. Le QR code de secours se scanne avec n'importe quel appareil photo."],
  ["Puis-je l'utiliser pour Instagram, la prise de rendez-vous ou le Wi-Fi ?", "Oui. Choisissez la version au moment de personnaliser : la phrase s'adapte (« Suivez-nous », « Prenez rendez-vous », « Wi-Fi gratuit ») et la puce ouvre le lien que vous indiquez."],
  ["Le présentoir est-il stable sur un comptoir ?", "Oui. La plaque se glisse dans un socle à fente inclinée, calculé pour que l'ensemble ne bascule pas : il faut l'incliner franchement pour le renverser. Des patins antidérapants sont conseillés sur un comptoir lisse."],
  ["Où est-il fabriqué ?", "Dans nos ateliers en France (Val-de-Marne et Bretagne), à la commande, en impression 3D. Chaque présentoir est fabriqué avec votre nom, vos couleurs et votre lien."],
];
