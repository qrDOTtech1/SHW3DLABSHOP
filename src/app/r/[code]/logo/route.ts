import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { profilSchema } from "@/lib/contact";

/** Logo affiché sur la carte de contact (uniquement celui que la carte référence). */
export async function GET(_r: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const l = /^[a-z0-9]{4,16}$/.test(code) ? await db.shortLink.findUnique({ where: { code } }) : null;
  const p = l ? profilSchema.safeParse(l.profil) : null;
  const u = p?.success && p.data.logoId ? await db.upload.findUnique({ where: { id: p.data.logoId } }) : null;
  if (!u) return new NextResponse("introuvable", { status: 404 });
  return new NextResponse(Buffer.from(u.data), { headers: { "Content-Type": u.mime, "Cache-Control": "public, max-age=86400" } });
}
