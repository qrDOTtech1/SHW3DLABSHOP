/**
 * Admin « Cartes NFC / QR » : règles pures (sans base, testées) pour classer, filtrer, supprimer, archiver,
 * remettre à zéro et créer les cartes de l'atelier. Les actions serveur appellent ces règles avant d'écrire.
 */
import { etatOffre, limiteReclamation } from "@/lib/cartes-nfc";
import { statutPuce, type StatutPuce } from "@/lib/nfc-atelier";

/** Usage interne d'une carte créée par l'équipe (null = carte client ou carte offerte). */
export const USAGES = ["vitrine", "equipe", "lien"] as const;
export type UsageInterne = (typeof USAGES)[number];

export const MEMBRES_EQUIPE = ["Steven", "Hugo"] as const;

export type TypeCarte = "offerte_vierge" | "offerte_reclamee" | "client" | "vitrine" | "equipe" | "lien";
export const TYPES_CARTE: Record<TypeCarte, string> = {
  offerte_vierge: "Offerte, vierge",
  offerte_reclamee: "Offerte, réclamée",
  client: "Carte client",
  vitrine: "Vitrine / démo",
  equipe: "Contact de l'équipe",
  lien: "Lien court",
};

/** Ce qu'il faut savoir d'une carte pour décider (sous-ensemble de ShortLink + liens calculés). */
export type CarteEtat = {
  code: string; mode: string; usage: string | null;
  codeReclamation: string | null; customerId: string | null; bookingId: string | null; reclameeLe?: Date | null;
  premierScan: Date | null; createdAt: Date; offreJusquau?: Date | null; clics: number;
  puceEcriteLe: Date | null; puceVerifieeLe: Date | null;
  suspendu: boolean; archive: boolean;
  abonnement?: string | null; stripeSubscriptionId?: string | null;
  /** la carte est prévue pour un prospect d'une tournée courrier (Prospect.carteCode) */
  lieCourrier?: boolean;
};

export function estUsage(v: unknown): v is UsageInterne {
  return typeof v === "string" && (USAGES as readonly string[]).includes(v);
}

/** Type affiché et filtrable d'une carte. */
export function typeCarte(c: Pick<CarteEtat, "usage" | "codeReclamation" | "customerId" | "bookingId" | "mode">): TypeCarte {
  if (estUsage(c.usage)) return c.usage;
  if (c.codeReclamation) return c.customerId || c.bookingId ? "offerte_reclamee" : "offerte_vierge";
  if (c.bookingId || c.customerId) return "client";
  return c.mode === "lien" ? "lien" : "client";
}

/** La carte est entre les mains de quelqu'un (ou peut l'être) : la casser demande un avertissement clair. */
export function enCirculation(c: CarteEtat) {
  return c.clics > 0 || !!c.premierScan || !!c.customerId || !!c.reclameeLe || !!c.bookingId || !!c.puceEcriteLe || !!c.puceVerifieeLe;
}

/**
 * Suppression définitive d'une carte : seulement si elle n'a jamais servi (jamais scannée, jamais réclamée,
 * sans commande, puce jamais écrite, pas prévue dans une tournée, sans abonnement). Sinon : archiver.
 */
export function peutSupprimer(c: CarteEtat): { ok: boolean; raisons: string[] } {
  const r: string[] = [];
  if (c.clics > 0 || c.premierScan) r.push("elle a déjà été scannée");
  if (c.customerId || c.reclameeLe) r.push("elle appartient à une personne (réclamée ou rattachée)");
  if (c.bookingId) r.push("elle est liée à une commande");
  if (c.puceEcriteLe || c.puceVerifieeLe) r.push("sa puce a déjà été écrite");
  if (c.lieCourrier) r.push("elle est prévue dans une tournée courrier");
  if (c.stripeSubscriptionId) r.push("elle a un abonnement");
  return { ok: r.length === 0, raisons: r };
}

/**
 * Remettre une carte offerte à blanc (nouveau code secret, plus de titulaire ni de profil).
 * Refusé si elle est liée à une commande ou à un abonnement en cours ; confirmation tapée si elle a été réclamée.
 */
