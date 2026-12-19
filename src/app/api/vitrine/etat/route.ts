import { NextResponse } from "next/server";
import { pagesActives } from "@/lib/vitrine/etat";

export const dynamic = "force-dynamic";
/** Interrupteur, lu par le middleware. */
export async function GET() {
  const h = { "Cache-Control": "no-store" };
  try { return NextResponse.json({ pages: await pagesActives() }, { headers: h }); }
  catch { return NextResponse.json({ error: "base injoignable" }, { status: 503, headers: h }); }
}
