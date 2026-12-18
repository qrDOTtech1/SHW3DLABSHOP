/** Contenus des sites de démonstration, par métier. Écrits une fois, remplis ensuite sans aucune IA.
 *  Jamais d'affirmation invérifiable (ancienneté, avis, garanties, délais) : l'entreprise les ajoutera elle-même. */
export type ContenuMetier = {
  nom: string; titre: string; accroche: string; encre: string; fond: string; vif: string;
  services: [string, string][]; etapes: [string, string][]; dessin: string;
};

const ETAPES: [string, string][] = [
  ["Vous expliquez", "Un appel ou quelques photos suffisent pour comprendre le problème."],
  ["Vous recevez un devis", "Le prix et le détail des travaux, par écrit, avant de commencer."],
  ["Le travail est fait", "Le chantier est terminé, nettoyé et vérifié avec vous."],
];

// Dessins au trait, 400 x 400, tracés pour ce moteur.
const CADRE = '<rect x="70" y="30" width="260" height="340" rx="4"/>';
const D = {
  serrure: `${CADRE}<rect x="92" y="52" width="216" height="296"/><rect x="246" y="150" width="46" height="112" rx="8"/><circle cx="269" cy="180" r="13"/><path d="M269 180v0M262 225a7 7 0 1 1 14 0l4 22h-22z"/><path class="v" d="M269 180H168q-12 0-12 12"/><path class="v" d="M142 305h74m0 0v14m-18-14v10"/><circle class="v" cx="134" cy="305" r="17"/>`,
  fenetre: `${CADRE}<path d="M200 30v340M70 200h260"/><rect x="86" y="46" width="98" height="138"/><rect x="216" y="46" width="98" height="138"/><rect x="86" y="216" width="98" height="138"/><rect x="216" y="216" width="98" height="138"/><path class="v" d="M216 46l78 26v126l-78-14zM104 160l50-70M122 170l42-58"/><path d="M50 370h300"/>`,
  eau: `<path d="M60 90h120v60h90a40 40 0 0 1 40 40v50h-60v-30h-70v0H120v-60H60z"/><path d="M44 76h22v88H44zM240 240h80v22h-80z"/><path d="M150 90V50m-40 0h80"/><path class="v" d="M280 290c22 30 30 42 30 56a30 30 0 0 1-60 0c0-14 8-26 30-56z"/>`,
  eclair: `<rect x="60" y="60" width="280" height="280" rx="18"/><circle cx="200" cy="200" r="104"/><circle cx="160" cy="200" r="13"/><circle cx="240" cy="200" r="13"/><circle cx="200" cy="146" r="8"/><path class="v" d="M214 236l-32 46h26l-12 40 40-54h-26z"/>`,
  toit: `<path d="M30 210L200 70l170 140"/><path d="M70 190v160h260V190"/><path class="v" d="M96 188h208M118 168h164M142 148h116M166 128h68M122 188v-20m40 20v-20m40 20v-20m40 20v-20m-98-20v20m40-20v20m40-20v20"/><path d="M270 130V80h34v78M170 350v-80h60v80"/>`,
  peinture: `<rect x="70" y="60" width="220" height="76" rx="10"/><path d="M290 98h44v70H200v50"/><rect x="184" y="218" width="32" height="130" rx="8"/><path class="v" d="M84 136v56m26-56v96m26-96v34m26-34v70m26-70v20"/>`,
  carreaux: `<path d="M60 60h280v280H60zM153 60v280M247 60v280M60 153h280M60 247h280"/><path class="v" d="M153 153l47 47-47 47M247 153l-47 47 47 47M60 60l93 93M340 60l-93 93M60 340l93-93M340 340l-93-93"/>`,
  chaleur: `<rect x="60" y="110" width="280" height="190" rx="12"/><path d="M106 134v142m38-142v142m38-142v142m38-142v142m38-142v142m38-142v142M90 300v40m220-40v40"/><path class="v" d="M130 86c-14-18 14-30 0-50m70 50c-14-18 14-30 0-50m70 50c-14-18 14-30 0-50"/>`,
  auto: `<path d="M40 250l20-70q4-12 18-14l30-4 40-50q8-10 22-10h80q14 0 22 10l34 48 38 8q18 4 18 22v60H40z"/><path d="M128 162l30-38h38v38zM212 162v-38h34l26 38z"/><circle class="v" cx="112" cy="256" r="36"/><circle class="v" cx="290" cy="256" r="36"/><circle cx="112" cy="256" r="13"/><circle cx="290" cy="256" r="13"/><path d="M30 320h340"/>`,
};

