# SHW3D — Boutique officielle SHW 3DLAB

Boutique en ligne de **shw3d.pro** : cartes de visite et porte-clés **NFC configurables** (aperçu photo calculé par le
moteur SHW 3DLAB), marque-pages, clips et pièces imprimées en 3D, fabriqués sur commande dans les ateliers SHW 3DLAB.

## Ce que fait le site
- **Vitrine** (`/`) et **boutique** (`/boutique`) : produit → options → personnalisation → livraison → paiement Stripe
  (ou à la remise). Suivi de commande par lien unique, emails à chaque étape, espace client.
- **Configurateur NFC** (`/configurateur`) : 13 modèles métiers, formats de carte, 9 formes de porte-clé, pastilles NFC,
  règles de lisibilité du moteur. Aperçu = **photos du moteur de rendu 3DLAB** (bibliothèque `public/nfc-photos` +
  rendu exact de chaque configuration par les ateliers).
- **Back-office** (`/dashboard`) : commandes, produits, factures PDF numérotées, clients, codes promo, réglages, Stripe.

## Connexion avec SHW 3DLAB (postes de Steven et Hugo)
Le site ne calcule ni modèle 3D ni photo : il a besoin du moteur 3DLAB (polices, lancer de rayons). L'extension 3DLAB
`server/ext/boutique_shw3d.py` (dépôt SHW3DLAB) se connecte au site en **sortie** (aucun port à ouvrir) avec
`ATELIER_API_KEY` :

| Route (Bearer ATELIER_API_KEY) | Rôle |
|---|---|
| `POST /api/nfc/worker/next` · `done` · `fail` | file des rendus photo (configurateur + chaque commande) |
| `POST /api/atelier/commandes` | commandes à fabriquer (format 3DLAB : réglages moteur, client, livraison) |
| `POST /api/atelier/commandes/{id}` | `attribuer` (steven/hugo/nico) · `projet` (Création 3D) · `statut` (emails client) · `photo` de fin |

Côté 3DLAB, une commande NFC devient un **projet Création 3D prêt à imprimer** (pause NFC automatique), réparti par
`atelier/ateliers/repartition.py`.

## Déploiement (Railway)
1. Nouveau service depuis ce dépôt + base PostgreSQL. `railway.json` : build `npm run build`, démarrage
   `prisma migrate deploy && next start` (une seule migration initiale).
2. Variables : voir `.env.example` (au minimum `DATABASE_URL`, `SESSION_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`,
   `ATELIER_API_KEY`, `NEXT_PUBLIC_APP_URL`).
3. Domaine : Settings → Networking → Custom Domain `shw3d.pro` (et `www.shw3d.pro`), puis chez le registrar les
   enregistrements CNAME/ALIAS indiqués par Railway.
4. Au premier démarrage, la boutique SHW3D, son pack NFC et le compte admin sont créés automatiquement.

## Code
Next.js 15 (App Router), Prisma/PostgreSQL, Stripe Connect, Resend, pdfkit. Noms internes hérités (base neuve) :
`Booking` = commande, `Service` = produit, `ServiceAddon` = option, `Business` = boutique.
Tests : `npm test`. Photos du configurateur : `python tools/shw_render_worker.py --bibliotheque public/nfc-photos`.
