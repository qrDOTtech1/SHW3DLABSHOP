import { z } from "zod";

/** Carte de contact numérique : ce qui s'affiche quand on scanne le QR / approche le téléphone de la puce. */
const url = z.string().trim().max(300).refine((v) => !v || /^https?:\/\/\S+$/i.test(v), "Lien invalide (https://…)").default("");
export const profilSchema = z.object({
  nom: z.string().trim().max(80).default(""),
  metier: z.string().trim().max(80).default(""),
  entreprise: z.string().trim().max(80).default(""),
  telephone: z.string().trim().max(30).default(""),
  email: z.string().trim().max(120).refine((v) => !v || /^\S+@\S+\.\S+$/.test(v), "Email invalide").default(""),
  site: url,
  adresse: z.string().trim().max(200).default(""),
  instagram: z.string().trim().max(120).default(""),
  facebook: z.string().trim().max(200).default(""),
  linkedin: z.string().trim().max(200).default(""),
  tiktok: z.string().trim().max(120).default(""),
  avis: url,                                            // page d'avis Google
  rdv: url,                                             // prise de rendez-vous
  message: z.string().trim().max(240).default(""),
  couleur: z.string().regex(/^(#[0-9a-fA-F]{6})?$/).default(""),   // vide = couleurs de la carte
  logoId: z.string().uuid().optional(),
  photoId: z.string().uuid().optional(),                 // photo de profil
  couvertureId: z.string().uuid().optional(),            // image de fond (bandeau du haut)
});
export type Profil = z.infer<typeof profilSchema>;

export const contactSchema = z.object({
  mode: z.enum(["carte", "lien"]).default("carte"),
  profil: profilSchema.default({}),
});
export type Contact = z.infer<typeof contactSchema>;

function handle(v: string, base: string) {
  const s = v.trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) return s;
  return base + s.replace(/^@/, "");
}

/** Réseaux renseignés -> [{ nom, url }] (accepte « @pseudo » ou un lien complet). */
export function reseaux(p: Profil) {
  return [
    ["Instagram", handle(p.instagram, "https://instagram.com/")],
    ["Facebook", handle(p.facebook, "https://facebook.com/")],
    ["LinkedIn", handle(p.linkedin, "https://www.linkedin.com/in/")],
    ["TikTok", handle(p.tiktok, "https://www.tiktok.com/@")],
  ].filter(([, u]) => u).map(([nom, url]) => ({ nom, url }));
}

function echap(v: string) {
  return v.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/[,;]/g, (c) => "\\" + c);
}

/** Fiche contact (vCard 3.0) : le bouton « Ajouter aux contacts » la télécharge, le téléphone propose de l'enregistrer. */
export function vcard(p: Profil, pageUrl?: string): string {
  const [prenom, ...reste] = p.nom.trim().split(/\s+/);
  const lignes = [
    "BEGIN:VCARD", "VERSION:3.0",
    `N:${echap(reste.join(" "))};${echap(prenom ?? "")};;;`, `FN:${echap(p.nom || p.entreprise || "Contact")}`,
    p.entreprise && `ORG:${echap(p.entreprise)}`, p.metier && `TITLE:${echap(p.metier)}`,
    p.telephone && `TEL;TYPE=CELL,VOICE:${p.telephone.replace(/[^\d+]/g, "")}`,
    p.email && `EMAIL;TYPE=INTERNET:${p.email}`,
    p.site && `URL:${p.site}`, p.adresse && `ADR;TYPE=WORK:;;${echap(p.adresse)};;;;`,
    ...reseaux(p).map((r) => `X-SOCIALPROFILE;TYPE=${r.nom.toLowerCase()}:${r.url}`),
    pageUrl && `NOTE:${echap(`Carte de visite : ${pageUrl}`)}`,
    "END:VCARD",
  ].filter(Boolean);
  return lignes.join("\r\n") + "\r\n";
}
