import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { posteAutorise } from "@/lib/nfc-render";

/** Fichier client (logo) pour l'atelier 3DLAB (Bearer ATELIER_API_KEY). */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await posteAutorise(request))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  const u = /^[0-9a-f-]{36}$/.test(id) ? await db.upload.findUnique({ where: { id } }) : null;
  if (!u) return NextResponse.json({ error: "not found" }, { status: 404 });
  return new NextResponse(Buffer.from(u.data), { headers: { "Content-Type": u.mime, "Cache-Control": "private, max-age=3600" } });
}
