import { NextResponse } from "next/server";
import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";

/** Photo de preuve d'une tournée (admin uniquement, limitée aux envois « tournee/<lot>/ » du lot). */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string; photo: string }> }) {
  const ctx = await requireBusiness();
  const { id, photo } = await params;
  const lot = await db.lotCourrier.findFirst({ where: { id, businessId: ctx.business.id }, select: { id: true } });
  const u = lot && /^[0-9a-f-]{36}$/.test(photo) ? await db.upload.findUnique({ where: { id: photo } }) : null;
  if (!u || !u.nom?.startsWith(`tournee/${lot!.id}/`)) return NextResponse.json({ error: "not found" }, { status: 404 });
  return new NextResponse(Buffer.from(u.data), { headers: { "Content-Type": u.mime, "Cache-Control": "private, max-age=86400" } });
}