export const CONTENUS: Record<string, ContenuMetier> = {
  serrurier: { nom: "Serrurerie", titre: "Une porte qui ferme. Vraiment.", accroche: "Ouverture, remplacement de serrure et pose de porte", encre: "#15202b", fond: "#eef1f3", vif: "#c98a12", dessin: D.serrure, etapes: ETAPES,
    services: [["Ouverture de porte", "Porte claquée ou clé perdue, en cherchant d'abord à ne rien abîmer."], ["Changement de serrure", "Cylindre, serrure en applique ou multipoint, adapté à votre porte."], ["Porte blindée et renfort", "Pose, blindage de la porte existante et remise en état après effraction."], ["Rideau métallique", "Réparation et motorisation pour les commerces."]] },
  menuisier: { nom: "Menuiserie", titre: "Des fenêtres et des portes ajustées au millimètre.", accroche: "Fenêtres, portes, volets et aménagements", encre: "#1d2a24", fond: "#f0f3ee", vif: "#b4552d", dessin: D.fenetre, etapes: ETAPES,
    services: [["Fenêtres et baies", "Remplacement et pose, en bois, PVC ou aluminium."], ["Portes", "Portes d'entrée et portes intérieures, posées et réglées."], ["Volets et stores", "Pose, réparation et motorisation."], ["Sur mesure", "Placards, rangements et agencements aux dimensions de la pièce."]] },
  plombier: { nom: "Plomberie", titre: "La fuite s'arrête. Le reste suit.", accroche: "Dépannage, sanitaires et salle de bains", encre: "#10283a", fond: "#ebf2f6", vif: "#0b7fab", dessin: D.eau, etapes: ETAPES,
    services: [["Recherche de fuite", "Trouver l'origine avant d'ouvrir un mur."], ["Débouchage", "Évier, douche, toilettes et canalisations."], ["Chauffe-eau", "Remplacement, entretien et mise en service."], ["Salle de bains", "Création et rénovation, de l'arrivée d'eau aux finitions."]] },
  chauffagiste: { nom: "Chauffage et climatisation", titre: "La bonne température, pièce par pièce.", accroche: "Installation, entretien et dépannage", encre: "#2b1d1a", fond: "#f5f1ee", vif: "#cf4a1c", dessin: D.chaleur, etapes: ETAPES,
    services: [["Entretien de chaudière", "Visite, réglage et attestation d'entretien."], ["Dépannage", "Panne de chauffage ou d'eau chaude."], ["Pompe à chaleur", "Étude, pose et mise en service."], ["Climatisation", "Installation et entretien pour logements et commerces."]] },
  electricien: { nom: "Électricité", titre: "Le courant passe. En toute sécurité.", accroche: "Dépannage, mise aux normes et rénovation", encre: "#1b1c2e", fond: "#f1f1f6", vif: "#d39a00", dessin: D.eclair, etapes: ETAPES,
    services: [["Panne électrique", "Recherche du défaut et remise en service."], ["Tableau électrique", "Remplacement et mise en conformité."], ["Rénovation", "Circuits, prises et éclairage, pièce par pièce."], ["Borne de recharge", "Étude de l'installation et raccordement."]] },
  couvreur: { nom: "Couverture", titre: "Un toit sain, de la tuile à la gouttière.", accroche: "Réparation, rénovation et entretien de toiture", encre: "#272324", fond: "#f3f0ee", vif: "#a8402c", dessin: D.toit, etapes: ETAPES,
    services: [["Réparation de fuite", "Tuiles, ardoises, solins et raccords."], ["Rénovation de toiture", "Dépose, support et couverture neuve."], ["Zinguerie", "Gouttières, chéneaux et descentes."], ["Nettoyage", "Démoussage et contrôle de l'état du toit."]] },
  peintre: { nom: "Peinture", titre: "Des murs nets, des bords droits.", accroche: "Peinture intérieure, façades et préparation", encre: "#20233a", fond: "#f2f2f5", vif: "#3657c9", dessin: D.peinture, etapes: ETAPES,
    services: [["Peinture intérieure", "Murs, plafonds et boiseries."], ["Préparation", "Rebouchage, enduit et ponçage avant la couleur."], ["Papier peint", "Dépose de l'ancien, pose du nouveau."], ["Façades", "Nettoyage, réparation et remise en peinture."]] },
  carreleur: { nom: "Carrelage", titre: "Des joints alignés d'un mur à l'autre.", accroche: "Sols, murs et salles de bains", encre: "#16302f", fond: "#edf3f2", vif: "#0e8074", dessin: D.carreaux, etapes: ETAPES,
    services: [["Sols", "Carrelage, grands formats et ragréage."], ["Salle de bains", "Étanchéité, faïence et douche à l'italienne."], ["Cuisine", "Crédences et plans de travail."], ["Extérieur", "Terrasses, marches et seuils."]] },
  finitions: { nom: "Rénovation", titre: "Un chantier, du premier trait à la dernière finition.", accroche: "Rénovation intérieure et finitions", encre: "#23262b", fond: "#f1f2f3", vif: "#b5621b", dessin: D.peinture, etapes: ETAPES,
    services: [["Rénovation complète", "Logement ou local, pièce par pièce."], ["Cloisons et plafonds", "Création, reprise et isolation."], ["Sols", "Parquet, carrelage et sols souples."], ["Cuisine et salle de bains", "De la dépose aux finitions."]] },
  garage: { nom: "Garage automobile", titre: "Une voiture réparée, et on vous dit pourquoi.", accroche: "Entretien, diagnostic et réparation", encre: "#1a2026", fond: "#eff1f2", vif: "#c8371f", dessin: D.auto, etapes: [["Vous prenez rendez-vous", "Par téléphone ou en ligne, au moment qui vous arrange."], ["Vous recevez un devis", "Les réparations utiles, expliquées et chiffrées avant de commencer."], ["Vous repartez", "La voiture est contrôlée et les pièces changées vous sont montrées."]],
    services: [["Entretien", "Vidange, filtres et contrôles périodiques."], ["Freins et pneus", "Remplacement, équilibrage et géométrie."], ["Diagnostic", "Voyant allumé : recherche de la cause."], ["Avant contrôle technique", "Vérification et remise en état."]] },
};
