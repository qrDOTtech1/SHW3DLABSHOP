"use server";
import { revalidatePath } from "next/cache";
import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";
import { estResultat, majProspect, resumeAction, type Resultat } from "@/lib/tournee";

type R = { ok: true; photoId?: string | null } | { ok: false; error: string; definitif?: boolean };

async function charger(lotId: string, prospectId: string) {
  const ctx = await requireBusiness();
  const lot = await db.lotCourrier.findFirst({ where: { id: lotId, businessId: ctx.business.id } });
  const p = lot ? await db.prospect.findFirst({ where: { id: prospectId, lotCourrierId: lot.id } }) : null;
  return lot && p ? { lot, p } : null;
}

/** Plus aucun arrêt à faire : le lot passe en « distribué » (comme « Marquer distribué »). */
async function majLot(lot: { id: string; statut: string }) {
  const restants = await db.prospect.count({ where: { lotCourrierId: lot.id, tourneeResultat: null, statut: { not: "stop" } } });
  if (!restants && ["preparation", "imprime"].includes(lot.statut)) await db.lotCourrier.update({ where: { id: lot.id }, data: { statut: "distribue", distribueLe: new Date() } });
}

const IMAGE = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/;

/** Résultat d'un arrêt. `quand` (horodatage du geste) rend l'envoi rejouable sans doublon depuis la file hors ligne. */
export async function enregistrerResultat(i: { lotId: string; prospectId: string; resultat: string; note?: string; photo?: string | null; quand: string }): Promise<R> {
  if (!estResultat(i.resultat)) return { ok: false, error: "Résultat inconnu", definitif: true };
  const c = await charger(i.lotId, i.prospectId);
  if (!c) return { ok: false, error: "Arrêt introuvable", definitif: true };
  const { lot, p } = c;
  const t = new Date(i.quand);
  const now = Number.isFinite(t.getTime()) && t.getTime() <= Date.now() + 60_000 ? t : new Date();
  if (p.tourneeResultat === i.resultat && p.tourneeLe?.getTime() === now.getTime()) return { ok: true };   // déjà reçu
  const note = String(i.note ?? "").trim().slice(0, 300);
  let photoId: string | null = null;
  const m = i.photo ? IMAGE.exec(i.photo) : null;
  if (m) {
    const data = Buffer.from(m[2], "base64");
    if (data.length <= 8_000_000) photoId = (await db.upload.create({ data: { mime: m[1], nom: `tournee/${lot.id}/${p.id}`, data } })).id;
  }
  const r = i.resultat as Resultat;
  await db.$transaction([
    db.prospectAction.create({ data: { prospectId: p.id, type: "courrier", resume: resumeAction(lot.nom, r, note, photoId ? `/dashboard/postal/${lot.id}/tournee/photo/${photoId}` : null) } }),
    db.prospect.update({ where: { id: p.id }, data: majProspect(r, p, now, note) }),
  ]);
  await majLot(lot);
  revalidatePath(`/dashboard/postal/${lot.id}`);
  return { ok: true, photoId };
}

/** Annule le dernier résultat : l'état d'avant est rétabli, une note garde la trace dans l'historique. */
export async function annulerResultat(i: { lotId: string; prospectId: string; avant: { statut: string; prochaineAction: string | null; distribueLe: string | null; geoEchec: boolean; notes: string; resultat?: string | null } }): Promise<R> {
  const c = await charger(i.lotId, i.prospectId);
  if (!c) return { ok: false, error: "Arrêt introuvable", definitif: true };
  const { lot, p } = c;
  const d = (s: string | null) => (s ? new Date(s) : null);
  await db.$transaction([
    db.prospectAction.create({ data: { prospectId: p.id, type: "note", resume: `Tournée ${lot.nom} : résultat annulé (saisie corrigée)` } }),
    db.prospect.update({ where: { id: p.id }, data: {
      ...(estResultat(i.avant.resultat) ? { tourneeResultat: i.avant.resultat } : { tourneeResultat: null, tourneeLe: null }), statut: i.avant.statut, prochaineAction: d(i.avant.prochaineAction),
      distribueLe: d(i.avant.distribueLe), geoEchec: !!i.avant.geoEchec, notes: String(i.avant.notes ?? "").slice(0, 5000),
    } }),
  ]);
  revalidatePath(`/dashboard/postal/${lot.id}`);
  return { ok: true };
}

/** Reporte un arrêt en fin de tournée. */
export async function reporterFin(i: { lotId: string; prospectId: string }): Promise<R> {
  const c = await charger(i.lotId, i.prospectId);
  if (!c) return { ok: false, error: "Arrêt introuvable", definitif: true };
  const max = await db.prospect.aggregate({ where: { lotCourrierId: c.lot.id }, _max: { tourneeOrdre: true } });
  await db.prospect.update({ where: { id: c.p.id }, data: { tourneeOrdre: (max._max.tourneeOrdre ?? 0) + 1 } });
  revalidatePath(`/dashboard/postal/${c.lot.id}`);
  return { ok: true };
}
