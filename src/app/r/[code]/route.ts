import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Lien court imprimé dans les QR / écrit dans les puces : redirige vers la destination actuelle (modifiable à vie). */
export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const l = /^[a-z0-9]{4,16}$/.test(code) ? await db.shortLink.findUnique({ where: { code } }) : null;
  if (!l) return NextResponse.redirect(new URL("/", request.url), 302);
  await db.shortLink.update({ where: { id: l.id }, data: { clics: { increment: 1 } } }).catch(() => null);
  return NextResponse.redirect(l.url, 302);
}
