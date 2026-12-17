import "server-only";
import { db } from "@/lib/db";
import { filtreAtelier } from "@/lib/cartes-admin";
import type { CarteAtelier } from "@/lib/nfc-atelier";

/**
 * Toutes les cartes de l'atelier NFC, avec le nom du commerce (tournée) ou du client (commande) en clair.
 * Les plus récentes d'abord ; plafonné à 2000 cartes (largement au-dessus d'un an de production).
 */
export async function chargerCartesAtelier(businessId: string): Promise<CarteAtelier[]> {
  const where = await filtreAtelier(businessId);
  const liens = await db.shortLink.findMany({
    where: { AND: [where, { archive: false }] }, orderBy: { createdAt: "desc" }, take: 2000,
    select: { code: true, lot: true, bookingId: true, customerId: true, destinataire: true, suspendu: true,
      puceEcriteLe: true, puceEcritePar: true, puceVerifieeLe: true, codeReclamation: true, libelle: true, usage: true },
  });
  const codes = liens.map((l) => l.code);
  const [prospects, commandes, clients] = await Promise.all([
    db.prospect.findMany({ where: { businessId, carteCode: { in: codes } },
      select: { carteCode: true, entreprise: true, nom: true, metier: true, ville: true } }),
    db.booking.findMany({ where: { id: { in: liens.map((l) => l.bookingId).filter(Boolean) as string[] } },
      select: { id: true, status: true, service: { select: { name: true } }, customer: { select: { fullName: true } }, adresseVille: true } }),
    db.customer.findMany({ where: { id: { in: liens.map((l) => l.customerId).filter(Boolean) as string[] } }, select: { id: true, fullName: true } }),
  ]);
  return liens.map((l) => {
    const p = prospects.find((x) => x.carteCode === l.code);
    const b = commandes.find((x) => x.id === l.bookingId);
    const client = b?.customer.fullName ?? clients.find((c) => c.id === l.customerId)?.fullName ?? null;
    return {
      code: l.code,
      nom: (p?.entreprise || p?.nom || client || l.destinataire || l.libelle || null)?.trim() || null,
      metier: p?.metier || null,
      ville: p?.ville || b?.adresseVille || null,
      lot: l.lot,
      commande: b?.id ?? null,
      aFabriquer: !!b && (b.status === "pending" || b.status === "confirmed"),
      produit: b?.service.name ?? (l.codeReclamation ? "Carte offerte" : l.usage === "vitrine" ? "Carte vitrine" : l.usage === "equipe" ? "Carte de l'équipe" : l.usage === "lien" ? "Lien court" : null),
      suspendu: l.suspendu,
      puceEcriteLe: l.puceEcriteLe?.toISOString() ?? null,
      puceEcritePar: l.puceEcritePar,
      puceVerifieeLe: l.puceVerifieeLe?.toISOString() ?? null,
    };
  });
}
