import { legal } from "@/lib/legal";

export const metadata = { title: "Politique de confidentialité — SHW3D" };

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
      <p>Données de commande : 3 ans après la dernière commande ; factures : 10 ans.</p>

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
    </>
  );
}
