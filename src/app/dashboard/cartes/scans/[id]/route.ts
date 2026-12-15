import { NextResponse } from "next/server";
import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";
import { filtreAtelier } from "@/lib/cartes-admin";
import { csv } from "@/lib/cartes-nfc";

/** CSV des scans d'une carte : date à la minute et type d'appareil (aucune IP, aucune position). */
export async function GET(_r: Request, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireBusiness();
  const l = await db.shortLink.findFirst({ where: { AND: [{ id: (await params).id }, await filtreAtelier(ctx.business.id)] } });
  if (!l) return new NextResponse("introuvable", { status: 404 });
  const s = await db.shortLinkScan.findMany({ where: { shortLinkId: l.id }, orderBy: { at: "desc" }, take: 50_000 });
  const fmt = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" });
  return new NextResponse(csv(["Date (heure de Paris)", "Appareil"], s.map((x) => [fmt.format(x.at), x.appareil])), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="scans-${l.code}.csv"` } });
}
