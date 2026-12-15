import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ACTIONS, type Action } from "@/lib/contact";
import { compter } from "@/lib/carte-stats";
import { rateLimit } from "@/lib/rate-limit";

/** Clic sur un bouton de la carte (envoyé par navigator.sendBeacon) : compté seulement si la carte est active. */
export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const a = new URL(request.url).searchParams.get("a") as Action;
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "?";
  if (!/^[a-z0-9]{4,16}$/.test(code) || !ACTIONS.includes(a) || a === "scan" || !rateLimit(`carte-t:${ip}`, 60, 600_000)) {
    return new NextResponse(null, { status: 204 });
  }
  const l = await db.shortLink.findUnique({ where: { code }, select: { id: true, modifiableJusquau: true } });
  if (l) await compter(l, a);
  return new NextResponse(null, { status: 204 });
}
