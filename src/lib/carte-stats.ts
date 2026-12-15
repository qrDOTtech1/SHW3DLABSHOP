import "server-only";
import { db } from "@/lib/db";
import { ACTIONS, carteActive, type Action } from "@/lib/contact";
import { aLaMinute, appareilDepuisUA, etatOffre } from "@/lib/cartes-nfc";

/** Jour calendaire à Paris (stocké en DATE). */
export function jourParis(d = new Date()) {
  const j = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(d);   // AAAA-MM-JJ
  return new Date(`${j}T00:00:00.000Z`);
}

/**
 * Compte un scan ou un clic. Carte figée (sans abonnement) : rien d'autre que le total `clics` (une seule écriture au scan),
 * pour qu'elle ne coûte presque rien. Carte active : une ligne par jour et par bouton (upsert, jamais une ligne par clic).
 */
export async function compter(l: { id: string; modifiableJusquau: Date | null; statsDesactivees?: boolean;
  codeReclamation?: string | null; customerId?: string | null; bookingId?: string | null; premierScan?: Date | null }, action: Action, userAgent?: string | null) {
  if (!ACTIONS.includes(action)) return;
  try {
    if (action === "scan") {
      const appareil = appareilDepuisUA(userAgent);
      if (userAgent !== undefined && !appareil) return;                 // robot / aperçu de lien : ne compte pas
      // carte offerte : le premier scan (ou le premier après 30 jours sans réclamation) ouvre le délai de 30 jours
      const offre = l.codeReclamation !== undefined ? etatOffre({ codeReclamation: l.codeReclamation ?? null, customerId: l.customerId ?? null,
        bookingId: l.bookingId ?? null, premierScan: l.premierScan ?? null }) : null;
      await db.shortLink.update({ where: { id: l.id }, data: { clics: { increment: 1 }, ...(offre === "stock" ? { premierScan: new Date() } : {}) } });
      // suivi par minute et type d'appareil : aucune adresse IP, aucune position ; coupé si le titulaire l'a désactivé
      if (appareil && !l.statsDesactivees) await db.shortLinkScan.create({ data: { shortLinkId: l.id, at: aLaMinute(), appareil } });
    }
    if (!carteActive(l) || l.statsDesactivees) return;
    const jour = jourParis();
    await db.shortLinkStat.upsert({
      where: { shortLinkId_jour_action: { shortLinkId: l.id, jour, action } },
      create: { shortLinkId: l.id, jour, action, n: 1 }, update: { n: { increment: 1 } },
    });
  } catch (e) { console.error("[carte] stat", e); }
}

export type StatsCarte = { jours: { jour: string; scans: number }[]; totaux: Partial<Record<Action, number>> };

/** Statistiques des N derniers jours (graphique des scans + total par bouton). */
export async function statsCarte(shortLinkId: string, nbJours = 30): Promise<StatsCarte> {
  const fin = jourParis(), debut = new Date(fin.getTime() - (nbJours - 1) * 86400_000);
  const lignes = await db.shortLinkStat.findMany({ where: { shortLinkId, jour: { gte: debut } } });
  const totaux: Partial<Record<Action, number>> = {};
  for (const x of lignes) totaux[x.action as Action] = (totaux[x.action as Action] ?? 0) + x.n;
  const jours = Array.from({ length: nbJours }, (_, i) => {
    const j = new Date(debut.getTime() + i * 86400_000).toISOString().slice(0, 10);
    return { jour: j, scans: lignes.filter((x) => x.action === "scan" && x.jour.toISOString().slice(0, 10) === j).reduce((s, x) => s + x.n, 0) };
  });
  return { jours, totaux };
}
