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
/** Noms montrés au client à la place de ceux de l'atelier (« Segoe UI gras », « NTAG213 », « US 89 × 51 ») ; l'atelier garde les siens. */
export const ECRITURES = { arial_black: "Très épaisse", impact: "Affiche", comic_gras: "Bande dessinée", script: "À la main, penchée", gabriola: "Calligraphie ancienne", manuscrite: "À la main", verdana_gras: "Large", georgia_gras: "Classique élégante", georgia_italique: "Classique penchée",
  palatino_gras: "Livre ancien", constantia_gras: "Livre, douce", cambria_gras: "Livre, nette", segoe_gras: "Moderne", calibri_gras: "Simple et ronde", candara_gras: "Douce", pacifico: "Pinceau", lobster: "Enseigne", titan: "Grosse et ronde", luckiest: "Dessin animé", bangers: "Super-héros", righteous: "Rétro", bebas: "Haute et étroite", marker: "Feutre", chewy: "Gourmande", bungee: "Grande enseigne" };
export const PUCES = { rond30: "Grande", rond25: "Moyenne (conseillée)", rond20: "Petite", rond18: "Très petite", rond12: "Minuscule", carre25: "Moyenne, carrée", carre18: "Petite, carrée", jeton25: "Moyenne, épaisse" };
export const TAILLES = { eu: "Carte de visite, 85 × 55 mm", cb: "Carte bancaire, 85,6 × 54 mm", us: "Carte américaine, 89 × 51 mm", jp: "Grande carte, 91 × 55 mm", carre: "Carrée, 65 × 65 mm", mini: "Petite et fine, 70 × 28 mm" }, HAUTEURS = { a6: "En hauteur, 105 × 148 mm", carre: "Carrée, 120 × 120 mm" };
