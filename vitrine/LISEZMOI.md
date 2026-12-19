# Nouvelle vitrine

Pages publiques de shw3d.pro (accueil, boutique, services, solution, pourquoi, cartes NFC, configurateur, ville), allumées une par une dans Admin > Vitrine. Éteinte, une page rend la main à l'ancien site. Frein d'urgence : variable Railway `VITRINE=ancienne`.

- `sources/` : textes, styles, scènes 3D, modèles et images. **C'est ici qu'on modifie.**
- `pages/` et `public/vitrine/` : fichiers construits, à commiter avec les sources, jamais modifiés à la main.
- `src/lib/vitrine/` : prix, gamme et liens écrits par le serveur (`[[p:code-produit]]`, `[[catalogue]]`…), adresses, interrupteur, formulaire.

Construire : `npm ci` dans ce dossier, puis `npm run site`. Vérifier : `npx vitest run tests/vitrine.test.ts` à la racine.

Un prix ne s'écrit jamais en chiffres dans une page : `{{p:code-produit}}`. Un produit ajouté dans l'admin apparaît tout seul dans la boutique.
