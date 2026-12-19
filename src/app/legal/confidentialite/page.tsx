import { legal } from "@/lib/legal";

export const metadata = { title: "Politique de confidentialité", alternates: { canonical: "/legal/confidentialite" } };

export default function Confidentialite() {
  const L = legal();
  return (
    <>
      <h1>Politique de confidentialité</h1>
      <p>Responsable de traitement : {L.nom}, {L.adresse} — <a href={`mailto:${L.email}`} className="underline">{L.email}</a>.</p>

      <h2>1. Données collectées</h2>
      <p>
        Nom, email, téléphone, adresse de livraison le cas échéant, configuration et personnalisation de la commande
        (textes, lien encodé dans la puce NFC), historique de commandes et, si vous l&apos;acceptez, photos des
        produits réalisés.
      </p>

      <h2>2. Finalités et base légale</h2>
      <ul className="list-disc pl-5">
        <li>Exécution de la commande : fabrication, livraison, suivi, facturation (contrat)</li>
        <li>Formulaire de demande : nom, email, téléphone si vous l&apos;indiquez, message et fichiers, pour vous répondre (mesures avant contrat, à votre demande)</li>
        <li>Emails de suivi de commande et, après livraison, demande d&apos;avis (intérêt légitime)</li>
        <li>Obligations comptables : conservation des factures 10 ans (obligation légale)</li>
      </ul>

      <h2>3. Destinataires et sous-traitants</h2>
      <p>
        Ateliers SHW 3DLAB chargés de la fabrication ; Stripe (paiement) ; Resend (emails) ; Railway (hébergement, serveurs en Europe, aux Pays-Bas).
        Aucune donnée n&apos;est vendue ni utilisée à des fins publicitaires.
      </p>

      <h2>4. Photos</h2>
      <p>
        Les photos des produits réalisés sont privées par défaut. Elles ne sont publiées dans la galerie qu&apos;avec
        votre accord explicite, révocable à tout moment depuis votre espace client.
      </p>

      <h2>5. Durée de conservation</h2>
      <p>Données de commande : 3 ans après la dernière commande ; factures : 10 ans ; demandes envoyées par le formulaire, avec leurs fichiers : 12 mois.</p>

      <h2>6. Vos droits</h2>
      <p>
        Accès, rectification, effacement, opposition, portabilité : écrivez à{" "}
        <a href={`mailto:${L.email}`} className="underline">{L.email}</a>. Réclamation possible auprès de la CNIL (cnil.fr).
      </p>

      <h2>7. Cookies</h2>
      <p>
        Le site n&apos;utilise que des cookies strictement nécessaires (connexion à l&apos;espace client et au
        back-office). Aucun cookie publicitaire ni de mesure d&apos;audience.
      </p>

      <h2>8. Prospection commerciale auprès des professionnels</h2>
      <p>
        Nous pouvons contacter des professionnels (artisans, commerçants, professions libérales) pour leur présenter nos
        cartes de visite NFC et nos services de création de sites, à partir des informations professionnelles publiques
        (base SIRENE de l&apos;Insee, OpenStreetMap, site de l&apos;entreprise, fiche Google de l&apos;établissement).
        Nous pouvons aussi préparer, de notre propre initiative, une page de démonstration privée au nom de
        l&apos;entreprise, absente des moteurs de recherche et sans son logo ni ses photos. Nous notons sa première visite et si
        l&apos;animation a été vue, sans cookie. Elle est supprimée au bout
        de 30 jours, ou tout de suite depuis la page elle-même. En cas de refus, nous gardons seulement le numéro SIREN
        et l&apos;adresse email, pour ne plus écrire à cette entreprise. Base légale : notre intérêt
        légitime à faire connaître une offre en rapport avec leur activité. Données utilisées : nom de l&apos;entreprise,
        métier, ville, coordonnées professionnelles, et l&apos;historique de nos échanges. Elles sont conservées au plus
        3 ans après le dernier contact, puis supprimées. Chaque message indique comment ne plus être contacté : il suffit
        de répondre « stop » ou d&apos;écrire à <a href={`mailto:${L.email}`} className="underline">{L.email}</a>, et
        nous ne vous recontactons plus. Vous pouvez aussi accéder à vos données, les faire corriger ou supprimer à la
        même adresse.
      </p>
    </>
  );
}
