import { NextResponse } from "next/server";
import { rechercheCron } from "@/lib/demo-site/serveur";

export const dynamic = "force-dynamic";

/** Recherche d'entreprises pour les sites démo, toutes les 15 minutes. N'envoie aucun email. */
export async function GET(request: Request) {
  if (!process.env.CRON_SECRET || request.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json({ ok: true, recherche: await rechercheCron() });
}