export function regleReinitialisation(c: CarteEtat): { possible: boolean; raison?: string; confirmationRequise: boolean } {
  if (!c.codeReclamation) return { possible: false, raison: "Ce n'est pas une carte offerte.", confirmationRequise: false };
  if (c.bookingId) return { possible: false, raison: "Elle est liée à une commande : détachez d'abord la commande.", confirmationRequise: false };
  if (c.stripeSubscriptionId && c.abonnement && c.abonnement !== "resilie")
    return { possible: false, raison: "Un abonnement est en cours sur cette carte : résiliez-le d'abord.", confirmationRequise: false };
  return { possible: true, confirmationRequise: !!(c.customerId || c.reclameeLe) };
}

/** Confirmation tapée : la personne recopie le code court de la carte (casse et espaces ignorés). */
export function confirmationValide(saisie: unknown, attendu: string) {
  return typeof saisie === "string" && saisie.trim().toLowerCase() === attendu.trim().toLowerCase() && attendu.trim() !== "";
}

/** Lien de destination d'une carte (vitrine, lien court) : http(s) seulement, sans espace, et jamais vers elle-même. */
export function validerUrlCarte(brut: unknown, code?: string): { ok: true; url: string } | { ok: false; error: string } {
  const v = String(brut ?? "").trim();
  if (!v) return { ok: false, error: "Indiquez un lien." };
  if (v.length > 500) return { ok: false, error: "Lien trop long (500 caractères au plus)." };
  if (/\s/.test(v)) return { ok: false, error: "Le lien ne doit pas contenir d'espace." };
  let u: URL;
  try { u = new URL(v); } catch { return { ok: false, error: "Lien invalide : il doit commencer par https://" }; }
  if (u.protocol !== "https:" && u.protocol !== "http:") return { ok: false, error: "Seuls les liens http(s) sont acceptés." };
  if (!u.hostname.includes(".") && u.hostname !== "localhost") return { ok: false, error: "Adresse de site invalide." };
  if (code && new RegExp(`^/r/${code}/?$`, "i").test(u.pathname)) return { ok: false, error: "La carte ne peut pas renvoyer vers elle-même." };
  return { ok: true, url: u.toString() };
}

/** Destinations prêtes à l'emploi d'une carte vitrine. */
export const PRESETS_VITRINE = {
  accueil: "Accueil de la boutique",
  demo: "Démo de la carte de contact",
  presentoir: "Présentoir avis Google",
  pro: "Page d'un métier",
  autre: "Autre lien",
} as const;
export type PresetVitrine = keyof typeof PRESETS_VITRINE;

/** Lien d'un préréglage vitrine (base = racine du site, ex. https://shw3d.pro). */
export function urlVitrine(base: string, preset: string, opts: { metier?: string; autre?: string } = {}): string {
  const b = base.replace(/\/+$/, "");
  switch (preset) {
    case "demo": return `${b}/demo`;
    case "presentoir": return `${b}/presentoir-avis-google`;
    case "pro": return opts.metier && /^[a-z0-9-]{2,60}$/.test(opts.metier) ? `${b}/pro/${opts.metier}` : b;
    case "autre": return (opts.autre ?? "").trim();
    default: return b;
  }
}

