/** Images des produits pour les moteurs de recherche : fichiers de public/photos-produits (tools/photos_google.py), textes alternatifs et légendes.
 *  Ce sont des aperçus 3D fidèles à l'objet, avec des textes d'exemple : ne jamais les présenter comme des photos de clients.
 *  Vraies photos : les ajouter dans VRAIES, elles passent devant. */
export type ImageProduit = { src: string; alt: string; legende: string; l: number; h: number };

const TAILLES: Record<string, [number, number]> = { carre: [1400, 1400], "en-situation": [1600, 900], large: [1600, 900] };
const image = (nom: string, suffixe: string, alt: string, legende: string): ImageProduit => { const [l, h] = TAILLES[suffixe] ?? [1600, 1200]; return { src: `/photos-produits/${nom}-${suffixe}.jpg`, alt, legende, l, h }; };

/** code -> [début du nom de fichier, ce que montre l'image, autre face] */
const PRODUITS: Record<string, { nom: string; objet: string; dos?: string; dosDabord?: true; face?: string }> = {
  "presentoir-avis": { nom: "presentoir-avis-google-nfc", objet: "Présentoir avis Google en relief avec QR code et puce NFC, pour restaurant" },
  "carte-nfc-pro": { nom: "carte-de-visite-nfc-personnalisee", objet: "Carte de visite NFC personnalisée pour garage, orange et anthracite, textes en relief" },
  "carte-bi-tag": { nom: "carte-nfc-deux-faces-contact-avis", objet: "Carte NFC à deux faces pour salon de coiffure, côté contact, vert et or", dos: "Carte NFC à deux faces, côté « Laissez un avis », vert et or" },
  "carte-nfc-essentiel": { nom: "carte-de-visite-nfc-simple", objet: "Carte de visite NFC simple, une couleur, bleue avec textes en relief" },
  "porte-cle-nfc": { nom: "porte-cle-nfc-personnalise", objet: "Porte-clé NFC personnalisé en forme de médaille, terracotta, ciseaux en relief" },
  "porte-cle-bi-tag": { nom: "porte-cle-nfc-deux-faces", objet: "Porte-clé NFC à deux faces, côté « Mon contact », turquoise et blanc", dos: "Porte-clé NFC à deux faces, côté « Laissez un avis », blanc", dosDabord: true },
  "support-cartes-nfc": { nom: "support-cartes-de-visite-nfc", objet: "Support de cartes de visite avec puce NFC pour restaurant, crème et bordeaux" },
  "carte-qr": { nom: "carte-de-visite-qr-code", objet: "Carte de visite QR code pour boutique, corail et blanc, textes en relief", dos: "Dos de la carte de visite, QR code en relief à scanner" },
  "carte-aimantee": { nom: "carte-de-visite-aimantee-nfc", objet: "Carte de visite aimantée pour plombier, blanche et bleue, textes en relief" },
  "carte-peigne": { nom: "carte-de-visite-barbier-peigne", objet: "Carte de visite de barbier avec un vrai peigne sur le bord, bleu nuit et or" },
  "carte-regle": { nom: "carte-de-visite-regle", objet: "Carte de visite avec règle graduée de 7 cm, jaune et noire, pour menuisier" },
  "carte-jauge": { nom: "carte-de-visite-jauge-percage", objet: "Carte de visite avec jauge de perçage de 3 à 10 mm, grise et noire, pour mécanicien" },
  "carte-pied": { nom: "carte-de-visite-pied-a-coulisse", objet: "Carte de visite avec pied à coulisse, orange et noire, pour garage" },
  "carte-denudeur": { nom: "carte-de-visite-electricien-denudeur", objet: "Carte de visite d'électricien avec dénudeur de fils, blanche et bleue" },
  "carte-souvenir": { nom: "carte-souvenir-chanson-personnalisee", objet: "Carte souvenir personnalisée « Notre chanson », disque, prénoms et date en relief" },
};
const PACKS: Record<string, ImageProduit[]> = {
  "pack-artisan": (([n, o]) => [image(n, "fond-clair", o, "Le pack complet"), image(n, "carre", o, "Le pack complet"), image(n, "large", o, "Le pack complet"),
    image(n, "carte-btp", "Carte de visite NFC pour artisan du bâtiment, jaune et noire", "La carte NFC"), image(n, "porte-cle-btp", "Porte-clé NFC assorti pour artisan, forme étiquette, jaune", "Le porte-clé"), image(n, "support-btp", "Support de cartes de visite assorti pour artisan, jaune et noir", "Le support de cartes")])(["pack-carte-nfc-porte-cle-support-artisan", "Pack pour artisan : carte NFC, porte-clé, support et cartes QR assortis, jaune et noir"]),
  "pack-lancement": (([n, o]) => [image(n, "fond-clair", o, "Le pack complet"), image(n, "carre", o, "Le pack complet"), image(n, "large", o, "Le pack complet"), image(n, "carte-pro", "Carte de visite NFC pour garage, orange et anthracite", "La carte NFC")])(["pack-carte-nfc-et-cartes-qr", "Pack d'une carte NFC et de cartes QR assorties pour garage, orange et anthracite"]),
};
/** Vraies photos, quand Steven les aura prises : code -> images. Elles passent devant les aperçus partout. */
const VRAIES: Record<string, ImageProduit[]> = {};

