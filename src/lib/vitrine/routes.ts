/** Nouvelle vitrine : quelles adresses, quand. Sans base ni Node : utilisé par le middleware. */
export const PAGES_VITRINE = ["accueil", "services", "solution", "pourquoi", "boutique", "carte-nfc", "configurateur", "ville", "produit", "creation-site", "exemples-sites"] as const;
export type PageVitrine = (typeof PAGES_VITRINE)[number];
export const estPage = (x: string): x is PageVitrine => (PAGES_VITRINE as readonly string[]).includes(x);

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
  if (c === "/configurateur") return q.has("objet") ? null : "configurateur";           // ?objet=porte_cle… : commande directe
  if (c === "/creation-site") return "creation-site";
  if (c === "/exemples-sites") return "exemples-sites";                                  // les dix exemples, eux, ne changent pas
  if (codeProduit(c)) return "produit";
  if (c === `/b/${boutique}`) return ["p", "m", "parrain", "name", "email", "phone", "depuis"].some((k) => q.has(k)) ? null : "boutique";   // la commande garde son parcours
  return null;
}

/** Frein d'urgence : VITRINE=ancienne l'emporte sur l'admin. */
export const frein = () => process.env.VITRINE?.trim().toLowerCase() === "ancienne";

/** Clé du lien d'essai (toute la nouvelle vitrine, pour ce navigateur seulement), dérivée du secret des sessions. */
export async function cleEssai(): Promise<string> {
  const e = new TextEncoder(), k = await crypto.subtle.importKey("raw", e.encode(process.env.SESSION_SECRET ?? ""), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const s = new Uint8Array(await crypto.subtle.sign("HMAC", k, e.encode("vitrine-essai-v1")));
  return Array.from(s.slice(0, 16), (b) => b.toString(16).padStart(2, "0")).join("");
}