/** Nom interne (libellé) : 1 à 60 caractères, ou null. */
export function libelleValide(v: unknown): string | null {
  const s = String(v ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
  return s || null;
}

/** Membre de l'équipe qui a la carte en main (liste fermée) ou null. */
export function membreValide(v: unknown): string | null {
  return (MEMBRES_EQUIPE as readonly string[]).includes(String(v)) ? String(v) : null;
}

/** Nouvelle date limite d'une carte offerte prolongée de `mois` (1 à 24), à partir de la limite actuelle ou d'aujourd'hui. */
export function prolongerOffre(c: Pick<CarteEtat, "createdAt" | "offreJusquau">, mois: number, maintenant = new Date()) {
  const m = Math.max(1, Math.min(24, Math.round(mois) || 1));
  const depart = Math.max(limiteReclamation(c).getTime(), maintenant.getTime());
  return new Date(depart + m * 30.44 * 86400_000);
}

/** Statuts d'une tournée courrier où les cartes sont déjà prévues, imprimées ou distribuées. */
export function courrierBloquant(statut: string) {
  return ["preparation", "imprime", "distribue"].includes(statut);
}

/** Supprimer un lot : les cartes jamais servies partent, les autres sont archivées (jamais cassées). */
export function planSuppressionLot<T extends CarteEtat & { id: string }>(cartes: T[]) {
  const supprimer: string[] = [], archiver: string[] = [];
  for (const c of cartes) (peutSupprimer(c).ok ? supprimer : archiver).push(c.id);
  return { supprimer, archiver };
}

/* ---------------- liste : filtres, recherche, tri ---------------- */

export const FILTRES = {
  actives: "Toutes (hors archivées)",
  offerte_vierge: TYPES_CARTE.offerte_vierge,
  offerte_reclamee: TYPES_CARTE.offerte_reclamee,
  client: TYPES_CARTE.client,
  vitrine: TYPES_CARTE.vitrine,
  equipe: TYPES_CARTE.equipe,
  lien: TYPES_CARTE.lien,
  suspendue: "Suspendues",
  archivee: "Archivées",
} as const;
export type Filtre = keyof typeof FILTRES;

export const PUCES: Record<StatutPuce, string> = { "a-ecrire": "Puce à écrire", ecrite: "Puce écrite", verifiee: "Puce vérifiée" };

export const TRIS = { recent: "Plus récentes", ancien: "Plus anciennes", scans: "Plus scannées", nom: "Nom / code" } as const;
export type Tri = keyof typeof TRIS;

export type LigneFiltrable = {
  code: string; type: TypeCarte; archive: boolean; suspendu: boolean; lot: string | null; puce: StatutPuce;
  proprietaire: string | null; libelle: string | null; client: string | null; destination: string; creeLe: Date; scans: number;
};

export function puceDe(c: Pick<CarteEtat, "puceEcriteLe" | "puceVerifieeLe">): StatutPuce {
  return statutPuce({ puceEcriteLe: c.puceEcriteLe?.toISOString() ?? null, puceVerifieeLe: c.puceVerifieeLe?.toISOString() ?? null });
}

export function correspondFiltre(l: Pick<LigneFiltrable, "type" | "archive" | "suspendu">, f: string): boolean {
  if (f === "archivee") return l.archive;
  if (l.archive) return false;
  if (f === "suspendue") return l.suspendu;
  if (f in TYPES_CARTE) return l.type === f;
  return true;
}

const sansAccent = (s: string | null | undefined) => (s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export type Criteres = { filtre?: string; lot?: string; puce?: string; proprietaire?: string; q?: string; tri?: string };

/** Applique filtre, lot, puce, membre, recherche et tri. */
export function filtrerCartes<T extends LigneFiltrable>(lignes: T[], c: Criteres): T[] {
  const q = sansAccent(c.q?.trim());
  const out = lignes.filter((l) => correspondFiltre(l, c.filtre || "actives")
    && (!c.lot || (c.lot === "-" ? !l.lot : l.lot === c.lot))
    && (!c.puce || l.puce === c.puce)
    && (!c.proprietaire || l.proprietaire === c.proprietaire)
    && (!q || [l.code, l.libelle, l.client, l.lot, l.destination].some((x) => sansAccent(x).includes(q))));
  const tri = c.tri && c.tri in TRIS ? c.tri : "recent";
  const cle = (l: T) => sansAccent(l.libelle || l.client || l.code);
  return out.sort((a, b) => tri === "ancien" ? a.creeLe.getTime() - b.creeLe.getTime()
    : tri === "scans" ? b.scans - a.scans
    : tri === "nom" ? cle(a).localeCompare(cle(b), "fr")
    : b.creeLe.getTime() - a.creeLe.getTime());
}

/** Nombre de cartes par filtre (en tenant compte des autres critères : lot, puce, membre, recherche). */
export function compterParFiltre<T extends LigneFiltrable>(lignes: T[], c: Criteres): Record<Filtre, number> {
  const base = filtrerCartes(lignes, { ...c, filtre: "__tout__" });
  const archivees = filtrerCartes(lignes, { ...c, filtre: "archivee" }).length;
  return Object.fromEntries((Object.keys(FILTRES) as Filtre[]).map((f) =>
    [f, f === "archivee" ? archivees : base.filter((l) => correspondFiltre(l, f)).length])) as Record<Filtre, number>;
}

/** État lisible d'une carte offerte (null si ce n'en est pas une). */
export function etatOffreLisible(c: Parameters<typeof etatOffre>[0]) {
  const e = etatOffre(c);
  return e ? ({ stock: "en stock", en_attente: "scannée, à réclamer", reclamee: "réclamée", expiree: "offre expirée" } as const)[e] : null;
}
