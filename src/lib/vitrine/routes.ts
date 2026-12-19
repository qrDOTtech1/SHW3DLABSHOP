/** Nouvelle vitrine : quelles adresses, quand. Sans base ni Node : utilisé par le middleware. */
export const PAGES_VITRINE = ["accueil", "services", "solution", "pourquoi", "boutique", "carte-nfc", "configurateur", "ville", "produit", "creation-site", "exemples-sites"] as const;
export type PageVitrine = (typeof PAGES_VITRINE)[number];
export const estPage = (x: string): x is PageVitrine => (PAGES_VITRINE as readonly string[]).includes(x);

/** Page servie mais sans ligne dans la liste des pages : « creer » (nouveau configurateur) s'allume produit par produit. */
export type PageServie = PageVitrine | "creer";
export const estServie = (x: string): x is PageServie => x === "creer" || estPage(x);

export const COOKIE_ESSAI = "shw_essai";

/** Produit demandé : /produits/<code>. */
export const codeProduit = (chemin: string) => /^\/produits\/([a-z0-9-]{2,40})\/?$/.exec(chemin)?.[1] ?? null;

/** Page de la nouvelle vitrine pour cette adresse, ou null : l'ancien site répond. */
export function pagePour(chemin: string, q: URLSearchParams, boutique: string): PageVitrine | null {
  const c = chemin.length > 1 ? chemin.replace(/\/+$/, "") : chemin;
  if (c === "/") return "accueil";
  if (c === "/services") return "services";
  if (c === "/solution") return "solution";
  if (c === "/ville") return "ville";
  if (c === "/pourquoi-shw3d") return "pourquoi";
  if (c === "/cartes-nfc") return "carte-nfc";
  if (c === "/configurateur") return q.has("objet") || q.has("produit") ? null : "configurateur";   // ?objet=porte_cle…, ?produit=carte-qr : commande directe
  if (c === "/creation-site") return "creation-site";
  if (c === "/exemples-sites") return "exemples-sites";                                  // les dix exemples, eux, ne changent pas
  if (codeProduit(c)) return "produit";
  if (c === `/b/${boutique}`) return ["p", "m", "parrain", "name", "email", "phone", "depuis"].some((k) => q.has(k)) ? null : "boutique";   // la commande garde son parcours
  return null;
}

/* ───────────── nouveau configurateur « creer », allumé produit par produit ───────────── */

export const PRODUIT_DEFAUT = "carte-nfc-pro";
/** Dans vitrine_reglages.pages, à côté des pages : « creer:<code du produit> ». */
export const cleCreer = (code: string) => `creer:${code}`;
export const estCleCreer = (x: string) => /^creer:[a-z0-9-]{2,40}$/.test(x);
/** Ce que le middleware sait du site (/api/vitrine/etat). produits : identifiant -> code des produits en vente ; pret : la page « creer » est construite. */
export type EtatVitrine = { pages: string[]; produits: Record<string, string>; pret: boolean };

/** Adresse du nouveau configurateur. « ouvrir=1 » : la fiche produit y ajoute le modèle choisi dans sa galerie (&m= ou &v=), comme sur l'ancien lien. */
export const lienCreer = (code: string, plus?: Record<string, string | undefined>) => {
  const q = new URLSearchParams({ produit: code }); for (const [k, v] of Object.entries(plus ?? {})) if (v) q.set(k, v);
  return `/configurateur?${q}`;
};

/** Nouveau configurateur pour cette adresse : le produit à servir ici, l'adresse où envoyer un ancien lien, ou null (rien ne change).
 *  essai : lien d'essai, tous les produits sont allumés. */
export function creerPour(chemin: string, q: URLSearchParams, boutique: string, e: EtatVitrine, essai = false): { code: string } | { vers: string } | null {
  if (!e.pret) return null;
  const c = chemin.length > 1 ? chemin.replace(/\/+$/, "") : chemin, codes = Object.values(e.produits);
  const allume = (code: string) => codes.includes(code) && (essai || e.pages.includes(cleCreer(code)));
  if (c === "/configurateur") { const code = q.get("produit") ?? PRODUIT_DEFAUT; return !q.has("objet") && allume(code) ? { code } : null; }
  if (c !== "/boutique" && c !== `/b/${boutique}`) return null;
  const p = q.get("p");                                                                  // identifiant, ou code (pages présentoir)
  const code = p ? (Object.hasOwn(e.produits, p) ? e.produits[p] : p)
    : q.get("depuis") === "carte" || q.has("m") || q.has("parrain") ? PRODUIT_DEFAUT : null;   // « Créer ma carte » : métier, parrainage, ancien configurateur 3D
  if (!code || !allume(code)) return null;
  const garde = new URLSearchParams({ produit: code });
  for (const [k, v] of q) if (!["p", "ouvrir", "depuis", "produit", "objet", "_rsc"].includes(k)) garde.append(k, v);   // m, v, parrain, name, email, phone, utm_…
  return { vers: `/configurateur?${garde}` };
}

/** Frein d'urgence : VITRINE=ancienne l'emporte sur l'admin. */
export const frein = () => process.env.VITRINE?.trim().toLowerCase() === "ancienne";

/** Clé du lien d'essai (toute la nouvelle vitrine, pour ce navigateur seulement), dérivée du secret des sessions. */
export async function cleEssai(): Promise<string> {
  const e = new TextEncoder(), k = await crypto.subtle.importKey("raw", e.encode(process.env.SESSION_SECRET ?? ""), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const s = new Uint8Array(await crypto.subtle.sign("HMAC", k, e.encode("vitrine-essai-v1")));
  return Array.from(s.slice(0, 16), (b) => b.toString(16).padStart(2, "0")).join("");
}
