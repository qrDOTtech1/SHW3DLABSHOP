// Tout ce que la page emprunte à la boutique : une seule source pour les modèles, les prix et les règles.
export { MODELES, POLICES, PICTOS, FORMATS, FORMES, PASTILLES, PLAQUES, VARIANTES, SURFACES, METHODES_LOGO, SOUVENIRS, SUPPLEMENT_CARBONE, SUPPLEMENT_GRATTOIR, SUPPLEMENT_LED, RULES,
  LIEN_MANQUANT, LIEN_SOUVENIR, QR_TROP_PETIT, VUES, VUE_LABEL, nfcConfigSchema, defaultConfig, applyModele, applyVariante, modelesDe, cleSouvenir, couleurs, legibilite, layoutFor, dims, lignesImprimees,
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
