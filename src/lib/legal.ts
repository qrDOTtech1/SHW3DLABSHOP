/** Identité légale de la boutique : variables d'environnement LEGAL_*, sinon les valeurs officielles fournies par Steven
 *  (registre Insee / RNE, 13/12/2026). Rien d'inventé : ce qui manque reste « [à compléter] ». */
const A_COMPLETER = "[à compléter]";

export function legal() {
  const v = (k: string, officiel?: string) => process.env[k]?.trim() || officiel || A_COMPLETER;
  return {
    nom: v("LEGAL_NAME"),                // raison sociale ou nom de l'entrepreneur
    statut: v("LEGAL_STATUS", "Société créée de fait"),
    siret: v("LEGAL_SIRET", "105 111 157 00019"),
    adresse: v("LEGAL_ADDRESS", "40 rue du Bois des Joncs Marins, 94170 Le Perreux-sur-Marne"),
    email: process.env.LEGAL_EMAIL?.trim() || process.env.SHOP_EMAIL?.trim() || process.env.ADMIN_EMAIL?.trim() || A_COMPLETER,
    telephone: v("LEGAL_PHONE"),
    tva: process.env.LEGAL_VAT?.trim() || "FR63105111157",   // n° de TVA intracommunautaire
    directeur: v("LEGAL_PUBLISHER"),     // directeur de la publication
    mediateur: v("LEGAL_MEDIATOR"),      // médiateur de la consommation (nom + site)
    hebergeur: "Railway Corporation, 548 Market St PMB 68956, San Francisco, CA 94104, États-Unis — railway.com. Serveurs situés en Europe (Pays-Bas).",
  };
}
