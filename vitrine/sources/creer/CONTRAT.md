# Nouveau configurateur « créer » : contrat commun

But : le client ne voit plus jamais l'ancien écran (`src/app/b/[slug]/order-wizard.tsx`). Un seul parcours, dans le style immersif de la vitrine :
**dessiner → photos exactes et lien du scan → livraison et coordonnées → Stripe**. L'objet 3D reste à l'écran du début à la fin.
Produits : les 17 (carte NFC Pro d'abord). Les commandes, l'espace client, l'admin et l'export 3DLAB gardent EXACTEMENT le même format.

## Règles qui ne se discutent pas (demandes de Steven, le propriétaire)
- « Accessible à un nerd comme à un artisan qui part bientôt à la retraite » : prioritaire sur les effets. Tout se fait avec UN doigt et des boutons ÉCRITS. Les gestes sont un raccourci, jamais une obligation. Chaque geste a son bouton avec du texte : Agrandir, Réduire, Retourner, Recentrer, Annuler, Rétablir. Pas d'icône seule.
- Chemin par défaut : une question à la fois (Votre nom ? Votre métier ? Votre logo ? Vos couleurs ?), avec Suivant et Retour. À côté : « Modifier en touchant la carte » (plein écran libre). On peut commander en écrivant seulement son nom et son numéro.
- Textes ≥ 17 px, boutons ≥ 48 px bien espacés, contraste AA au moins, texte agrandi à 130-200 % supporté, 320 px de large supporté. Champs ≥ 16 px.
- Mots de tous les jours : « dessin » (pas pictogramme), « écriture » (pas police), pas de jargon ni d'anglais. Vouvoiement, formulation neutre, SANS point médian. Jamais « à vie ». Ne pas promettre Apple Wallet. Formule du scan : « une notification s'affiche, on la touche ».
- Rien ne se perd : Annuler toujours là, sauvegarde automatique sur l'appareil (localStorage, repli silencieux si refusé), on retrouve sa carte le lendemain. Retour possible à chaque étape.
- Sortie humaine visible : « Besoin d'aide ? Écrivez-nous » (/services#contact-carte) et « Envoyez votre logo, on s'occupe du reste ».
- Les erreurs disent quoi faire : « Ce nom est trop long pour la carte. Essayez sans le prénom. »
- Aucune case à cocher pour les CGV (mention discrète avec lien sous le bouton Payer). Prix toujours visible. Si le produit a `contactAbonnementCents`, la mention de `src/lib/mention-abonnement.ts` est visible avant l'achat, en petit mais lisible.
- Rien n'est demandé deux fois. « Votre logo » (produits `logoClient` seulement) est une vraie question, avec un vrai bouton.
- Bouton pour continuer TOUJOURS visible. Animations < 0,5 s, interruptibles, ne retardent jamais un clic. 2D tout de suite, 3D si prête en 13 s (`SHW_SCENE` d'amorce.js), `prefers-reduced-motion` respecté.
- Pendant le calcul des photos exactes : l'aperçu 3D DU CLIENT reste affiché, jamais la photo d'un modèle aux mauvaises couleurs.
- Plein écran dans la page (pas l'API navigateur), sortie par « Fermer », Échap ou bouton retour du téléphone, sans rien perdre. Un seul état partagé entre plein écran et questions.

## Logique existante : RÉUTILISER, jamais réécrire
`@/lib/nfc-catalog` (nfcConfigSchema, defaultConfig, applyModele, applyVariante, legibilite, lignesImprimees, supplement, couleurs, modelesDe, VARIANTES, PLAQUES, FORMES, FORMATS, SURFACES, METHODES_LOGO, SOUVENIRS…), `@/lib/nfc-couleurs`, `@/lib/prix`, `@/lib/offers`, `@/lib/adresse`, `@/lib/contact`, `@/lib/mention-abonnement`. esbuild les compile avec l'alias `@` = `<dépôt>/src`. Référence du comportement : `order-wizard.tsx` et `src/components/nfc-configurator.tsx`.
L'état du client EST un `NfcConfig` (`cfg`) : ce qui part au serveur est le même objet que l'ancien parcours. Le serveur recalcule toujours le prix.

## Fichiers et responsables (ne toucher QUE les siens)
Tout est dans `D:/SHW3D-VITRINE`. Pas de commit, pas de `git stash/reset/checkout`, ne jamais lancer `construire.mjs --site` (il efface public/vitrine) : pour essayer, petit script esbuild vers un dossier `D:/creer-<role>/`.

**GABARITS** — `vitrine/sources/creer/{exporter_gabarits.py,compose.js,logo.js,ecritures.js}`, `vitrine/sources/modeles/gabarits-*.json`
**SCENE** — `vitrine/sources/creer/scene.js`
**PAGE** — `vitrine/sources/creer.html`, `vitrine/sources/creer/{creer.css,page.js,etat.js,reseau.js,catalogue.js}`
**SERVEUR** — `src/lib/commande-config.ts`, `src/app/api/commande/route.ts`, `src/lib/vitrine/{routes.ts,rendu.ts,etat.ts,produits-creer.ts}`, `src/app/vitrine/[page]/route.ts`, `src/middleware.ts`, `src/app/dashboard/vitrine/*`, `order-wizard.tsx` (extraction de configPour seulement), `vitrine/sources/construire.mjs`, `tests/creer.test.ts`

## Interfaces
Unité mm, origine au centre de la face, Y vers le haut, Z vers le lecteur. `Poly = [exterieur, ...trous]`, chaque anneau = `[[x,y],…]` fermé implicitement.

### compose.js (GABARITS) — sans DOM, testable dans Node
```js
export async function charger(cfg)            // charge gabarit et écritures nécessaires (import() dynamique par objet) ; à attendre avant composer
export function composer(cfg, { logo = null, face = "recto" } = {})
// logo : null | Poly[] normalisés (voir logo.js)
// -> { objet, w, h, ep,                      // dimensions hors tout et épaisseur de la plaque
//      contour: Poly,                        // silhouette (trou d'anneau compris)
//      couches: [{ z0, z1, coul: "fond"|"accent", polys: Poly[], zone }],   // relief et gravures AU-DESSUS ou DANS la face demandée ; z relatif au dessus de la plaque (0 = surface, >0 relief, <0 gravure)
//      zones: [{ id, champ, libelle, x, y, w, h }],   // rectangles touchables. id : nom, ligne2, ligne3, dessin, logo, qr, onde, etoiles, appel, decor, fond
//      solide: null | { type: "presentoir"|"support", ... } }                // socle du présentoir, bloc du support : de quoi le reconstruire en 3D
export function svg(cfg, opts)                // aperçu 2D fidèle (string <svg>), vraies couleurs, utilisé tout de suite et sans 3D
```
Fidélité : la composition de CHAQUE modèle (13 métiers, porte-clés, présentoirs, supports, souvenirs, outils, recto_verso) doit ressembler à la photo du moteur 3DLAB (placement du texte, dessin, bandeaux, cadres, motifs, QR, ondes). On exporte les décors et les emplacements depuis le moteur (`C:/Users/Super/OneDrive/Bureau/ATELIER-3D`, LECTURE SEULE, python `C:/Users/Super/OneDrive/Bureau/DAVINBOT-V2/.venv/Scripts/python.exe`). Les polices Windows (Segoe, Georgia, Impact…) ne doivent PAS être publiées : équivalents libres via @fontsource (Selawik ou Open Sans pour Segoe, Gelasio pour Georgia, Carlito pour Calibri, Caladea pour Cambria, Anton pour Impact, Archivo Black…), fichiers exacts pour Pacifico, Lobster, Titan One, Luckiest Guy, Bangers, Righteous, Bebas Neue, Permanent Marker, Chewy, Bungee.

### logo.js (GABARITS)
```js
export async function vectoriser(source /* File|Blob */, { methode = "auto", inverse = false } = {})  // -> { polys: Poly[] (boîte 1×1 centrée, proportions gardées), avertissement: ""|string }
```
Même esprit que les méthodes du moteur (METHODES_LOGO) ; PNG, JPG, WebP, SVG.

### scene.js (SCENE) — three.js via ../commun.js (T, filament, piece, puce, studio, soleil, moteur, rectangle, jalons, lisse, borne, mix)
```js
export async function creerScene({ toile, S /* interrupteur SHW_SCENE */, etroit /* MediaQueryList */ })
// -> {
//  montrer({ recto, verso, couleurs: { fond, accent } }),   // deux résultats de composer() + Couleur ; met à jour sans à-coup (relief qui « pousse »)
//  etape("dessin"|"photos"|"livraison"|"merci"),            // mise en scène de l'objet pour chaque étape
//  cadrer({ x, y, w, h }),                                  // rectangle de l'écran (fractions 0..1) où l'objet doit tenir : la page dit où il y a de la place
//  face("recto"|"verso"), viser(idZone|null),               // viser : centre l'élément, de face, lisible ; null : vue normale
//  plein(bool), zoom(facteur), recentrer(), retourner(),
//  surChoix(fn(idZone, face)), surVue(fn({ bouge, zoom, face })), eclairer(idZone|null), reperes(bool),
//  image()  -> dataURL PNG transparent de l'objet (pour le récapitulatif)
// }
```
Gestes : 1 doigt = tourner avec léger élan ; toucher court = choisir un élément ; 2 doigts = pincer (zoom autour des doigts), pivoter, déplacer la vue ; double toucher = zoomer sur l'élément puis revenir ; molette / pavé tactile, glisser, flèches, + et −. Bornes : l'objet ne sort jamais de l'écran. Les gestes changent la VUE, jamais l'objet. Le pincement ne zoome pas la page et ne déclenche ni retour ni rafraîchissement (en plein écran) ; hors plein écran la page défile normalement au doigt (touch-action: pan-y) et le zoom d'accessibilité reste possible. Rendu seulement quand quelque chose bouge. Zones touchables ≥ 44 px réels au doigt.

### Données écrites par le serveur dans la page (SERVEUR)
`<script type="application/json" id="donnees">[[json_creer]]</script>` :
```ts
{ slug, stripe: boolean, politique: string|null, offres: OfferLike[],
  produit: Product (même forme que le type Product d'order-wizard.tsx),
  mention: { sans, texte, precision } | null, famille: { code, nom, prix, image, pret: boolean }[] /* autres produits */ }
```
Adresse : `/configurateur?produit=<code>&m=<modele>&v=<variante>` ; sans `produit` : carte-nfc-pro. `&metier=` `&fond=` `&deco=` (anciens liens de la vitrine, clés de `src/lib/vitrine/carte.ts`) restent compris, ainsi que `localStorage["shw-carte"]` (ancien brouillon).
`ouvrir=1` (lien d'une fiche) : l'objet s'ouvre comme sur la photo affichée, réglages dans `FICHES` (catalogue.js), une entrée par vue de `GALERIE` (produits.mjs) : toute nouvelle photo de fiche s'ajoute aux deux. Sans `m` ni `v` (aucune vignette touchée), un dessin déjà commencé est gardé.

### Commande (SERVEUR) — `POST /api/commande`
Corps JSON = exactement l'`input` de `createPublicOrder` (src/app/b/[slug]/actions.ts). Réponse `{ url }` (Stripe ou page de confirmation) ou `{ erreur }`. Même origine exigée, 64 Ko au plus, appelle `createPublicOrder` sans rien recalculer soi-même. Photos : `POST /api/nfc/render` (corps = cfg, 30/h/IP), suivi `GET /api/nfc/render/<hash>`, images `/api/nfc/render/<hash>/<vue>`. Logo : `POST /api/upload` champ `fichier` -> `{ id }` (2 Mo, PNG/JPG/WebP/SVG).

## Style
Reprendre `vitrine/sources/commun.css` (Bricolage Grotesque, affiche condensée, orange #ff6410, thème sombre par défaut et clair) et l'esprit de `configurateur.html` : scène plein cadre teintée par la couleur choisie, même barre de prix à chaque étape. Pas de formulaire classique après le dessin : l'objet se retourne pour le lien, se pose pour les photos, part en livraison.

## Deux règles ajoutées (à vérifier par l'assembleur et les relecteurs)
1. **Une seule commande par dessin, seulement tant qu'elle n'est PAS payée.** Après paiement, la même personne peut racheter exactement la même carte (nouvelle clé d'essai, même si le dessin n'a pas changé ; y compris en revenant plus tard ou depuis un autre onglet). Avant paiement, si le dessin, la quantité, le client ou l'adresse changent : l'ancienne page Stripe est EXPIRÉE D'ABORD, puis seulement l'ancienne commande est annulée ou mise à jour, pour qu'on ne puisse jamais payer l'ancien contenu ou l'ancien prix. Ordre obligatoire : relire la session chez Stripe ; si elle est `complete` ou `paid`, ou si l'expiration échoue parce qu'elle vient d'être payée, la commande est considérée comme PAYÉE (webhook en retard compris) : on n'y touche plus et on mène à sa page de confirmation. Stripe injoignable : on ne modifie rien, message « Réessayez dans un instant ».
2. **Aucun exemple ne part à l'impression.** Un texte d'exemple (noms d'exemple des modèles, « 04/05/06 00 00 00 00 », métiers d'exemple) jamais écrit ni confirmé par la personne est bloqué, dans la page ET au serveur pour le nouveau parcours (`/api/commande`), avec un message simple : « Écrivez votre numéro, ou laissez la ligne vide. » Attention à ne pas bloquer quelqu'un qui porte vraiment ce nom et l'a écrit : la page dit ce qui a été écrit, le serveur ne bloque que les numéros manifestement faux (suite de zéros) et les textes non confirmés. Métiers proposés : formes qui conviennent à tout le monde (« Cabinet d'avocat », « Salon de coiffure », « Entreprise d'électricité », « Cabinet de kinésithérapie »…), jamais accordées, toujours modifiables, écrites seulement si la personne les touche.
