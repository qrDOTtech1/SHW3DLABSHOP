// Produits, prix et textes relevés sur shw3d.pro le 19/12/2026. Sert à écrire la gamme dans accueil.html.
const P = (c, n, p, i, d, o = {}) => ({ c, n, p, i, d, ...o });
export const PHARES = [
  P("presentoir-avis", "Présentoir avis Google NFC", 29, "presentoir", "Une plaque debout pour votre comptoir. Nom, étoiles en relief, QR de secours. Sans abonnement."),
  P("carte-nfc-pro", "Carte NFC Pro", 25, "carte-pro", "Notre carte phare : deux couleurs, votre logo, NFC et QR. Équipe : 19 € la carte dès 4."),
  P("carte-bi-tag", "Carte Bi Tag", 29, "bi-tag", "Deux puces, deux liens : votre contact d'un côté, un avis de l'autre."),
  P("pack-artisan", "Pack Artisan", 69, "pack-artisan", "Carte, porte-clé et support assortis, plus 10 cartes QR.", { avant: 118 }),
];
export const AUTRES = [
  P("pack-lancement", "Pack Lancement", 39, "pack-lancement", "Une carte NFC Pro et 10 cartes QR assorties.", { avant: 74 }),
  P("carte-nfc-essentiel", "Carte NFC Essentiel", 15, "essentiel", "Une couleur, puce NFC, QR de secours. Réglée à la commande, sans abonnement."),
  P("porte-cle-nfc", "Porte-clé NFC", 15, "porte-cle", "Neuf formes, nom gravé, toujours sur vous."),
  P("porte-cle-bi-tag", "Porte-clé Bi Tag", 22, "porte-cle-bi-tag", "Le porte-clé à deux faces et deux liens."),
  P("support-cartes-nfc", "Support de cartes NFC", 29, "support", "Vos cartes à portée de main, et une tablette NFC."),
  P("carte-qr", "Carte QR", 9, "carte-qr", "Sans puce, pour distribuer. Les 10 : 49 €."),
  P("carte-aimantee", "Carte NFC aimantée", 25, "aimantee", "Elle se colle sur le frigo de votre client."),
  P("carte-peigne", "Carte NFC peigne", 19, "peigne", "Un vrai peigne sur le bord du bas."),
  P("carte-regle", "Carte NFC règle", 19, "regle", "Une règle de 7 cm graduée sur le bord."),
  P("carte-jauge", "Carte NFC jauge", 19, "jauge", "Une jauge de perçage de 3 à 10 mm."),
  P("carte-pied", "Carte NFC pied à coulisse", 25, "pied", "De 0 à 45 mm, imprimé en place."),
  P("carte-denudeur", "Carte NFC dénudeur", 25, "denudeur", "Quatre calibres de 1,5 à 6 mm²."),
];
/** Prix de la démo ; sur le site, ils viennent de la base. */
export const PRIX = { ...Object.fromEntries([...PHARES, ...AUTRES].map((p) => [p.c, p.p])), groupe: 19, abo: "2,90", cadeau: 99, min: 9, max: 69, souvenir: 19, site: 290, "site-mois": 19 };
export const donnees = [...PHARES, ...AUTRES].map(({ c, n, i, d }) => ({ c, n, i, d }));
export const METIERS = [["coiffure", "coiffure", "Coiffure, barbier et institut"], ["garage", "mecanique", "Garage et mécanique"], ["avocat", "avocat", "Juridique et notariat"], ["immobilier", "immobilier", "Immobilier"], ["restaurant", "restaurant", "Restaurant et traiteur"],
  ["batiment", "btp", "Bâtiment"], ["sante", "sante", "Santé et bien-être"], ["photo", "photo", "Photo et création"], ["sport", "coach", "Sport et coaching"], ["tech", "tech", "Tech et conseil"], ["fleuriste", "fleuriste", "Fleurs et paysage"], ["architecte", "architecte", "Architecture et décoration"], ["boutique", "commerce", "Commerce et boutique"]];
