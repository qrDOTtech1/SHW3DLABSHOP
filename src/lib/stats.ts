import "server-only";
import { db } from "@/lib/db";
import { couleurParId } from "@/lib/nfc-couleurs";
import { MODELES, POLICES, PICTOS } from "@/lib/nfc-catalog";

type Compte = { cle: string; nom: string; n: number };

function top(rows: { k: string | null; n: number }[], nommer: (k: string) => string, limite = 8): Compte[] {
  return rows.filter((r) => r.k).sort((a, b) => b.n - a.n).slice(0, limite).map((r) => ({ cle: r.k!, nom: nommer(r.k!), n: r.n }));
}

/** Tableau de bord de la boutique sur `jours` jours : audience, tunnel, ventes, demande (modèles, couleurs, polices). */
export async function statsBoutique(jours = 30) {
  const depuis = new Date(Date.now() - jours * 86400_000);
  const parType = await db.event.groupBy({ by: ["type"], where: { createdAt: { gte: depuis } }, _count: { _all: true } });
  const nb = (t: string) => parType.find((x) => x.type === t)?._count._all ?? 0;
  const visites = await db.event.count({ where: { type: "vue", nouvelle: true, createdAt: { gte: depuis } } });

  const par = async (type: string, champ: "modele" | "source" | "appareil" | "objet" | "produit") => {
    const g = await db.event.groupBy({ by: [champ], where: { type, createdAt: { gte: depuis } }, _count: { _all: true } });
    return g.map((x) => ({ k: (x as Record<string, unknown>)[champ] as string | null, n: x._count._all }));
  };

  const commandes = await db.booking.findMany({
    where: { createdAt: { gte: depuis }, status: { not: "cancelled" } },
    select: { totalPriceCents: true, quantity: true, createdAt: true, offerDiscountCents: true, giftLabel: true, configJson: true,
      service: { select: { name: true } } },
  });
  const ca = commandes.reduce((s, c) => s + c.totalPriceCents, 0);
  const couleursCommandees: Record<string, number> = {};
  for (const c of commandes) {
    const cfg = (c.configJson as { _config?: { fond?: string; accent?: string } } | null)?._config;
    for (const id of [cfg?.fond, cfg?.accent]) if (id) couleursCommandees[id] = (couleursCommandees[id] ?? 0) + c.quantity;
  }
  const parJour: Record<string, { visites: number; commandes: number; ca: number }> = {};
  for (let i = jours - 1; i >= 0; i--) parJour[new Date(Date.now() - i * 86400_000).toISOString().slice(0, 10)] = { visites: 0, commandes: 0, ca: 0 };
  const vuesJour = await db.event.findMany({ where: { type: "vue", nouvelle: true, createdAt: { gte: depuis } }, select: { createdAt: true } });
  for (const v of vuesJour) { const k = v.createdAt.toISOString().slice(0, 10); if (parJour[k]) parJour[k].visites++; }
  for (const c of commandes) { const k = c.createdAt.toISOString().slice(0, 10); if (parJour[k]) { parJour[k].commandes++; parJour[k].ca += c.totalPriceCents; } }

  const produits = await db.service.findMany({ select: { id: true, name: true } });
  const nomProduit = (id: string) => produits.find((p) => p.id === id)?.name ?? id;
  const pct = (a: number, b: number) => (b ? Math.round((a * 1000) / b) / 10 : 0);

  return {
    periode_jours: jours,
    audience: { visites, pages_vues: nb("vue"), appareils: top(await par("vue", "appareil"), (k) => k), sources: top(await par("vue", "source"), (k) => k, 20),
      commandes_par_source: top(await par("commande_debut", "source"), (k) => k, 20) },
    tunnel: {
      visites, produits_choisis: nb("produit"), configurateur_ouvert: nb("config_ouvert"), commande_commencee: nb("commande_debut"),
      commandes: commandes.length, conversion_pct: pct(commandes.length, visites),
    },
    ventes: {
      commandes: commandes.length, chiffre_affaires_cents: ca, panier_moyen_cents: commandes.length ? Math.round(ca / commandes.length) : 0,
      exemplaires: commandes.reduce((s, c) => s + c.quantity, 0),
      remises_offres_cents: commandes.reduce((s, c) => s + c.offerDiscountCents, 0),
      cadeaux: commandes.filter((c) => c.giftLabel).length,
    },
    demande: {
      produits_vus: top(await par("produit", "produit"), nomProduit),
      modeles_choisis: top(await par("modele", "modele"), (k) => MODELES[k]?.nom ?? k, 13),
      modeles_commandes: top(await par("commande", "modele"), (k) => MODELES[k]?.nom ?? k, 13),
      couleurs_essayees: top(await par("couleur", "modele"), (k) => couleurParId(k)?.nom ?? k, 15),
      couleurs_commandees: top(Object.entries(couleursCommandees).map(([k, n]) => ({ k, n })), (k) => couleurParId(k)?.nom ?? k, 15),
      polices: top(await par("police", "modele"), (k) => POLICES[k]?.nom ?? k),
      pictos: top(await par("picto", "modele"), (k) => PICTOS[k] ?? k),
      photos_agrandies: nb("zoom"),
    },
    par_jour: Object.entries(parJour).map(([jour, v]) => ({ jour, ...v })),
  };
}
