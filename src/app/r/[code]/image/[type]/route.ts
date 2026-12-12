import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { profilSchema } from "@/lib/contact";

const CHAMP = { logo: "logoId", photo: "photoId", couverture: "couvertureId" } as const;

/** Images de la carte de contact (seulement celles que la carte référence). */
export async function GET(_r: Request, { params }: { params: Promise<{ code: string; type: string }> }) {
  const { code, type } = await params;
  const champ = CHAMP[type as keyof typeof CHAMP];
  const l = champ && /^[a-z0-9]{4,16}$/.test(code) ? await db.shortLink.findUnique({ where: { code } }) : null;
  const p = l ? profilSchema.safeParse(l.profil) : null;
  const id = p?.success ? p.data[champ] : undefined;
  const u = id ? await db.upload.findUnique({ where: { id } }) : null;
  if (!u) return new NextResponse("introuvable", { status: 404 });
  return new NextResponse(Buffer.from(u.data), {
    headers: { "Content-Type": u.mime, "Cache-Control": "public, max-age=86400", "Content-Security-Policy": "sandbox", "X-Content-Type-Options": "nosniff" },
  });
}
