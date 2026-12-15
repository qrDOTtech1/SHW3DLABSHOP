import { z } from "zod";

/** Lien YouTube / Vimeo -> adresse d'intégration (null si non reconnu). */
export function videoEmbed(u: string): string | null {
  const yt = u.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`;
  const vi = u.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  return vi ? `https://player.vimeo.com/video/${vi[1]}` : null;
}

/** Bandeaux photo libres de droits (Unsplash), un par métier : public/carte-fonds/<slug>.jpg */
export const FONDS_METIER = ["coiffeur-barbier", "garage-mecanicien", "avocat-notaire", "agent-immobilier", "restaurant-traiteur", "artisan-batiment",
  "sante-bien-etre", "photographe-createur", "coach-sportif", "consultant-startup", "fleuriste-paysagiste", "architecte-decorateur", "commerce-boutique"] as const;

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
  paiement: url,                                        // lien de paiement (PayPal, Lydia, SumUp, Stripe…)
  video: url.refine((v) => !v || videoEmbed(v) !== null, "Vidéo : lien YouTube ou Vimeo"),   // vidéo de présentation
  message: z.string().trim().max(240).default(""),
  messageEn: z.string().trim().max(240).default(""),     // message affiché aux visiteurs anglophones
  whatsapp: z.string().trim().max(30).default(""),       // numéro WhatsApp (bouton « WhatsApp »)
  sms: z.boolean().default(false),                       // bouton « SMS » vers le téléphone
  horaires: z.array(z.string().trim().max(40).refine((v) => !v || plagesValides(v), "Horaires : ex. 9:00-12:00, 14:00-18:00")).max(7).default([]),   // lundi -> dimanche, vide = fermé
  theme: z.enum(["clair", "sombre", "epure"]).default("clair"),
  motif: z.enum(["degrade", "lignes", "points", "ondes", "grille", "uni"]).default("degrade"),   // fond du haut sans image (dessiné, libre de droits)
  fondMetier: z.string().default("").refine((v) => !v || (FONDS_METIER as readonly string[]).includes(v), "Bandeau inconnu"),   // photo libre de droits du métier
  galerieIds: z.array(z.string().uuid()).max(6).default([]),   // 3 à 6 réalisations
  recontact: z.boolean().default(true),                  // formulaire « Me recontacter » (cartes actives)
  couleur: z.string().regex(/^(#[0-9a-fA-F]{6})?$/).default(""),   // vide = couleurs de la carte
  logoId: z.string().uuid().optional(),
  photoId: z.string().uuid().optional(),                 // photo de profil
  couvertureId: z.string().uuid().optional(),            // image de fond (bandeau du haut)
});
export type Profil = z.infer<typeof profilSchema>;

/** « 9:00-12:00, 14h-18h30 » -> [[540, 720], [840, 1110]] (minutes depuis minuit) ; null si illisible. */
export function plages(v: string): [number, number][] | null {
  const out: [number, number][] = [];
  for (const morceau of v.split(/[,;/]|\bet\b/).map((x) => x.trim()).filter(Boolean)) {
    const m = morceau.match(/^(\d{1,2})(?:[:hH](\d{2})?)?\s*[-–à]\s*(\d{1,2})(?:[:hH](\d{2})?)?$/);
    if (!m) return null;
    const a = +m[1] * 60 + +(m[2] ?? 0), b = +m[3] * 60 + +(m[4] ?? 0);
    if (+m[1] > 24 || +m[3] > 24 || a === b) return null;
    out.push([a, b <= a ? b + 1440 : b]);          // 22h-2h : passe minuit
  }
  return out;
}
function plagesValides(v: string) { return v.trim().toLowerCase() === "fermé" || plages(v) !== null; }

