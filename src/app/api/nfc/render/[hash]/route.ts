import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { attenteRendu } from "@/lib/nfc-render";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ hash: string }> }) {
  const { hash } = await params;
  if (!/^[0-9a-f]{40}$/.test(hash)) return NextResponse.json({ error: "not found" }, { status: 404 });
  const r = await db.nfcRender.findUnique({ where: { hash }, select: { status: true, attempts: true, createdAt: true, claimedAt: true } });
  const dos = r && r.status === "done" ? await db.nfcRender.count({ where: { hash, NOT: { photoDos: null } } }) : 0;
  if (!r) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({ status: r.status === "failed" && r.attempts >= 3 ? "failed" : r.status, dos: dos > 0,
    ...(r.status === "pending" || r.status === "working" ? { reste: await attenteRendu(r).catch(() => 0) } : {}) });
}
