import { NextResponse } from "next/server";
import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";

export async function GET() {
  const ctx = await requireBusiness();
  const ps = await db.parrainage.findMany({ where: { businessId: ctx.business.id }, orderBy: { createdAt: "asc" },
    include: { parrain: { select: { fullName: true, email: true, codeParrain: true } }, filleul: { select: { fullName: true, email: true } },
      booking: { select: { id: true, totalPriceCents: true } } } });
  const e = (v: string) => (/[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const lignes = [["date", "parrain", "email_parrain", "code", "filleul", "email_filleul", "commande", "montant", "remise", "credit", "statut", "valide_le"].join(";"),
    ...ps.map((p) => [p.createdAt.toISOString().slice(0, 10), p.parrain.fullName, p.parrain.email ?? "", p.parrain.codeParrain ?? "", p.filleul.fullName,
      p.filleul.email ?? "", p.booking.id, (p.booking.totalPriceCents / 100).toFixed(2), (p.remiseCents / 100).toFixed(2), (p.creditCents / 100).toFixed(2),
      p.statut, p.valideLe?.toISOString().slice(0, 10) ?? ""].map((x) => e(String(x))).join(";"))];
  return new NextResponse("\uFEFF" + lignes.join("\r\n"), { headers: { "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="parrainages-${new Date().toISOString().slice(0, 10)}.csv"` } });
}