export const JOURS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** Jour (0 = lundi) et minute courants dans le fuseau donné. */
export function maintenantLocal(d: Date, tz = "Europe/Paris") {
  const f = new Intl.DateTimeFormat("en-GB", { timeZone: tz, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d);
  const v = (t: string) => f.find((x) => x.type === t)?.value ?? "";
  return { jour: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(v("weekday")), minute: +v("hour") * 60 + +v("minute") };
}

/** Ouvert maintenant ? (gère les plages qui passent minuit). null = horaires non renseignés. */
export function ouvertMaintenant(horaires: string[], d = new Date(), tz = "Europe/Paris"): boolean | null {
  if (!horaires.some((h) => h.trim())) return null;
  const { jour, minute } = maintenantLocal(d, tz);
  const veille = (jour + 6) % 7;
  const auj = plages(horaires[jour] ?? "") ?? [];
  const hier = plages(horaires[veille] ?? "") ?? [];
  return auj.some(([a, b]) => minute >= a && minute < b) || hier.some(([, b]) => b > 1440 && minute < b - 1440);
}

/** Textes de la page au scan (français / anglais, selon la langue du téléphone du visiteur). */
export const TEXTES = {
  fr: { appeler: "Appeler", email: "Email", site: "Site", yAller: "Y aller", whatsapp: "WhatsApp", sms: "SMS", ajouter: "Ajouter aux contacts",
    telephone: "Téléphone", siteWeb: "Site web", adresse: "Adresse", avis: "Laisser un avis Google", rdv: "Prendre rendez-vous", payer: "Payer",
    horaires: "Horaires", ouvert: "Ouvert maintenant", ferme: "Fermé maintenant", fermeJour: "Fermé", realisations: "Réalisations",
    partager: "Partager", qr: "QR code", qrAide: "Faites scanner ce code pour partager la carte.", copie: "Lien copié",
    recontacter: "Me recontacter", recontacterAide: "Laissez vos coordonnées, je vous rappelle.", votreNom: "Votre nom",
    votreTel: "Téléphone ou email", votreMessage: "Message (facultatif)", envoyer: "Envoyer", envoye: "Merci, votre demande est envoyée.",
    fermer: "Fermer", jours: JOURS },
  en: { appeler: "Call", email: "Email", site: "Website", yAller: "Directions", whatsapp: "WhatsApp", sms: "Text", ajouter: "Save contact",
    telephone: "Phone", siteWeb: "Website", adresse: "Address", avis: "Leave a Google review", rdv: "Book an appointment", payer: "Pay",
    horaires: "Opening hours", ouvert: "Open now", ferme: "Closed now", fermeJour: "Closed", realisations: "Our work",
    partager: "Share", qr: "QR code", qrAide: "Let someone scan this code to share the card.", copie: "Link copied",
    recontacter: "Call me back", recontacterAide: "Leave your details and I will get back to you.", votreNom: "Your name",
    votreTel: "Phone or email", votreMessage: "Message (optional)", envoyer: "Send", envoye: "Thank you, your request has been sent.",
    fermer: "Close", jours: DAYS },
} as const;
export type Langue = keyof typeof TEXTES;

/** Langue du visiteur d'après l'en-tête Accept-Language (anglais seulement s'il passe avant le français). */
export function langueVisiteur(acceptLanguage: string | null | undefined): Langue {
  const l = (acceptLanguage ?? "").toLowerCase().split(",").map((x) => x.trim().slice(0, 2));
  const fr = l.indexOf("fr"), en = l.indexOf("en");
  return en >= 0 && (fr < 0 || en < fr) ? "en" : "fr";
}

/** Boutons suivis par les statistiques (clés stockées en base). */
export const ACTIONS = ["scan", "contact", "appel", "email", "site", "itineraire", "whatsapp", "sms", "avis", "rdv", "reseau", "partage", "recontact", "paiement", "modif", "reclamation"] as const;
export type Action = (typeof ACTIONS)[number];

/** Une carte est « active » (modifiable, statistiques, formulaire) pendant les mois offerts ou tant que l'abonnement est payé. */
export function carteActive(l: { modifiableJusquau: Date | null }, d = new Date()) {
  return Boolean(l.modifiableJusquau && l.modifiableJusquau > d);
}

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
    p.whatsapp && p.whatsapp.replace(/[^\d+]/g, "") !== p.telephone.replace(/[^\d+]/g, "") && `TEL;TYPE=WHATSAPP:${p.whatsapp.replace(/[^\d+]/g, "")}`,
    p.email && `EMAIL;TYPE=INTERNET:${p.email}`,
    p.site && `URL:${p.site}`, p.adresse && `ADR;TYPE=WORK:;;${echap(p.adresse)};;;;`,
    ...reseaux(p).map((r) => `X-SOCIALPROFILE;TYPE=${r.nom.toLowerCase()}:${r.url}`),
    (pageUrl || p.horaires.some((h) => h)) && `NOTE:${echap([
      p.horaires.some((h) => h) && `Horaires : ${JOURS.map((j, i) => `${j} ${p.horaires[i] || "fermé"}`).join(", ")}`,
      pageUrl && `Carte de visite : ${pageUrl}`,
    ].filter(Boolean).join("\n"))}`,
    "END:VCARD",
  ].filter(Boolean);
  return lignes.join("\r\n") + "\r\n";
}

