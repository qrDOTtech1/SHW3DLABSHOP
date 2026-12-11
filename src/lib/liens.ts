import "server-only";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { appUrl } from "@/lib/stripe";

const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";      // sans caractères ambigus (l/1, o/0)

/** Crée un lien court shw3d.pro/r/<code> : redirection vers `url`, ou carte de contact numérique (mode « carte »). */
export async function creerLienCourt(url: string, bookingId?: string | null,
  opts: { mode?: "lien" | "carte"; profil?: object; modifiableJusquau?: Date | null } = {}): Promise<string> {
  for (let essai = 0; essai < 5; essai++) {
    const b = randomBytes(7);
    const code = Array.from(b, (x) => ALPHABET[x % ALPHABET.length]).join("");
    try {
      await db.shortLink.create({ data: {
        code, url, bookingId: bookingId ?? null, mode: opts.mode ?? "lien", profil: opts.profil ?? undefined,
        modifiableJusquau: opts.modifiableJusquau ?? null,
      } });
      return appUrl(`/r/${code}`);
    } catch { /* collision : on réessaie */ }
  }
  throw new Error("lien court impossible");
}
