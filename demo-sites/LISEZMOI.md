# Recette d'un site de métier en 3D

Trois fichiers par métier, rien d'autre à toucher :
1. `../demos-2027/metiers/<metier>.mjs` : version 2D interactive (secours et premier affichage). Modèle : les trois métiers dans `../demos-2027/generer.mjs`.
2. `scenes/<metier>.js` : scène 3D, pilotée par le défilement. Modèle : `scenes/serrurier.js`, règles en tête de `socle.js`.
3. `recits/<metier>.mjs` : 5 ou 6 étapes de texte.

Fabriquer : `node generer.mjs <metier>` dans `demos-2027`, puis dans `demos-3d`.
Voir : http://localhost:8931/demos-3d/<metier>.html (console : `window.__s.poser(0.5)` place la scène).
Ajouter `#lent` à l'adresse simule une 3D prête après 13 secondes : la 2D doit rester.
