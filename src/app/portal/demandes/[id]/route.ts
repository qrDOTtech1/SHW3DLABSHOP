import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getPortalSession } from "@/lib/portal-auth";
import { carteDuClient } from "@/lib/abonnement-stripe";

const cel = (v: string | null) => `"${(v ?? "").replace(/"/g, '""')}"`;

/** Export CSV des demandes « Me recontacter » d'une carte (à importer dans un tableur ou un CRM). */
export async function GET(_r: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await getPortalSession();
  const c = s ? await carteDuClient((await params).id, s) : null;
  if (!c) return new NextResponse("introuvable", { status: 404 });
  const d = await db.contactDemande.findMany({ where: { shortLinkId: c.l.id }, orderBy: { createdAt: "desc" } });
  const csv = ["Date;Nom;Téléphone ou email;Message", ...d.map((x) => [x.createdAt.toISOString().slice(0, 16).replace("T", " "), x.nom, x.coordonnee, x.message].map(cel).join(";"))].join("\r\n");
  return new NextResponse("\uFEFF" + csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="contacts-${c.l.code}.csv"` } });
}
