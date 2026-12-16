/**
 * Adresse de livraison structurée : Base Adresse Nationale (api-adresse.data.gouv.fr)
 * ou saisie manuelle (DOM-TOM, étranger, adresse très récente). Fonctions pures.
 */

export const BAN_URL = "https://api-adresse.data.gouv.fr/search/";

export type BanFeature = {
  geometry?: { coordinates?: [number, number] | number[] };
  properties?: {
    id?: string; label?: string; name?: string; housenumber?: string; street?: string;
    postcode?: string; city?: string; citycode?: string;
  };
};

export type AdresseLivraison = {
  mode: "ban" | "manuel";
  rue: string;             // numéro et rue
  complement: string;      // étage, appartement, bâtiment, interphone
  cp: string;
  ville: string;
  pays: string;
  label?: string;          // libellé BAN complet (re-vérification serveur)
  banId?: string;
  lat?: number | null;
  lon?: number | null;
};

export const PAYS_DEFAUT = "France";

export function urlRechercheBan(q: string, limit = 5, autocomplete = true): string {
  return `${BAN_URL}?q=${encodeURIComponent(q)}&limit=${limit}${autocomplete ? "&autocomplete=1" : ""}`;
}

/** Feature BAN -> adresse structurée (sans complément). null si inutilisable. */
export function depuisBan(f: BanFeature): AdresseLivraison | null {
  const p = f?.properties;
  if (!p) return null;
  const rue = (p.name || [p.housenumber, p.street].filter(Boolean).join(" ")).trim();
  const cp = (p.postcode ?? "").trim(), ville = (p.city ?? "").trim();
  if (!rue || !cp || !ville) return null;
  const c = f.geometry?.coordinates;
  const lon = Array.isArray(c) && typeof c[0] === "number" ? c[0] : null;
  const lat = Array.isArray(c) && typeof c[1] === "number" ? c[1] : null;
  return { mode: "ban", rue, complement: "", cp, ville, pays: PAYS_DEFAUT, label: p.label ?? `${rue} ${cp} ${ville}`, banId: p.id, lat, lon };
}

/** "<numéro rue>\n<complément>\n<CP> <ville>\n<pays>" (lignes vides omises). */
export function formaterAdresse(a: Pick<AdresseLivraison, "rue" | "complement" | "cp" | "ville" | "pays">): string {
  return [a.rue.trim(), a.complement.trim(), `${a.cp.trim()} ${a.ville.trim()}`.trim(), (a.pays || PAYS_DEFAUT).trim()]
    .filter(Boolean).join("\n");
}

export function estFrance(pays: string): boolean {
  return pays.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "") === "france";
}

/** Validation de la saisie manuelle. Renvoie un message d'erreur ou null. */
export function validerManuelle(a: Pick<AdresseLivraison, "rue" | "cp" | "ville" | "pays">): string | null {
  if (a.rue.trim().length < 3) return "Indiquez le numéro et la rue de l'adresse de livraison.";
  if (!a.cp.trim()) return "Indiquez le code postal.";
  if (a.ville.trim().length < 2) return "Indiquez la ville.";
  if (a.pays.trim().length < 2) return "Indiquez le pays.";
  if (estFrance(a.pays) && !/^\d{5}$/.test(a.cp.trim())) return "Le code postal doit comporter 5 chiffres pour une adresse en France.";
  if (!/^[A-Za-z0-9 -]{2,12}$/.test(a.cp.trim())) return "Code postal invalide.";
  return null;
}

const norm = (s: string) => s.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

/** La feature renvoyée par la BAN confirme-t-elle l'adresse choisie ? (même id, ou même CP + ville) */
export function banConfirme(a: Pick<AdresseLivraison, "banId" | "cp" | "ville">, f: BanFeature | undefined): boolean {
  const p = f?.properties;
  if (!p) return false;
  if (a.banId && p.id && p.id === a.banId) return true;
  return (p.postcode ?? "") === a.cp.trim() && norm(p.city ?? "") === norm(a.ville);
}
