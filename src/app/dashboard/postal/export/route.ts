import { NextResponse } from "next/server";
import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";
import { COLONNES_RAPPORT, csvPostal } from "@/lib/postal";
import { statsLot } from "@/lib/postal-serveur";

/** Export pour le rapport hebdomadaire du commercial. */
export async function GET() {
  const ctx = await requireBusiness();
  const lots = await db.lotCourrier.findMany({ where: { businessId: ctx.business.id }, orderBy: { creeLe: "asc" } });
  const lignes = [];
  for (const l of lots) {
    const s = await statsLot(l);
    lignes.push([l.nom, l.creeLe.toISOString().slice(0, 10), l.responsable, s.prospects, s.cartesReclamees, s.commandes, (s.caCents / 100).toFixed(2), l.statut]);
  }
  const jour = new Date().toISOString().slice(0, 10);
  return new NextResponse(csvPostal(COLONNES_RAPPORT, lignes), { headers: { "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="courrier-${jour}.csv"` } });
}
