// Tout ce que la page emprunte à la boutique : une seule source pour les modèles, les prix et les règles.
export { MODELES, POLICES, PICTOS, FORMATS, FORMES, PASTILLES, PLAQUES, VARIANTES, SURFACES, METHODES_LOGO, SOUVENIRS, SUPPLEMENT_CARBONE, SUPPLEMENT_GRATTOIR, SUPPLEMENT_LED, RULES,
  LIEN_MANQUANT, LIEN_SOUVENIR, QR_TROP_PETIT, VUES, VUE_LABEL, nfcConfigSchema, defaultConfig, applyModele, applyVariante, modelesDe, cleSouvenir, couleurs, legibilite, sansQrAuDos, layoutFor, dims, lignesImprimees,
  supplement, libraryPhotos, vignetteModele, vignetteConfig, productImage, profilEffectif, toEngineSettings, nomExemple, contrasteCouleurs, objetOf, OBJETS } from "@/lib/nfc-catalog";
export { COULEURS, FINITIONS, couleurParId, pastilleCss, supplementCouleurs } from "@/lib/nfc-couleurs";
export { paliers, prixUnitaire, prochainPalier, libellePalier } from "@/lib/prix";
export { applyOffers } from "@/lib/offers";
export { urlRechercheBan, depuisBan, formaterAdresse, validerManuelle, PAYS_DEFAUT } from "@/lib/adresse";
export { profilSchema } from "@/lib/contact";
export { configPour, objetProduit } from "@/lib/commande-config";
export { carteVersCommande, MODELE as METIER_VERS_MODELE, COULEUR as COULEUR_COURTE } from "@/lib/vitrine/carte";
export { formatCents, formatEuros } from "@/lib/utils";
export { track } from "@/lib/track";
/** Ce que montrent les photos des fiches (photos_transparentes.py, photos_souvenir.py, packs.py) : [modèle, fond, relief], par vue de GALERIE (produits.mjs ; clé = son « v= » ou « m= »).
 *  La première est celle affichée à l'arrivée sur la fiche. « Personnaliser » ouvre l'objet avec ces réglages. */
export const FICHES = {
  // jamais un départ plus cher que le prix affiché sur la fiche : l'or soie (+3 €) des photos devient sable mat, et reste proposé aux couleurs
  "presentoir-avis": { avis: ["restaurant", "creme", "bordeaux"], instagram: ["fleuriste", "blanc", "vert-sauge"], rdv: ["coiffure", "noir", "sable-mat"], wifi: ["commerce", "blanc", "corail"] },
  "carte-nfc-pro": { mecanique: ["mecanique", "orange", "gris-anthracite"], coiffure: ["coiffure", "noir", "sable-mat"], restaurant: ["restaurant", "creme", "bordeaux"], btp: ["btp", "noir", "jaune-chantier"], fleuriste: ["fleuriste", "blanc", "vert-sauge"], photo: ["photo", "noir", "blanc"] },
  "carte-bi-tag": { coiffure: ["coiffure", "vert-sapin", "sable-mat"] }, "pack-artisan": { btp: ["btp", "jaune-chantier", "noir"] }, "offre-lancement-artisan": { btp: ["btp", "jaune-chantier", "noir"] }, "pack-lancement": { mecanique: ["mecanique", "orange", "gris-anthracite"] },
  "carte-nfc-essentiel": { tech: ["tech", "bleu", "bleu"] }, "carte-qr": { commerce: ["commerce", "corail", "blanc"] }, "porte-cle-bi-tag": { commerce: ["commerce", "turquoise", "blanc"] },
  "porte-cle-nfc": { coiffure: ["coiffure", "terracotta-mat", "creme"], btp: ["btp", "jaune-chantier", "noir"], sante: ["sante", "vert-eau", "blanc"], mecanique: ["mecanique", "orange", "gris-anthracite"] },
  "support-cartes-nfc": { restaurant: ["restaurant", "creme", "bordeaux"], btp: ["btp", "jaune-chantier", "noir"] },
  "carte-aimantee": { aimant: ["outil_aimant", "blanc", "bleu"] }, "carte-peigne": { peigne: ["outil_peigne", "bleu-nuit", "sable-mat"] }, "carte-regle": { regle: ["outil_regle", "jaune-chantier", "noir"] },
  "carte-jauge": { jauge: ["outil_jauge", "gris", "noir"] }, "carte-pied": { pied: ["outil_pied", "orange", "noir"] }, "carte-denudeur": { denudeur: ["outil_denudeur", "blanc", "bleu"] },
  "carte-souvenir": { souvenir_chanson: ["souvenir_chanson", "noir", "rouge"], souvenir_mariage: ["souvenir_mariage", "vert-sapin", "creme"], souvenir_naissance: ["souvenir_naissance", "bleu", "blanc"], souvenir_voyage: ["souvenir_voyage", "bleu-nuit", "blanc"] },
};
/** Noms montrés au client à la place de ceux de l'atelier (« Segoe UI gras », « NTAG213 », « US 89 × 51 ») ; l'atelier garde les siens. */
export const ECRITURES = { arial_black: "Très épaisse", impact: "Affiche", comic_gras: "Bande dessinée", script: "À la main, penchée", gabriola: "Calligraphie ancienne", manuscrite: "À la main", verdana_gras: "Large", georgia_gras: "Classique élégante", georgia_italique: "Classique penchée",
  palatino_gras: "Livre ancien", constantia_gras: "Livre, douce", cambria_gras: "Livre, nette", segoe_gras: "Moderne", calibri_gras: "Simple et ronde", candara_gras: "Douce", pacifico: "Pinceau", lobster: "Enseigne", titan: "Grosse et ronde", luckiest: "Dessin animé", bangers: "Super-héros", righteous: "Rétro", bebas: "Haute et étroite", marker: "Feutre", chewy: "Gourmande", bungee: "Grande enseigne" };
export const PUCES = { rond30: "Grande", rond25: "Moyenne (conseillée)", rond20: "Petite", rond18: "Très petite", rond12: "Minuscule", carre25: "Moyenne, carrée", carre18: "Petite, carrée", jeton25: "Moyenne, épaisse" };
export const TAILLES = { eu: "Carte de visite, 85 × 55 mm", cb: "Carte bancaire, 85,6 × 54 mm", us: "Carte américaine, 89 × 51 mm", jp: "Grande carte, 91 × 55 mm", carre: "Carrée, 65 × 65 mm", mini: "Petite et fine, 70 × 28 mm" }, HAUTEURS = { a6: "En hauteur, 105 × 148 mm", carre: "Carrée, 120 × 120 mm" };
