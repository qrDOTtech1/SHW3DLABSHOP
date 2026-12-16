import "server-only";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { etatOffre, genererCodeReclamation } from "@/lib/cartes-nfc";

const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

/** Liens courts de l'atelier : ceux de ses commandes, et ses cartes offertes. */
export async function filtreAtelier(businessId: string) {
  const commandes = await db.booking.findMany({ where: { businessId }, select: { id: true } });
  return { OR: [{ businessId }, { bookingId: { in: commandes.map((b) => b.id) } }] };
}

/** Crée un lot de cartes offertes : liens courts vierges + code de réclamation secret pour chacune. */
export async function creerLot(businessId: string, nombre: number, nom: string) {
  const lot = `${nom.trim().slice(0, 40) || "Lot"} ${new Date().toISOString().slice(0, 10)}`;
  let crees = 0;
  for (let i = 0; i < nombre; i++) {
    for (let essai = 0; essai < 5; essai++) {
      const code = Array.from(randomBytes(7), (x) => ALPHABET[x % ALPHABET.length]).join("");
      try {
        await db.shortLink.create({ data: { code, url: "https://shw3d.pro", mode: "carte", businessId, lot, codeReclamation: genererCodeReclamation() } });
        crees++; break;
      } catch { /* collision de code : on réessaie */ }
    }
  }
  return { lot, crees };
}

export type LigneCarte = {
  id: string; code: string; creeLe: Date; produit: string; destination: string; scans: number; scans30: number;
  ios: number; android: number; autre: number; contacts: number; modifs: number; commande: string | null; client: string | null;
  offre: ReturnType<typeof etatOffre>; lot: string | null; suspendu: boolean; statsCoupees: boolean;
};

/** Liste des cartes avec leurs indicateurs (30 derniers jours pour les appareils et conversions). */
export async function listeCartes(businessId: string, q = ""): Promise<LigneCarte[]> {
  const where = await filtreAtelier(businessId);
  const liens = await db.shortLink.findMany({
    where: q ? { AND: [where, { OR: [{ code: { contains: q.toLowerCase() } }, { lot: { contains: q, mode: "insensitive" } }, { url: { contains: q } }] }] } : where,
    orderBy: { createdAt: "desc" }, take: 300,
  });
  const ids = liens.map((l) => l.id);
  const depuis = new Date(Date.now() - 30 * 86400_000);
  const [appareils, conversions, commandes, clients] = await Promise.all([
    db.shortLinkScan.groupBy({ by: ["shortLinkId", "appareil"], where: { shortLinkId: { in: ids }, at: { gte: depuis } }, _count: { _all: true } }),
    db.shortLinkStat.groupBy({ by: ["shortLinkId", "action"], where: { shortLinkId: { in: ids }, action: { in: ["contact", "modif"] } }, _sum: { n: true } }),
    db.booking.findMany({ where: { id: { in: liens.map((l) => l.bookingId).filter(Boolean) as string[] } }, select: { id: true, service: { select: { name: true } }, customer: { select: { fullName: true } } } }),
    db.customer.findMany({ where: { id: { in: liens.map((l) => l.customerId).filter(Boolean) as string[] } }, select: { id: true, fullName: true } }),
  ]);
  const nb = (id: string, a: string) => appareils.find((x) => x.shortLinkId === id && x.appareil === a)?._count._all ?? 0;
  const conv = (id: string, a: string) => conversions.find((x) => x.shortLinkId === id && x.action === a)?._sum.n ?? 0;
  return liens.map((l) => {
    const b = commandes.find((x) => x.id === l.bookingId);
    const offre = etatOffre(l);
    return {
      id: l.id, code: l.code, creeLe: l.createdAt,
      produit: b?.service.name ?? (offre ? `Carte offerte${l.lot ? ` (${l.lot})` : ""}${l.destinataire ? ` pour ${l.destinataire}` : ""}` : "—"),
      destination: l.mode === "carte" ? "Carte de contact" : l.url,
      scans: l.clics, ios: nb(l.id, "ios"), android: nb(l.id, "android"), autre: nb(l.id, "autre"),
      scans30: nb(l.id, "ios") + nb(l.id, "android") + nb(l.id, "autre"),
      contacts: conv(l.id, "contact"), modifs: conv(l.id, "modif"),
      commande: b?.id ?? null, client: b?.customer.fullName ?? clients.find((c) => c.id === l.customerId)?.fullName ?? null,
      offre, lot: l.lot, suspendu: l.suspendu, statsCoupees: l.statsDesactivees,
    };
  });
}

const LOGO_TYPES = ["image/png", "image/jpeg", "image/webp"];   // pas de SVG venu de l'extérieur

/**
 * Carte offerte envoyée à un prospect précis (courrier) : on note son entreprise et son logo public,
 * affichés sur la page de réclamation (« Si vous êtes bien … »). À appeler à la création du lot courrier.
 */
export async function attribuerDestinataire(businessId: string, code: string,
  d: { entreprise: string; logo?: { mime: string; data: Buffer } | null }): Promise<{ ok: true } | { error: string }> {
  const l = await db.shortLink.findFirst({ where: { code, businessId, codeReclamation: { not: null }, customerId: null, bookingId: null } });
  if (!l) return { error: "Carte offerte introuvable ou déjà réclamée." };
  const entreprise = d.entreprise.trim().slice(0, 80);
  let logoId: string | null = null;
  if (d.logo && LOGO_TYPES.includes(d.logo.mime) && d.logo.data.length > 0 && d.logo.data.length <= 1_000_000) {
    logoId = (await db.upload.create({ data: { mime: d.logo.mime, data: d.logo.data, nom: `logo-${code}` } })).id;
  }
  await db.shortLink.update({ where: { id: l.id }, data: { destinataire: entreprise || null, destinataireLogoId: logoId } });
  return { ok: true };
}
