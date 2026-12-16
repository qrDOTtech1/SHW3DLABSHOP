import { NextResponse } from "next/server";
import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";
import { ecrireCsv } from "@/lib/prospection";

/** Export CSV de la prospection (meme format que l'import, + statut et prochaine relance). */
export async function GET() {
  const ctx = await requireBusiness();
  const ps = await db.prospect.findMany({ where: { businessId: ctx.business.id }, orderBy: { createdAt: "asc" } });
  const csv = ecrireCsv(ps.map((p) => ({ nom: p.nom, entreprise: p.entreprise, metier: p.metier, adresse: p.adresse, ville: p.ville, code_postal: p.codePostal,
    telephone: p.telephone, email: p.email, site: p.site, source: p.source, notes: p.notes, statut: p.statut,
    prochaine_action: p.prochaineAction?.toISOString().slice(0, 10) ?? "" })));
  return new NextResponse(csv, { headers: { "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="prospection-${new Date().toISOString().slice(0, 10)}.csv"` } });
}
