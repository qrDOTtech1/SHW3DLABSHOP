/**
 * Posts Google Business Profile : fonctions pures (sans base ni réseau), testées dans tests/posts-google.test.ts.
 * Lecture du plan rédigé par la session commerciale (POSTS_GOOGLE_BUSINESS.md), planification le mardi 08:00
 * heure de Paris, règle du présentoir d'avis Google, contrôle de longueur.
 */

export const FICHES = { idf: "Île-de-France (Steven)", vannes: "Vannes (Hugo)", les_deux: "Les deux fiches" } as const;
export type Fiche = keyof typeof FICHES;
export const estFiche = (v: string): v is Fiche => v in FICHES;

export const STATUTS_POST = { programme: "Programmé", envoi: "Envoi en cours", publie: "Publié", echec: "Échec", annule: "Annulé" } as const;
export type StatutPost = keyof typeof STATUTS_POST;

export const TEXTE_MAX = 1500;
export const TEXTE_LISIBLE = 300;

/** Contrôle de longueur : erreur au-delà de 1500 caractères (limite Google), avertissement au-delà de 300 (lecture mobile). */
export function verifierTexte(texte: string): { longueur: number; erreur?: string; avertissement?: string } {
  const longueur = [...texte.trim()].length;
  if (longueur === 0) return { longueur, erreur: "Le texte est vide." };
  if (longueur > TEXTE_MAX) return { longueur, erreur: `Texte trop long : ${longueur} caractères (${TEXTE_MAX} au maximum).` };
  if (longueur > TEXTE_LISIBLE) return { longueur, avertissement: `${longueur} caractères : au-delà de ${TEXTE_LISIBLE}, le texte est coupé sur mobile (« Plus »).` };
  return { longueur };
}

/** Lien d'image accepté par Buffer : URL absolue en https. */
export function imageValide(url: string): boolean {
  try { return new URL(url).protocol === "https:"; } catch { return false; }
}

// ───────────────────────── Fuseau Europe/Paris ─────────────────────────

const TZ = "Europe/Paris";

/** Décalage (ms) de Paris par rapport à UTC à l'instant donné (+1 h l'hiver, +2 h l'été). */
function decalageParis(instant: number): number {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", {
    timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(new Date(instant)).map((x) => [x.type, x.value]));
  const commeUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return commeUtc - Math.floor(instant / 1000) * 1000;
}

/** Date UTC correspondant à une heure murale de Paris (mois 1-12). */
export function heureParis(annee: number, mois: number, jour: number, heure = 0, minute = 0): Date {
  const mur = Date.UTC(annee, mois - 1, jour, heure, minute);
  let t = mur - decalageParis(mur);
  t = mur - decalageParis(t);            // second passage : correct autour des changements d'heure
  return new Date(t);
}

/** Composantes de la date murale de Paris pour un instant donné. */
export function partiesParis(d: Date): { annee: number; mois: number; jour: number; heure: number; minute: number; joursemaine: number } {
  const local = new Date(d.getTime() + decalageParis(d.getTime()));
  return {
    annee: local.getUTCFullYear(), mois: local.getUTCMonth() + 1, jour: local.getUTCDate(),
    heure: local.getUTCHours(), minute: local.getUTCMinutes(), joursemaine: local.getUTCDay(),
  };
}

/** Valeur d'un champ <input type="datetime-local"> lue comme heure de Paris. */
export function lireDateLocaleParis(v: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(v.trim());
  return m ? heureParis(+m[1], +m[2], +m[3], +m[4], +m[5]) : null;
}

/** Inverse : instant → valeur pour <input type="datetime-local"> en heure de Paris. */
export function versDateLocaleParis(d: Date): string {
  const p = partiesParis(d);
  const z = (n: number) => String(n).padStart(2, "0");
  return `${p.annee}-${z(p.mois)}-${z(p.jour)}T${z(p.heure)}:${z(p.minute)}`;
}

/**
 * Prochain mardi 08:00 (Paris) strictement après le jour courant à Paris :
 * un mardi, on vise le mardi suivant (« à partir de mardi prochain »).
 */
export function prochainMardi(maintenant: Date, heure = 8): Date {
  const p = partiesParis(maintenant);
  let ecart = (2 - p.joursemaine + 7) % 7;
  if (ecart === 0) ecart = 7;
  const j = new Date(Date.UTC(p.annee, p.mois - 1, p.jour + ecart));
  return heureParis(j.getUTCFullYear(), j.getUTCMonth() + 1, j.getUTCDate(), heure);
}

/** Mardi n semaines après le premier, toujours à 08:00 Paris (insensible aux changements d'heure). */
export function mardiPlus(premier: Date, semaines: number, heure = 8): Date {
  const p = partiesParis(premier);
  const j = new Date(Date.UTC(p.annee, p.mois - 1, p.jour + 7 * semaines));
  return heureParis(j.getUTCFullYear(), j.getUTCMonth() + 1, j.getUTCDate(), heure);
}

