import { legal } from "@/lib/legal";

export const metadata = { title: "Conditions générales de vente", alternates: { canonical: "/legal/cgv" } };

export default function CGV() {
  const L = legal();
  return (
    <>
      <h1>Conditions générales de vente</h1>
      <p>Vendeur : {L.nom}, {L.statut}, SIRET {L.siret}, {L.adresse} — <a href={`mailto:${L.email}`} className="underline">{L.email}</a>.</p>

      <h2>1. Objet</h2>
      <p>
        Les présentes conditions régissent les ventes conclues sur le site SHW3D, boutique officielle SHW 3DLAB :
        cartes de visite et porte-clés NFC, marque-pages, clips et pièces imprimées en 3D, fabriqués sur commande
        par les ateliers SHW 3DLAB. Toute commande vaut acceptation des présentes conditions.
      </p>

      <h2>2. Produits et personnalisation</h2>
      <p>
        Les produits sont fabriqués à l&apos;unité selon la configuration choisie par le client (textes, couleurs,
        forme, lien encodé dans la puce NFC). Les photos et aperçus sont des rendus calculés à partir du modèle 3D :
        de légères différences de teinte ou d&apos;aspect liées au filament et à l&apos;impression sont possibles.
        Le client est seul responsable des textes, liens et contenus qu&apos;il fournit.
      </p>

      <h2>3. Prix</h2>
      <p>
        Les prix sont indiqués en euros, toutes taxes comprises
        {L.tva ? "" : " (TVA non applicable, art. 293 B du CGI)"}. Les frais de livraison éventuels sont indiqués avant
        la validation de la commande.
      </p>

      <h2>4. Commande et paiement</h2>
      <p>
        La commande est confirmée par email. Le paiement en ligne est traité par Stripe ; lorsque le paiement en
        ligne n&apos;est pas proposé, il s&apos;effectue à la remise du produit. La fabrication démarre après
        confirmation (et paiement le cas échéant).
      </p>

      <h2>5. Fabrication et livraison</h2>
      <p>
        Le délai de fabrication indicatif est précisé sur chaque produit. Le client est informé par email du passage
        en fabrication puis de l&apos;expédition (avec numéro de suivi) ou de la mise à disposition. Le suivi de la
        commande est accessible à tout moment par le lien reçu par email.
      </p>

      <h2>6. Droit de rétractation</h2>
      <p>
        Conformément à l&apos;article L221-28, 3° du Code de la consommation, le droit de rétractation ne peut être
        exercé pour les biens confectionnés selon les spécifications du consommateur ou nettement personnalisés.
        Les produits personnalisés ne sont donc ni repris ni échangés, sauf défaut de conformité. Une commande peut
        être annulée sans frais tant que sa fabrication n&apos;a pas commencé, depuis la page de suivi.
      </p>

      <h2>7. Garanties légales</h2>
      <p>
        Les produits bénéficient de la garantie légale de conformité (articles L217-3 et suivants du Code de la
        consommation) et de la garantie des vices cachés (articles 1641 et suivants du Code civil). En cas de défaut,
        contactez-nous à {L.email} avec une photo : le produit est refait ou remboursé.
      </p>

      <h2>8. Médiation</h2>
      <p>
        En cas de litige non résolu, le client peut recourir gratuitement au médiateur de la consommation :
        {" "}{L.mediateur}. Plateforme européenne de règlement en ligne des litiges : ec.europa.eu/consumers/odr.
      </p>

      <h2>9. Données personnelles</h2>
      <p>Voir la <a href="/legal/confidentialite" className="underline">politique de confidentialité</a>.</p>

      <h2>10. Droit applicable</h2>
      <p>Les présentes conditions sont soumises au droit français.</p>
    </>
  );
}
