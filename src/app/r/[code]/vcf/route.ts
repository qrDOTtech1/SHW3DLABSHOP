import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { profilSchema, vcard } from "@/lib/contact";
import { appUrl } from "@/lib/stripe";
import { compter } from "@/lib/carte-stats";

/** « Ajouter aux contacts » : la fiche contact (vCard) de la carte. */
export async function GET(_r: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const l = /^[a-z0-9]{4,16}$/.test(code) ? await db.shortLink.findUnique({ where: { code } }) : null;
  const p = l ? profilSchema.safeParse(l.profil) : null;
  if (!l || l.suspendu || !p?.success) return new NextResponse("introuvable", { status: 404 });
  await compter(l, "contact");
  const nom = (p.data.nom || p.data.entreprise || "contact").normalize("NFD").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").toLowerCase();
  return new NextResponse(vcard(p.data, appUrl(`/r/${code}`)), {
    headers: { "Content-Type": "text/vcard; charset=utf-8", "Content-Disposition": `attachment; filename="${nom || "contact"}.vcf"` },
  });
}