// ───────────────────────── Lecture du plan markdown ─────────────────────────

export type PostPlan = {
  semaine: number;
  theme: string;
  fiche: "idf" | "vannes";
  texte: string;
  lienCta: string | null;
  bouton: string | null;   // libellé du bouton dans le plan (« Acheter », « En savoir plus »…)
  photo: string | null;    // photo recommandée (description)
};

type Bloc = { texte: string; lienCta: string | null; bouton: string | null; photo: string | null; consigne: string };

const nettoyer = (s: string) => s.replace(/\*\*/g, "").replace(/`/g, "").trim();

/** Lit une section « ### Fiche … » : citation (texte du post), puis lignes Bouton / Photo, sinon consigne libre. */
function lireBloc(lignes: string[]): Bloc {
  const cite: string[] = [];
  const meta: string[] = [];
  const libre: string[] = [];
  for (const brut of lignes) {
    const l = brut.trimEnd();
    if (/^>/.test(l)) {
      const c = l.replace(/^>\s?/, "");
      if (/^\s*\*\*(Bouton|Photo|Pas de bouton)/i.test(c)) meta.push(c);
      else cite.push(c);
    } else if (l.trim()) libre.push(l.trim());
  }
  const texte = cite.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  let lienCta: string | null = null, bouton: string | null = null, photo: string | null = null;
  for (const m of meta) {
    const b = /\*\*Bouton\*\*\s*:\s*«\s*([^»]+?)\s*»\s*→\s*`?([^`\s]+)`?/i.exec(m);
    if (b) { bouton = b[1].trim(); lienCta = b[2].trim(); }
    const ph = /\*\*Photo\*\*\s*:\s*(.+)$/i.exec(m);
    if (ph) photo = nettoyer(ph[1]).replace(/\.$/, "");
  }
  return { texte, lienCta, bouton, photo, consigne: libre.join(" ") };
}

/**
 * Applique la consigne de la fiche Vannes au texte de la fiche Val-de-Marne :
 * « Identique », « Mêmes mots, remplacer « A » par « B » », « « B » à la place de « A » », « Email `x` ».
 */
export function appliquerConsigne(source: string, consigne: string): string {
  const c = consigne.trim();
  if (!c || /^identique\.?$/i.test(c)) return source;
  let t = source;
  const remplacer = (a: string, b: string) => {
    if (t.includes(a) && /^(dans|du|de|à|au|en)\s/i.test(a)) { t = t.split(a).join(b); return; }
    // « dans le Val-de-Marne » → « à Vannes » : si la forme longue manque, remplacer le cœur du lieu
    // en accordant la préposition (un département prend l'article, une ville non).
    const coeur = a.replace(/^(dans le|dans la|dans l'|du|de la|à|en)\s+/i, "");
    const coeurB = b.replace(/^(dans le|dans la|dans l'|du|de la|à|en)\s+/i, "");
    const esc = coeur.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    t = t.replace(new RegExp(`\\bdans le ${esc}`, "g"), `à ${coeurB}`)
      .replace(new RegExp(`\\bdu ${esc}`, "g"), `de ${coeurB}`)
      .replace(new RegExp(`\\bau ${esc}`, "g"), `à ${coeurB}`)
      .split(coeur).join(coeurB);
  };
  for (const m of c.matchAll(/remplacer\s*«\s*([^»]+?)\s*»\s*par\s*«\s*([^»]+?)\s*»/gi)) remplacer(m[1], m[2]);
  for (const m of c.matchAll(/«\s*([^»]+?)\s*»\s*à la place de\s*«\s*([^»]+?)\s*»/gi)) remplacer(m[2], m[1]);
  const mail = /email\s*`?([\w.+-]+@[\w.-]+\.[a-z]{2,})`?/i.exec(c);
  if (mail) t = t.replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, mail[1]);
  return t;
}

/** Lit le plan « Posts Google Business » : une entrée par semaine et par fiche, dans l'ordre du fichier. */
export function lirePlanPosts(md: string): PostPlan[] {
  const lignes = md.replace(/\r\n?/g, "\n").split("\n");
  const sortie: PostPlan[] = [];
  type Sem = { semaine: number; theme: string; fiches: { nom: string; lignes: string[] }[] };
  const semaines: Sem[] = [];
  let cur: Sem | null = null;
  let fiche: { nom: string; lignes: string[] } | null = null;
  for (const l of lignes) {
    const h2 = /^##\s+(.+)$/.exec(l);
    if (h2 && !l.startsWith("###")) {
      const s = /semaine\s+(\d+)\s*[—–:-]?\s*(.*)$/i.exec(h2[1]);
      cur = s ? { semaine: +s[1], theme: s[2].trim(), fiches: [] } : null;
      if (cur) semaines.push(cur);
      fiche = null;
      continue;
    }
    const h3 = /^###\s+(.+)$/.exec(l);
    if (h3) { fiche = cur ? { nom: h3[1].trim(), lignes: [] } : null; if (fiche) cur!.fiches.push(fiche); continue; }
    if (/^---\s*$/.test(l)) { fiche = null; continue; }
    if (fiche) fiche.lignes.push(l);
  }
  for (const s of semaines) {
    let base: Bloc | null = null;
    const blocs: { fiche: "idf" | "vannes"; bloc: Bloc }[] = [];
    for (const f of s.fiches) {
      const quelle: "idf" | "vannes" | null = /vannes/i.test(f.nom) ? "vannes" : /val-de-marne|île-de-france|ile-de-france|idf|paris/i.test(f.nom) ? "idf" : null;
      if (!quelle) continue;
      const b = lireBloc(f.lignes);
      if (quelle === "idf") base = b;
      blocs.push({ fiche: quelle, bloc: b });
    }
    for (const { fiche: q, bloc } of blocs) {
      let { texte, lienCta, bouton, photo } = bloc;
      if (!texte && base) {          // consigne de reprise de la fiche Val-de-Marne
        texte = appliquerConsigne(base.texte, bloc.consigne);
        lienCta = lienCta ?? (base.lienCta ? appliquerConsigne(base.lienCta, bloc.consigne) : null);
        bouton = bouton ?? base.bouton;
        photo = photo ?? base.photo;
      }
      if (texte) sortie.push({ semaine: s.semaine, theme: s.theme, fiche: q, texte, lienCta, bouton, photo });
    }
  }
  return sortie;
}

/** Post sur le présentoir d'avis Google (produit personnalisé pas encore en vente). */
export function estPresentoir(p: { theme?: string; texte: string; lienCta?: string | null }): boolean {
  const s = `${p.theme ?? ""} ${p.texte} ${p.lienCta ?? ""}`.toLowerCase();
  if (/pack artisan/.test(s)) return false;  // le pack le cite parmi d'autres produits : ce n'est pas un post « présentoir »
  return /présentoir|presentoir/.test(s);
}

export const NOTE_PRESENTOIR = "Annulé à l'import : le présentoir d'avis Google personnalisé n'est pas encore en vente. Réactivez-le quand il le sera.";

/** Seul un lien web en https peut servir de bouton Google (un mailto reste dans le texte). */
export const lienBouton = (l: string | null | undefined) => (l && /^https:\/\//i.test(l) ? l : null);

export type PostPlanifie = PostPlan & { publierLe: Date; statut: "programme" | "annule"; erreur: string | null };

/**
 * Planifie le plan : un mardi 08:00 Paris par semaine du plan à partir du prochain mardi, les deux fiches le même jour.
 * Les posts « présentoir » passent en dernier, statut annulé avec une note.
 */
export function planifier(posts: PostPlan[], maintenant: Date): PostPlanifie[] {
  const premier = prochainMardi(maintenant);
  const gardes = posts.filter((p) => !estPresentoir(p));
  const exclus = posts.filter((p) => estPresentoir(p));
  const ordreSemaines = [...new Set(gardes.map((p) => p.semaine))];
  const res: PostPlanifie[] = gardes.map((p) => ({ ...p, lienCta: lienBouton(p.lienCta), publierLe: mardiPlus(premier, ordreSemaines.indexOf(p.semaine)), statut: "programme", erreur: null }));
  const exclSem = [...new Set(exclus.map((p) => p.semaine))];
  for (const p of exclus) {
    res.push({ ...p, lienCta: lienBouton(p.lienCta), publierLe: mardiPlus(premier, ordreSemaines.length + exclSem.indexOf(p.semaine)), statut: "annule", erreur: NOTE_PRESENTOIR });
  }
  return res;
}

/** Bouton déduit du lien enregistré : page produit ou offre → « Acheter » (shop), sinon « En savoir plus ». */
export function boutonPourLien(lien: string): "shop" | "learn_more" {
  return /\/(produits|offre|boutique)(\/|$|\?)/i.test(lien) ? "shop" : "learn_more";
}

/** Bouton Google Business (enum Buffer GoogleBusinessPostActionType) déduit du libellé du plan. */
export function typeBouton(libelle: string | null | undefined): "shop" | "learn_more" | "order" | "book" | "signup" {
  const l = (libelle ?? "").toLowerCase();
  if (/achet|boutique/.test(l)) return "shop";
  if (/command/.test(l)) return "order";
  if (/réserv|reserv/.test(l)) return "book";
  if (/inscri/.test(l)) return "signup";
  return "learn_more";
}
