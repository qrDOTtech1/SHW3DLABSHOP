# Nouvelle vitrine

Pages publiques de shw3d.pro (accueil, boutique, services, solution, pourquoi, cartes NFC, configurateur, ville, fiches produit, création de site, liste des exemples), allumées une par une dans Admin > Vitrine. Éteinte, une page rend la main à l'ancien site. Frein d'urgence : variable Railway `VITRINE=ancienne`.

- `sources/` : textes, styles, scènes 3D, modèles et images. **C'est ici qu'on modifie.**
- `pages/` et `public/vitrine/` : fichiers construits, à commiter avec les sources, jamais modifiés à la main.
- `src/lib/vitrine/` : prix, gamme et liens écrits par le serveur (`[[p:code-produit]]`, `[[catalogue]]`…), adresses, interrupteur, formulaire.

Nouveau configurateur (`sources/creer/`, page « creer », adresse `/configurateur?produit=<code>`) : il s'allume produit par produit dans Admin > Vitrine, rangé dans `vitrine_reglages.pages` sous la forme `creer:<code>`. Allumé, tous les anciens liens du produit y mènent (`creerPour` dans `src/lib/vitrine/routes.ts`) ; éteint, ou page pas construite, l'ancien parcours répond. Il part au serveur par `POST /api/commande`, qui appelle la même action que l'ancien parcours. Vérifier : `npx vitest run tests/creer.test.ts`.

Construire : `npm install` dans ce dossier (pas de fichier de verrou suivi), puis `npm run site`. Vérifier : `npx vitest run tests/vitrine.test.ts` à la racine.

Un prix ne s'écrit jamais en chiffres dans une page : `{{p:code-produit}}`. Un produit ajouté dans l'admin apparaît tout seul dans la boutique.

Fiches produit : textes, prix et données Google viennent de `src/lib/fiche.ts` (commun à l'ancienne page). Photos, légendes, couleurs et modèle ouvert à la commande : `GALERIE` dans `sources/produits.mjs` ; un produit absent de cette liste garde sa photo habituelle. Photos refaites en grand avec `photos_transparentes.py`, `photos_souvenir.py` et `packs.py`. Captures des dix sites : `sources/ecrans/`.

Guides et outil gratuit : textes dans `src/lib/guides.ts`, page écrite par `src/lib/vitrine/texte.ts` dans l'habillage `sources/texte.html`. L'outil « lien et QR code d'avis Google » est dans `sources/outil-avis.html` et `outil-avis.js` ; la lecture du lien est dans `lien-avis.mjs` (`tests/guides.test.ts`). Ces pages ne passent pas par Admin > Vitrine. Sous Windows, les sources doivent être en fins de ligne LF avant de construire, sinon « non remplacé {{bouton… ».
