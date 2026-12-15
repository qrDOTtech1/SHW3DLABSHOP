import { profilSchema } from "@/lib/contact";

/** Carte de contact de démonstration : ce que voit un client qui scanne une carte SHW3D. */
export const DEMO = profilSchema.parse({
  nom: "Léa Martin", metier: "Coiffeuse · Barbière", entreprise: "Atelier Léa", telephone: "06 00 00 00 00",
  email: "contact@exemple.fr", site: "https://shw3d.pro", adresse: "12 rue de la République, 69002 Lyon",
  avis: "https://shw3d.pro/guides/obtenir-plus-avis-google", rdv: "https://shw3d.pro/boutique", instagram: "@shw3d",
  message: "Ceci est une carte de démonstration : c'est exactement ce que verront vos clients en scannant votre carte.",
  couleur: "#b8860b",
});

