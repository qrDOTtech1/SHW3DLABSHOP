/** Identité légale de la boutique : uniquement via variables d'environnement (rien d'inventé dans le code). */
const A_COMPLETER = "[à compléter]";

export function legal() {
  const v = (k: string) => process.env[k]?.trim() || A_COMPLETER;
  return {
    nom: v("LEGAL_NAME"),                // raison sociale ou nom de l'entrepreneur
    statut: v("LEGAL_STATUS"),           // ex. « Entreprise individuelle (micro-entreprise) »
    siret: v("LEGAL_SIRET"),
    adresse: v("LEGAL_ADDRESS"),
    email: process.env.LEGAL_EMAIL?.trim() || process.env.SHOP_EMAIL?.trim() || process.env.ADMIN_EMAIL?.trim() || A_COMPLETER,
    telephone: v("LEGAL_PHONE"),
    tva: process.env.LEGAL_VAT?.trim() || "",       // vide = TVA non applicable, art. 293 B du CGI
    directeur: v("LEGAL_PUBLISHER"),     // directeur de la publication
    mediateur: v("LEGAL_MEDIATOR"),      // médiateur de la consommation (nom + site)
    hebergeur: "Railway Corporation, 548 Market St PMB 68956, San Francisco, CA 94104, États-Unis — railway.com. Serveurs situés en Europe (Pays-Bas).",
  };
}