/** Adresses des images d'une carte (?v= change quand le client remplace l'image : le cache navigateur peut être long). */
export function imagesCarte(code: string, p: Profil) {
  const src = (type: string, id?: string) => (id ? `/r/${code}/image/${type}?v=${id.slice(0, 8)}` : null);
  return {
    logoSrc: src("logo", p.logoId), photoSrc: src("photo", p.photoId),
    couvertureSrc: src("couverture", p.couvertureId) ?? (p.fondMetier ? `/carte-fonds/${p.fondMetier}.jpg` : null),
    galerieSrcs: p.galerieIds.map((id, i) => src(`galerie-${i}`, id)!),
  };
}

/** Motifs du bandeau du haut quand le client n'a pas mis d'image : dessinés à la couleur de la carte (aucun droit d'image). */
export function fondMotif(motif: Profil["motif"], couleur: string): string {
  const svg = (corps: string, t = 40) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${t}' height='${t}'>`)}${corps}${encodeURIComponent("</svg>")}")`;
  const blanc = (o: number) => `rgba(255,255,255,${o})`;
  const base = `linear-gradient(135deg, ${couleur}, ${couleur}cc 55%, #1d1d1f)`;
  switch (motif) {
    case "uni": return couleur;
    case "lignes": return `${svg(encodeURIComponent(`<path d='M-10 50 L50 -10 M10 50 L50 10 M-10 30 L30 -10' stroke='${blanc(0.14)}' stroke-width='2'/>`))}, ${base}`;
    case "points": return `${svg(encodeURIComponent(`<circle cx='10' cy='10' r='2' fill='${blanc(0.22)}'/><circle cx='30' cy='30' r='2' fill='${blanc(0.22)}'/>`))}, ${base}`;
    case "ondes": return `${svg(encodeURIComponent(`<path d='M0 20 Q20 5 40 20 T80 20' fill='none' stroke='${blanc(0.16)}' stroke-width='2'/><path d='M0 36 Q20 21 40 36 T80 36' fill='none' stroke='${blanc(0.1)}' stroke-width='2'/>`), 40)}, ${base}`;
    case "grille": return `${svg(encodeURIComponent(`<path d='M40 0 H0 V40' fill='none' stroke='${blanc(0.12)}' stroke-width='1'/>`), 24)}, ${base}`;
    default: return base;
  }
}

/** Carte encore vierge (rien de configuré) : le visiteur voit « carte en cours de configuration ». */
export function carteVierge(p: Profil) {
  return !(p.nom || p.entreprise || p.telephone || p.email || p.site || p.avis || p.rdv);
}
