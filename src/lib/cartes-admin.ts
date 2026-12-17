import "server-only";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { Prisma } from "@prisma/client";
import { etatOffre, genererCodeReclamation, limiteReclamation } from "@/lib/cartes-nfc";
import { etatOffreLisible, puceDe, typeCarte, TYPES_CARTE, type CarteEtat, type LigneFiltrable } from "@/lib/cartes-gestion";

const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

/** Liens courts de l'atelier : ceux de ses commandes, et ses cartes offertes. */
export async function filtreAtelier(businessId: string) {
  const commandes = await db.booking.findMany({ where: { businessId }, select: { id: true } });
  return { OR: [{ businessId }, { bookingId: { in: commandes.map((b) => b.id) } }] };
}

/** Code court aléatoire (7 caractères lisibles) ; l'unicité est garantie par la base (on réessaie en cas de collision). */
export function nouveauCode() {
  return Array.from(randomBytes(7), (x) => ALPHABET[x % ALPHABET.length]).join("");
}

/** Crée un lien court avec un code neuf (5 essais en cas de collision). */
export async function creerLienCourt(data: Omit<Prisma.ShortLinkUncheckedCreateInput, "code">) {
  for (let essai = 0; essai < 5; essai++) {
    try { return await db.shortLink.create({ data: { ...data, code: nouveauCode() } }); }
    catch (e) { if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e; }
  }
  throw new Error("Impossible de créer un code unique, réessayez.");
}

/** Crée un lot de cartes offertes : liens courts vierges + code de réclamation secret pour chacune. */
export async function creerLot(businessId: string, nombre: number, nom: string) {
  const lot = `${nom.trim().slice(0, 40) || "Lot"} ${new Date().toISOString().slice(0, 10)}`;
  let crees = 0;
  for (let i = 0; i < nombre; i++) {
    try {
      await creerLienCourt({ url: "https://shw3d.pro", mode: "carte", businessId, lot, codeReclamation: genererCodeReclamation() });
      crees++;
    } catch { /* collisions répétées : carte sautée, le compte rendu le dit */ }
  }
  return { lot, crees };
}

export type LigneCarte = LigneFiltrable & {
  id: string; produit: string; scans30: number; ios: number; android: number; autre: number;
  contacts: number; modifs: number; commande: string | null; offre: ReturnType<typeof etatOffre>; offreLisible: string | null;
  statsCoupees: boolean; usage: string | null; mode: string; codeReclamation: string | null; limite: Date | null;
};

/** Toutes les cartes de l'atelier (archivées comprises) avec leurs indicateurs (30 derniers jours pour les appareils et conversions). */
export async function listeCartes(businessId: string): Promise<LigneCarte[]> {
  const where = await filtreAtelier(businessId);
  const liens = await db.shortLink.findMany({ where, orderBy: { createdAt: "desc" }, take: 3000 });
  const ids = liens.map((l) => l.id);
  const depuis = new Date(Date.now() - 30 * 86400_000);
  const [appareils, conversions, commandes, clients, prospects] = await Promise.all([
    db.shortLinkScan.groupBy({ by: ["shortLinkId", "appareil"], where: { shortLinkId: { in: ids }, at: { gte: depuis } }, _count: { _all: true } }),
    db.shortLinkStat.groupBy({ by: ["shortLinkId", "action"], where: { shortLinkId: { in: ids }, action: { in: ["contact", "modif"] } }, _sum: { n: true } }),
    db.booking.findMany({ where: { id: { in: liens.map((l) => l.bookingId).filter(Boolean) as string[] } }, select: { id: true, service: { select: { name: true } }, customer: { select: { fullName: true } } } }),
    db.customer.findMany({ where: { id: { in: liens.map((l) => l.customerId).filter(Boolean) as string[] } }, select: { id: true, fullName: true } }),
    db.prospect.findMany({ where: { businessId, carteCode: { in: liens.map((l) => l.code) } }, select: { carteCode: true, entreprise: true, nom: true } }),
  ]);
  const nb = (id: string, a: string) => appareils.find((x) => x.shortLinkId === id && x.appareil === a)?._count._all ?? 0;
  const conv = (id: string, a: string) => conversions.find((x) => x.shortLinkId === id && x.action === a)?._sum.n ?? 0;
  return liens.map((l) => {
    const b = commandes.find((x) => x.id === l.bookingId);
    const p = prospects.find((x) => x.carteCode === l.code);
    const offre = etatOffre(l);
    const type = typeCarte(l);
    return {
      id: l.id, code: l.code, creeLe: l.createdAt, type, usage: l.usage, mode: l.mode, libelle: l.libelle, proprietaire: l.proprietaireInterne,
      produit: b?.service.name ?? (offre ? `Carte offerte${l.destinataire ? ` pour ${l.destinataire}` : p ? ` pour ${p.entreprise || p.nom}` : ""}` : TYPES_CARTE[type]),
      destination: l.mode === "carte" ? "Carte de contact" : l.url,
      scans: l.clics, ios: nb(l.id, "ios"), android: nb(l.id, "android"), autre: nb(l.id, "autre"),
      scans30: nb(l.id, "ios") + nb(l.id, "android") + nb(l.id, "autre"),
      contacts: conv(l.id, "contact"), modifs: conv(l.id, "modif"),
      commande: b?.id ?? null, client: b?.customer.fullName ?? clients.find((c) => c.id === l.customerId)?.fullName ?? null,
      offre, offreLisible: etatOffreLisible(l), codeReclamation: l.codeReclamation, limite: l.codeReclamation ? limiteReclamation(l) : null,
      lot: l.lot, suspendu: l.suspendu, archive: l.archive, statsCoupees: l.statsDesactivees, puce: puceDe(l),
    };
  });
}

/** Une carte de l'atelier (null si elle n'en fait pas partie). */
export async function carteDeLAtelier(businessId: string, id: string) {
  return db.shortLink.findFirst({ where: { AND: [{ id }, await filtreAtelier(businessId)] } });
}

/** État complet pour les règles (suppression, remise à blanc) : ajoute le lien éventuel avec une tournée courrier. */
export async function etatPourRegles(businessId: string, l: NonNullable<Awaited<ReturnType<typeof carteDeLAtelier>>>): Promise<CarteEtat> {
  const lieCourrier = (await db.prospect.count({ where: { businessId, carteCode: l.code } })) > 0;
  return { ...l, lieCourrier };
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
