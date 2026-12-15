import { NextResponse } from "next/server";
import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";

/** Export CSV des campagnes : chaque envoi, echec et desinscription (pour le rapport hebdomadaire du commercial). */
export async function GET() {
  const ctx = await requireBusiness();
  const actions = await db.prospectAction.findMany({
    where: { prospect: { businessId: ctx.business.id },
      OR: [{ type: { in: ["email_campagne", "echec_envoi", "courrier"] } }, { type: "note", resume: { contains: "Désinscription" } }] },
    orderBy: { createdAt: "asc" },
    include: { prospect: { select: { entreprise: true, nom: true, metier: true, ville: true, statut: true } } },
  });
  const e = (v: string) => (/[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const type = (t: string) => (t === "note" ? "desinscription" : t);
  const lignes = [["date", "evenement", "entreprise", "metier", "ville", "statut_actuel", "detail"].join(";"),
    ...actions.map((a) => [a.createdAt.toISOString().slice(0, 16).replace("T", " "), type(a.type), a.prospect.entreprise || a.prospect.nom,
      a.prospect.metier, a.prospect.ville, a.prospect.statut, a.resume].map((x) => e(String(x ?? ""))).join(";"))];
  return new NextResponse("\uFEFF" + lignes.join("\r\n"), { headers: { "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="campagnes-${new Date().toISOString().slice(0, 10)}.csv"` } });
}
