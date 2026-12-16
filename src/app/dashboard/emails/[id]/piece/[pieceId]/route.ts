import { NextResponse } from "next/server";
import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";
import { lienPieceJointe } from "@/lib/courriels-serveur";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Pièce jointe d'un email reçu : lien de téléchargement Resend frais (valable 1 h), puis redirection. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string; pieceId: string }> }) {
  const ctx = await requireBusiness();
  const { id, pieceId } = await params;
  const c = await db.courriel.findFirst({ where: { id, businessId: ctx.business.id }, select: { resendId: true, sens: true } });
  if (!c?.resendId || c.sens !== "recu") return NextResponse.json({ error: "introuvable" }, { status: 404 });
  try {
    const url = await lienPieceJointe(c.resendId, pieceId);
    if (!url) return NextResponse.json({ error: "pièce jointe introuvable" }, { status: 404 });
    return NextResponse.redirect(url, 302);
  } catch (e) {
    console.error("[emails/piece]", e);
    return NextResponse.json({ error: "Resend indisponible" }, { status: 502 });
  }
}
