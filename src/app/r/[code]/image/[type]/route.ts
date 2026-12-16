import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { profilSchema } from "@/lib/contact";

const CHAMP = { logo: "logoId", photo: "photoId", couverture: "couvertureId" } as const;

/** Images de la carte de contact (seulement celles que la carte référence) : logo, photo, couverture, galerie-0 à galerie-5. */
export async function GET(_r: Request, { params }: { params: Promise<{ code: string; type: string }> }) {
  const { code, type } = await params;
  const g = type.match(/^galerie-([0-5])$/);
  // logo du destinataire d'une carte offerte (page de réclamation), tant qu'elle n'est pas réclamée
  if (type === "destinataire" && /^[a-z0-9]{4,16}$/.test(code)) {
    const o = await db.shortLink.findUnique({ where: { code }, select: { destinataireLogoId: true, customerId: true, bookingId: true } });
    const u = o?.destinataireLogoId && !o.customerId && !o.bookingId ? await db.upload.findUnique({ where: { id: o.destinataireLogoId } }) : null;
    if (!u) return new NextResponse("introuvable", { status: 404 });
    return new NextResponse(Buffer.from(u.data), { headers: { "Content-Type": u.mime, "Cache-Control": "public, max-age=86400", "Content-Security-Policy": "sandbox", "X-Content-Type-Options": "nosniff" } });
  }
  const champ = CHAMP[type as keyof typeof CHAMP];
  const l = (champ || g) && /^[a-z0-9]{4,16}$/.test(code) ? await db.shortLink.findUnique({ where: { code }, select: { profil: true, suspendu: true } }) : null;
  const p = l && !l.suspendu ? profilSchema.safeParse(l.profil) : null;
  const id = p?.success ? (g ? p.data.galerieIds[+g[1]] : p.data[champ]) : undefined;
  const u = id ? await db.upload.findUnique({ where: { id } }) : null;
  if (!u) return new NextResponse("introuvable", { status: 404 });
  // l'URL ne change pas quand le client remplace une image : la page ajoute ?v=<id> pour forcer le rafraîchissement,
  // donc le cache peut être long (moins de lectures en base, y compris pour les cartes sans abonnement)
  return new NextResponse(Buffer.from(u.data), {
    headers: { "Content-Type": u.mime, "Cache-Control": "public, max-age=2592000, immutable", "Content-Security-Policy": "sandbox", "X-Content-Type-Options": "nosniff" },
  });
}
