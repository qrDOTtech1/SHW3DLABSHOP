import "server-only";
import { db } from "@/lib/db";
import { profilSchema, type Profil } from "@/lib/contact";
import { synchroniserWallet } from "@/lib/google-wallet";

/** Infos d'entreprise partagées par une équipe (le nom, le métier, le téléphone et la photo restent propres à chaque carte). */
export const CHAMPS_COMMUNS = ["entreprise", "site", "adresse", "avis", "rdv", "instagram", "facebook", "linkedin", "tiktok",
  "horaires", "theme", "couleur", "logoId", "couvertureId", "fondMetier", "galerieIds"] as const satisfies readonly (keyof Profil)[];

/**
 * Enregistre la carte depuis le formulaire (espace client ou admin) : mode lien, ou profil complet envoyé en JSON.
 * Les images doivent exister dans les envois (jamais un identifiant inventé).
 */
export async function enregistrerCarte(l: { id: string; profil: unknown }, fd: FormData): Promise<{ error?: string; success?: string }> {
  const mode = fd.get("mode") === "lien" ? "lien" : "carte";
  if (mode === "lien") {
    const url = String(fd.get("url") ?? "").trim();
    if (!/^https?:\/\/\S{3,}$/.test(url) || url.length > 300) return { error: "Lien invalide (https://…)." };
    await db.shortLink.update({ where: { id: l.id }, data: { mode, url } });
    await synchroniserWallet(l.id);                       // passée en simple lien : la carte Wallet devient inactive
    return { success: "ok" };
  }
  let brut: unknown;
  try { brut = JSON.parse(String(fd.get("profil") ?? "{}")); } catch { return { error: "Formulaire invalide, rechargez la page." }; }
  const ancien = profilSchema.safeParse(l.profil);
  const p = profilSchema.safeParse({ ...(ancien.success ? ancien.data : {}), ...(brut as object) });
  if (!p.success) return { error: p.error.issues[0].message };
  const ids = [p.data.logoId, p.data.photoId, p.data.couvertureId, ...p.data.galerieIds].filter(Boolean) as string[];
  if (ids.length && (await db.upload.count({ where: { id: { in: ids } } })) !== new Set(ids).size) return { error: "Image introuvable : envoyez-la à nouveau." };
  await db.shortLink.update({ where: { id: l.id }, data: { mode, profil: p.data } });
  await synchroniserWallet(l.id);                         // la carte dans Google Wallet suit les modifications
  return { success: "ok" };
}

/** Recopie les infos d'entreprise d'une carte sur les autres cartes actives (modifiables) du même client. */
export async function recopierInfosCommunes(sourceId: string, s: { customerId: string; businessId: string }) {
  const src = await db.shortLink.findUnique({ where: { id: sourceId } });
  const ps = profilSchema.safeParse(src?.profil);
  if (!ps.success) return 0;
  const commandes = await db.booking.findMany({ where: { customerId: s.customerId, businessId: s.businessId }, select: { id: true } });
  const autres = await db.shortLink.findMany({ where: { id: { not: sourceId }, mode: "carte", bookingId: { in: commandes.map((b) => b.id) }, modifiableJusquau: { gt: new Date() } } });
  const communs = Object.fromEntries(CHAMPS_COMMUNS.map((k) => [k, ps.data[k]]));
  for (const a of autres) {
    const pa = profilSchema.safeParse(a.profil);
    await db.shortLink.update({ where: { id: a.id }, data: { profil: profilSchema.parse({ ...(pa.success ? pa.data : {}), ...communs }) } });
    await synchroniserWallet(a.id);
  }
  return autres.length;
}
