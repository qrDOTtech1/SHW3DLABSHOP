import { NextResponse } from "next/server";
import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";
import { appUrl } from "@/lib/stripe";
import { csv, limiteReclamation } from "@/lib/cartes-nfc";
import { filtreAtelier } from "@/lib/cartes-admin";
import { etatOffreLisible, puceDe, PUCES, typeCarte, TYPES_CARTE } from "@/lib/cartes-gestion";
import { plancheCartesPdf } from "@/lib/cartes-pdf";

/**
 * Sélection de cartes (cases cochées de la liste, un lot entier ou une seule carte) :
 * CSV ou planche PDF à imprimer (lecture seule ; archiver passe par une action serveur).
 */
async function traiter(op: string, ids: string[], lot: string | null) {
  const ctx = await requireBusiness();
  const atelier = await filtreAtelier(ctx.business.id);
  const choix = lot ? { lot, businessId: ctx.business.id } : { id: { in: ids.slice(0, 3000) } };
  if (!lot && !ids.length) return new NextResponse("Cochez au moins une carte.", { status: 400 });

  const cartes = await db.shortLink.findMany({ where: { AND: [atelier, choix] }, orderBy: { createdAt: "asc" } });
  const nom = (lot ?? (cartes.length === 1 ? cartes[0].code : "selection")).replace(/[^\w-]+/g, "-");
  const fr = (d: Date) => d.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" });

  if (op === "pdf") {
    const pdf = await plancheCartesPdf(cartes.map((c) => ({
      code: c.code, lien: appUrl(`/r/${c.code}`),
      libelle: c.libelle || c.destinataire || c.lot || TYPES_CARTE[typeCarte(c)],
      // code secret seulement tant que la carte n'a pas été réclamée
      codeSecret: c.codeReclamation && !c.customerId && !c.bookingId ? c.codeReclamation : null,
      limite: c.codeReclamation && !c.customerId && !c.bookingId ? fr(limiteReclamation(c)) : null,
    })));
    return new NextResponse(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="cartes-${nom}.pdf"` } });
  }
  if (op === "csv") {
    const corps = csv(["Code", "Lien (puce et QR)", "Nom interne", "Type", "Lot", "Destination", "Code secret", "État de l'offre",
      "À réclamer avant le", "Puce", "Suspendue", "Archivée", "Scans", "Créée le", "QR (SVG)", "QR (PNG)"],
      cartes.map((c) => [c.code, appUrl(`/r/${c.code}`), c.libelle, TYPES_CARTE[typeCarte(c)], c.lot, c.mode === "carte" ? "Carte de contact" : c.url,
        c.codeReclamation, etatOffreLisible(c), c.codeReclamation ? fr(limiteReclamation(c)) : "", PUCES[puceDe(c)],
        c.suspendu ? "oui" : "non", c.archive ? "oui" : "non", c.clics, fr(c.createdAt), appUrl(`/r/${c.code}/qr`), appUrl(`/r/${c.code}/qr?format=png`)]));
    return new NextResponse(corps, { headers: { "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="cartes-${nom}.csv"` } });
  }
  return new NextResponse("Action inconnue.", { status: 400 });
}

export async function POST(r: Request) {
  const fd = await r.formData();
  return traiter(String(fd.get("op") ?? ""), [...new Set(fd.getAll("ids").map(String))], (fd.get("lot") as string | null) || null);
}

export async function GET(r: Request) {
  const sp = new URL(r.url).searchParams;
  const op = sp.get("op") ?? "";
  if (op !== "pdf" && op !== "csv") return new NextResponse("Action inconnue.", { status: 400 });   // GET : jamais d'écriture
  return traiter(op, sp.getAll("id"), sp.get("lot"));
}
