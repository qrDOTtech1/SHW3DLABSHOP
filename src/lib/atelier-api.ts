import "server-only";
import { db } from "@/lib/db";
import { ATELIER_AMS, amsRequis } from "@/lib/nfc-catalog";

export const ATELIERS = ["steven", "hugo", "nico"] as const;

/** La boutique (un seul vendeur : SHW3D). */
export async function shopBusiness() {
  const slug = process.env.SHOP_SLUG?.trim() || "shw-3dlab";
  return db.business.findUnique({ where: { slug } });
}

const STATUT_EXTERNE: Record<string, string> = {
  pending: "recue", confirmed: "en_fabrication", completed: "prete", cancelled: "annulee", no_show: "retournee",
};

/** Commande au format échangé avec 3DLAB (atelier/boutique côté 3DLAB). */
export async function serializeOrder(id: string) {
  const o = await db.booking.findUnique({
    where: { id },
    include: { service: true, customer: true, bookingAddons: true, payments: { where: { status: "succeeded" } } },
  });
  if (!o) return null;
  const brut = (o.configJson ?? null) as Record<string, unknown> | null, cfg = brut && Object.keys(brut).some((k) => !k.startsWith("_")) ? brut : null;   // rien que des clés internes : pas un objet NFC
  let rendu: { hash: string; statut: string } | null = null;
  if (cfg && typeof cfg._renderHash === "string") {
    const r = await db.nfcRender.findUnique({ where: { hash: cfg._renderHash }, select: { status: true } });
    rendu = { hash: cfg._renderHash, statut: r?.status ?? "absent" };
  }
  const cp = o.shippingAddress?.match(/\b(\d{5})\b/)?.[1] ?? null;
  const reglages = cfg ? Object.fromEntries(Object.entries(cfg).filter(([k]) => !k.startsWith("_"))) : null;
  const ams = amsRequis(reglages);
  return {
    id: o.id,
    numero: o.id.slice(0, 8).toUpperCase(),
    statut: STATUT_EXTERNE[o.status] ?? o.status,
    cree: o.createdAt.toISOString(),
    prete_vers: o.endsAt.toISOString(),
    client: { nom: o.customer.fullName, email: o.customer.email, telephone: o.customer.phone },
    livraison: { mode: o.deliveryMethod, adresse: o.shippingAddress, code_postal: cp, suivi: o.trackingNumber },
    produit: {
      nom: o.service.name, categorie: o.service.category, quantite: o.quantity,
      options: o.bookingAddons.map((a) => a.name), personnalisation: o.personalization, notes: o.notes,
    },
    nfc: cfg ? { reglages_3dlab: reglages, config: cfg._config ?? null, rendu } : null,
    total_cents: o.totalPriceCents,
    paye: o.depositPaid || o.payments.length > 0,
    atelier: ams ? ATELIER_AMS : o.atelier, atelier_projet: o.atelierProjet,
    // couleurs « détails séparés » : 2 corps, AMS obligatoire -> toujours l'atelier de Hugo, quelle que soit la règle
    ams_requis: ams, atelier_impose: ams ? ATELIER_AMS : null,
  };
}
