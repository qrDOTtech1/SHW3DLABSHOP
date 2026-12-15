import { NextResponse } from "next/server";
import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";
import { appUrl } from "@/lib/stripe";
import { csv, etatOffre, limiteReclamation } from "@/lib/cartes-nfc";

/** CSV d'un lot de cartes offertes, pour l'impression : lien à écrire dans la puce / le QR, et code de réclamation. */
export async function GET(_r: Request, { params }: { params: Promise<{ lot: string }> }) {
  const ctx = await requireBusiness();
  const lot = decodeURIComponent((await params).lot);
  const l = await db.shortLink.findMany({ where: { businessId: ctx.business.id, lot }, orderBy: { createdAt: "asc" } });
  const etats = { stock: "en stock", en_attente: "scannée, à réclamer", reclamee: "réclamée", expiree: "expirée" } as const;
  const corps = csv(["Lien (puce et QR)", "Code de réclamation", "État", "À réclamer avant le", "QR (SVG)"],
    l.map((x) => [appUrl(`/r/${x.code}`), x.codeReclamation, etats[etatOffre(x) ?? "stock"], limiteReclamation(x).toLocaleDateString("fr-FR"), appUrl(`/r/${x.code}/qr`)]));
  return new NextResponse(corps, { headers: { "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="lot-${lot.replace(/[^\w-]+/g, "-")}.csv"` } });
}
