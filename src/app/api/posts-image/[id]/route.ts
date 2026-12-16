import { NextResponse } from "next/server";
import { db } from "@/lib/db";

/** Image d'un post Google téléversée depuis l'admin : publique (Buffer la télécharge), limitée aux envois « post-google/ ». */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = /^[0-9a-f-]{36}$/.test(id) ? await db.upload.findUnique({ where: { id } }) : null;
  if (!u || !u.nom?.startsWith("post-google/")) return NextResponse.json({ error: "not found" }, { status: 404 });
  return new NextResponse(Buffer.from(u.data), { headers: { "Content-Type": u.mime, "Cache-Control": "public, max-age=86400, immutable" } });
}