const lien = (c) => c === "carte-nfc-pro" ? 'href="CONFIGURATEUR.html"' : `href="https://shw3d.pro/produits/${c}" target="_blank" rel="noopener"`;
const prix = (p) => `<b>${p.avant ? `<s>${p.avant} €</s> ` : ""}${p.p} €</b>`;
const carte = (p, l) => `<li><a ${lien(p.c)}><div class="tuile"><img loading="lazy" alt="${p.n}" src="{{detoure:${p.i}|${l}}}"></div><h3>${p.n}</h3>${prix(p)}<p>${p.d}</p></a></li>`;
const CAT = {"presentoir-avis": "presentoirs", "carte-nfc-pro": "cartes", "carte-bi-tag": "cartes bi-tag", "pack-artisan": "packs", "pack-lancement": "packs", "carte-nfc-essentiel": "cartes", "porte-cle-nfc": "porte-cles", "porte-cle-bi-tag": "porte-cles bi-tag", "support-cartes-nfc": "presentoirs", "carte-qr": "cartes"}, FIXE = ["presentoir-avis", "carte-nfc-essentiel", "carte-qr"];
export const html = {
  catalogue: [...PHARES, ...AUTRES].map((p) => `<li data-c="${CAT[p.c] || "cartes cartes-outils"}" data-p="${p.p}"><a ${lien(p.c)}><div class="tuile"><img loading="lazy" alt="${p.n}" src="{{detoure:${p.i}|420}}"></div><h2>${p.n}</h2>${prix(p)}<p>${p.d}</p>${FIXE.includes(p.c) ? '<span class="sans">Sans abonnement</span>' : ""}</a></li>`).join("\n"),
  liens_metiers: METIERS.map(([k, , n]) => `<a href="SOLUTION.html#pro-${k}">${n}</a>`).join(" "),
  boutons_metiers: METIERS.map(([k, m, n]) => `<button type="button" data-v="pro-${k}"><div class="tuile"><img alt="" src="{{detoure:metier-${m}|300}}"></div>${n}</button>`).join(""),
  json_metiers: JSON.stringify(Object.fromEntries(METIERS.map(([k, m, n]) => [k, [n.toLowerCase(), m]]))),
  phares: PHARES.map((p) => carte(p, 480)).join("\n"), autres: AUTRES.map((p) => carte(p, 320)).join("\n"),
  metiers: METIERS.map(([k, m, n]) => `<li><a href="CONFIGURATEUR.html?metier=${k}"><div class="tuile"><img loading="lazy" alt="" src="{{detoure:metier-${m}|300}}"></div>${n}</a></li>`).join("\n"),
};
/** Galerie des fiches produit : [image, légende, couleur du plateau, modèle ouvert à la commande]. Ordre = ordre d'affichage. */
const PACK = [["carte-btp", "La carte", "#2c4a9a"], ["porte-cle-btp", "Le porte-clé", "#16907d"], ["support-btp", "Le support", "#7d2638"]];
export const GALERIE = {
  "presentoir-avis": [["presentoir", "Avis Google", "#7d2638", "v=avis"], ["presentoir-instagram", "Instagram", "#2f6a50", "v=instagram"], ["presentoir-rdv", "Rendez-vous", "#c58a1c", "v=rdv"], ["presentoir-wifi", "Wi-Fi", "#2f62c4", "v=wifi"]],
  "carte-nfc-pro": [["carte-pro", "Garage", "#16907d", "m=mecanique"], ["metier-coiffure", "Coiffure", "#b9822a", "m=coiffure"], ["metier-restaurant", "Restaurant", "#7d2638", "m=restaurant"], ["metier-btp", "Bâtiment", "#2c4a9a", "m=btp"], ["metier-fleuriste", "Fleuriste", "#4f7a55", "m=fleuriste"], ["metier-photo", "Photo", "#d8432f", "m=photo"]],
  "carte-bi-tag": [["bi-tag-recto", "Côté contact", "#d39a24"], ["bi-tag", "Côté avis", "#7d2638"]],
  "pack-artisan": [["pack-artisan", "Le pack", "#1f6f8b"], ...PACK],
  "offre-lancement-artisan": [["pack-artisan", "Le pack", "#1f6f8b"], ...PACK],
  "pack-lancement": [["pack-lancement", "Le pack", "#16907d"], ["carte-pro", "La carte NFC", "#2c4a9a"]],
  "carte-nfc-essentiel": [["essentiel", "", "#ff6410"]],
  "porte-cle-nfc": [["porte-cle", "Médaille", "#e0a526", "m=coiffure"], ["porte-cle-btp", "Étiquette", "#2c4a9a", "m=btp"], ["porte-cle-goutte", "Goutte", "#7d2638", "m=sante"], ["porte-cle-hexagone", "Hexagone", "#16907d", "m=mecanique"]],
  "porte-cle-bi-tag": [["porte-cle-bi-tag", "Côté avis", "#2f62c4"]],
  "support-cartes-nfc": [["support", "Restaurant", "#7d2638", "m=restaurant"], ["support-btp", "Bâtiment", "#1f6f8b", "m=btp"]],
  "carte-qr": [["carte-qr", "Devant", "#1f6f8b"], ["carte-qr-dos", "Au dos", "#d8432f"]],
  "carte-aimantee": [["aimantee", "", "#2f62c4"]], "carte-peigne": [["peigne", "", "#d39a24"]], "carte-regle": [["regle", "", "#2c4a9a"]],
  "carte-jauge": [["jauge", "", "#ff6410"]], "carte-pied": [["pied", "", "#2c4a9a"]], "carte-denudeur": [["denudeur", "", "#e0a526"]],
  "carte-souvenir": [["souvenir-chanson", "Notre chanson", "#e0a526", "m=souvenir_chanson"], ["souvenir-mariage", "Mariage", "#b9822a", "m=souvenir_mariage"], ["souvenir-naissance", "Naissance", "#ff7a3d", "m=souvenir_naissance"], ["souvenir-voyage", "Voyage", "#16907d", "m=souvenir_voyage"]],
};
/** Exemples de sites : couleur du fond, reprise du décor de chaque scène. Trois vues par métier dans ecrans/. */
export const ECRANS = { plombier: "#1f5c46", serrurier: "#1b4f56", menuisier: "#3d5a42", chauffagiste: "#66444d", electricien: "#131f52", couvreur: "#3a4f60", peintre: "#3d2b49", carreleur: "#7a3a2b", finitions: "#34427a", garage: "#2b3b50" };
