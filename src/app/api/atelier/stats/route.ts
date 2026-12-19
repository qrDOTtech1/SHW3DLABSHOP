import { NextResponse } from "next/server";
import { posteAutorise } from "@/lib/nfc-render";
import { statsBoutique } from "@/lib/stats";

export const dynamic = "force-dynamic";

/** Statistiques de la boutique (Bearer ATELIER_API_KEY) : suivi de la performance depuis l'atelier / par Claude. */
export async function GET(request: Request) {
  if (!(await posteAutorise(request))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const jours = Math.max(1, Math.min(365, Number(new URL(request.url).searchParams.get("jours")) || 30));
  return NextResponse.json(await statsBoutique(jours));
}