/** Toutes les images d'un produit ; la première montre la même face que la fiche. */
export function imagesProduit(code: string | null | undefined): ImageProduit[] {
  if (!code) return [];
  const p = PRODUITS[code], vraies = VRAIES[code] ?? [];
  if (!p) return [...vraies, ...(PACKS[code] ?? [])];
  const dos = p.dos ? [image(p.nom, "dos", p.dos, "L'autre face")] : [];
  return [...vraies, ...(p.dosDabord ? dos : []), image(p.nom, "fond-clair", p.objet, "Vue de trois quarts"), image(p.nom, "carre", p.objet, "Vue de trois quarts"), image(p.nom, "en-situation", `${p.objet}, sur une table en bois`, "Posé sur du bois"),
    image(p.nom, "de-face", `${p.objet}, vue de face`, "Vue de face"), image(p.nom, "detail", `Détail du relief : ${p.objet.charAt(0).toLowerCase()}${p.objet.slice(1)}`, "Le relief de près"), ...(p.dosDabord ? [] : dos)];
}
export const CODES_IMAGES = [...Object.keys(PRODUITS), ...Object.keys(PACKS)];

/** Grandes photos visibles sur la fiche : quatre au plus, sans répéter la même vue en plusieurs formats. */
export const photosVisibles = (code: string | null | undefined) => imagesProduit(code).filter((x) => !/-(carre|large)\.jpg$/.test(x.src) && !/-fond-clair\.jpg$/.test(x.src)).slice(0, 4);

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
/** Section de la fiche, écrite par le serveur. */
export function photosFiche(code: string | null | undefined): string {
  const l = photosVisibles(code);
  return l.length ? `<section class="suite de-pres" id="photos"><h2>De plus près</h2><p class="chapo">Aperçus 3D de l'objet, avec des textes d'exemple. Le vôtre porte vos mots et vos couleurs.</p><ul>${l.map((x) => `<li><figure><img loading="lazy" src="${x.src}" width="${x.l}" height="${x.h}" alt="${esc(x.alt)}"><figcaption>${esc(x.legende)}</figcaption></figure></li>`).join("")}</ul></section>` : "";
}

/** Textes alternatifs des images de la vitrine, par nom de fichier source (vitrine/sources/photos). */
const ALT_VITRINE: Record<string, string> = {
  presentoir: PRODUITS["presentoir-avis"].objet, "presentoir-instagram": "Présentoir NFC Instagram pour fleuriste, blanc et vert, avec QR code", "presentoir-rdv": "Présentoir NFC de prise de rendez-vous pour salon de coiffure, noir et or", "presentoir-wifi": "Présentoir NFC Wi-Fi pour boutique, blanc et corail, avec QR code",
  "carte-pro": PRODUITS["carte-nfc-pro"].objet, "bi-tag": PRODUITS["carte-bi-tag"].dos!, "bi-tag-recto": PRODUITS["carte-bi-tag"].objet, essentiel: PRODUITS["carte-nfc-essentiel"].objet,
  "porte-cle": PRODUITS["porte-cle-nfc"].objet, "porte-cle-btp": "Porte-clé NFC personnalisé en forme d'étiquette, jaune et noir", "porte-cle-goutte": "Porte-clé NFC personnalisé en forme de goutte, turquoise et blanc", "porte-cle-hexagone": "Porte-clé NFC personnalisé hexagonal, orange et anthracite", "porte-cle-bi-tag": PRODUITS["porte-cle-bi-tag"].dos!,
  support: PRODUITS["support-cartes-nfc"].objet, "support-btp": "Support de cartes de visite NFC pour artisan, jaune et noir", "carte-btp": "Carte de visite NFC pour artisan du bâtiment, jaune et noire", "carte-qr": PRODUITS["carte-qr"].objet, "carte-qr-dos": PRODUITS["carte-qr"].dos!,
  aimantee: PRODUITS["carte-aimantee"].objet, peigne: PRODUITS["carte-peigne"].objet, regle: PRODUITS["carte-regle"].objet, jauge: PRODUITS["carte-jauge"].objet, pied: PRODUITS["carte-pied"].objet, denudeur: PRODUITS["carte-denudeur"].objet,
  "pack-artisan": PACKS["pack-artisan"][0].alt, "pack-lancement": PACKS["pack-lancement"][0].alt,
  "souvenir-chanson": PRODUITS["carte-souvenir"].objet, "souvenir-mariage": "Carte souvenir de mariage personnalisée, arche, alliances et prénoms en relief", "souvenir-naissance": "Carte souvenir de naissance personnalisée, nuage à suspendre avec prénom et date", "souvenir-voyage": "Carte souvenir de voyage personnalisée, grand timbre avec montagnes et coordonnées",
  ...Object.fromEntries(Object.entries({ coiffure: "coiffeur et barbier", mecanique: "garage et mécanicien", avocat: "avocat", immobilier: "agent immobilier", restaurant: "restaurant", btp: "artisan du bâtiment", sante: "kiné et santé", photo: "photographe", coach: "coach sportif", tech: "consultant tech", fleuriste: "fleuriste", architecte: "architecte", commerce: "boutique" }).map(([k, v]) => [`metier-${k}`, `Carte de visite NFC en relief pour ${v}`])),
};
export const altVitrine = (cle: string) => ALT_VITRINE[cle] ?? "";
/** Même chose à partir du fichier construit : /vitrine/presentoir-1300.<empreinte>.webp */
export const altFichier = (src: string) => altVitrine(/\/([a-z0-9-]+)-\d+\.[0-9a-f]+\.webp$/.exec(src)?.[1] ?? "");
