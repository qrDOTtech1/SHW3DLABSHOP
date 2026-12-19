import { z } from "zod";

export const SUJETS = { appareil: "Appareil connecté", reparation: "Réparation", impression: "Impression 3D", site: "Site internet", carte: "Cartes et objets", autre: "Autre demande" } as const;
export const demandeSchema = z.object({
  sujet: z.string().transform((s) => (s in SUJETS ? s : "autre") as keyof typeof SUJETS),
  nom: z.string().trim().min(1, "Il nous manque votre nom.").max(80),
  email: z.string().trim().max(160).email("Cet email semble incomplet."),
  tel: z.string().trim().max(40).default(""),
  message: z.string().trim().min(1, "Dites-nous au moins en deux mots ce qu'il vous faut.").max(5000),
});

const TYPES: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", heic: "image/heic", heif: "image/heif", gif: "image/gif", pdf: "application/pdf",
  stl: "application/octet-stream", "3mf": "application/octet-stream", step: "application/octet-stream", stp: "application/octet-stream" };
export const FICHIERS_MAX = 5, POIDS_MAX = 10_000_000;
/** Type d'après l'extension (jamais celui annoncé par le navigateur) ; null : refusé. Les SVG et pages web ne passent pas. */
export function typeFichier(nom: string): string | null { return TYPES[/\.([a-z0-9]+)$/i.exec(nom)?.[1].toLowerCase() ?? ""] ?? null; }
/** Robot probable : champ invisible rempli, ou formulaire envoyé en moins de 2,5 s. */
export const robot = (piege: unknown, duree: unknown) => Boolean(piege) || !(Number(duree) >= 2500);

/** Sans caractère nul (PostgreSQL le refuse). */
export const net = (s: string) => s.replace(/\u0000/g, "");
/** Corps de la requête, lu en comptant : au-delà de la limite on s'arrête, rien de plus n'entre en mémoire. null : trop lourd. */
export async function lireCorps(req: Request, max: number): Promise<Uint8Array<ArrayBuffer> | null> {
  if (Number(req.headers.get("content-length") ?? 0) > max) return null;
  const lecteur = req.body?.getReader(), morceaux: Uint8Array[] = []; let n = 0;
  if (lecteur) for (;;) { const { done, value } = await lecteur.read(); if (done) break; n += value.byteLength; if (n > max) { await lecteur.cancel().catch(() => {}); return null; } morceaux.push(value); }
  const tout = new Uint8Array(n); let i = 0; for (const m of morceaux) { tout.set(m, i); i += m.byteLength; }
  return tout;
}
/** Adresse du visiteur posée par le serveur de Railway, jamais la valeur que le visiteur peut écrire lui-même. */
export const adresseReseau = (h: { get(n: string): string | null }) => h.get("x-real-ip")?.trim() || h.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "?";
