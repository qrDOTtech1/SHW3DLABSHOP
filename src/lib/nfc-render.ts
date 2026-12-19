import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
import { toEngineSettings, type NfcConfig } from "@/lib/nfc-catalog";

export const VUES = ["trois_quarts", "face", "dessus", "detail", "situation", "dos"] as const;
export type Vue = (typeof VUES)[number];
export const VUE_COLUMN = {
  trois_quarts: "photoTroisQuarts", face: "photoFace", dessus: "photoDessus", detail: "photoDetail", situation: "photoSituation", dos: "photoDos",
} as const;

/** Un rendu « working » depuis plus longtemps que ça est rendu à la file (worker arrêté en cours de route). */
export const CLAIM_TIMEOUT_MS = 3 * 60_000;
export const MAX_ATTEMPTS = 3;
/** Garde-fou : au-delà, on ne met plus de demandes publiques en file (le worker est probablement éteint). */
export const MAX_PENDING = 60;

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s) throw new Error("SESSION_SECRET is not set");
  return s;
}

/** Empreinte (HMAC) de tout ce qui influence le rendu : non devinable, identique pour deux configs identiques. */
export function renderHash(params: Record<string, unknown>): string {
  const { _config, ...p } = params as Record<string, unknown>;
  void _config;
  return createHmac("sha256", secret()).update(JSON.stringify({ ...p, _vues: 6 })).digest("hex").slice(0, 40);   // version des rendus : 6 = logo large agrandi, mise en page resserree (19/12)
}

/** Met une config en file de rendu (idempotent). Renvoie l'empreinte et l'état courant. */
export async function enqueueRender(cfg: NfcConfig, opts: { limitPending?: boolean; remplace?: string[] } = {}) {
  const params = toEngineSettings(cfg);
  const hash = renderHash(params);
  const existing = await db.nfcRender.findUnique({ where: { hash }, select: { status: true, attempts: true } });
  if (existing) {
    if (existing.status === "failed" && existing.attempts < MAX_ATTEMPTS) {
      await db.nfcRender.update({ where: { hash }, data: { status: "pending", error: null } });
      return { hash, status: "pending" as const };
    }
    if (existing.status === "pending") await passerDevant(hash, opts.remplace);
    return { hash, status: existing.status };
  }
  if (opts.limitPending) {
    const pending = await db.nfcRender.count({ where: { status: { in: ["pending", "working"] } } });
    if (pending >= MAX_PENDING) return { hash, status: "busy" as const };
  }
  await db.nfcRender.create({ data: { hash, params: params as object } });
  await passerDevant(hash, opts.remplace);
  return { hash, status: "pending" as const };
}

/** Le dernier dessin d'un visiteur prend dans la file la place de ses brouillons, qui repartent à la fin. (Deux visiteurs au même dessin exact partagent une photo : le second peut attendre un peu plus, cas rare et accepté.)
 *  Les empreintes ne se devinent pas (HMAC) : seul un navigateur qui a demandé une photo peut en céder la place. Un échec ici ne gêne jamais la demande. */
async function passerDevant(hash: string, remplace: string[] = []) {
  const autres = remplace.filter((h) => h !== hash); if (!autres.length) return;
  try {
    const brouillons = await db.nfcRender.findMany({ where: { hash: { in: autres }, status: "pending" }, orderBy: { createdAt: "asc" }, select: { createdAt: true } });
    if (!brouillons.length) return;
    await db.nfcRender.updateMany({ where: { hash, status: "pending", createdAt: { gt: brouillons[0].createdAt } }, data: { createdAt: brouillons[0].createdAt } });
    await db.nfcRender.updateMany({ where: { hash: { in: autres }, status: "pending" }, data: { createdAt: new Date() } });
  } catch (e) { console.error("[rendus] ordre de la file", (e as Error).message); }
}

/** Secondes avant la photo, d'après les dernières durées mesurées ; 0 si l'atelier ne répond pas en ce moment (mieux vaut ne rien annoncer). */
export async function attenteRendu(r: { status: string; createdAt: Date; claimedAt: Date | null }): Promise<number> {
  const maintenant = Date.now(), recent = new Date(maintenant - CLAIM_TIMEOUT_MS);
  const [faits, encours, avant] = await Promise.all([
    db.nfcRender.findMany({ where: { status: "done", NOT: { claimedAt: null } }, orderBy: { updatedAt: "desc" }, take: 8, select: { claimedAt: true, updatedAt: true } }),
    db.nfcRender.findMany({ where: { status: "working", claimedAt: { gt: recent } }, select: { claimedAt: true } }),
    r.status === "pending" ? db.nfcRender.count({ where: { status: "pending", createdAt: { lt: r.createdAt } } }) : 0,
  ]);
  const actif = encours.length > 0 || faits.some((f) => f.updatedAt > recent); if (!actif) return 0;
  const d = faits.map((f) => (f.updatedAt.getTime() - f.claimedAt!.getTime()) / 1000).filter((s) => s > 2 && s < 120).sort((a, b) => a - b), un = d.length ? d[Math.floor(d.length / 2)] : 20;
  const fini = (c: Date | null) => Math.max(3, un - (c ? (maintenant - c.getTime()) / 1000 : 0));        // ce qui reste du rendu en cours
  return Math.ceil(r.status === "working" ? fini(r.claimedAt) : (encours.length ? fini(encours[0].claimedAt) : 0) + (avant + 1) * un);
}

/** Accès des ateliers SHW 3DLAB (rendus, commandes, tournées) : un poste autorisé depuis l'admin, ou la clé de service. */
export async function posteAutorise(request: Request): Promise<boolean> {
  const jeton = /^Bearer (\S{16,200})$/.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!jeton) return false;
  const recu = createHash("sha256").update(jeton).digest();
  const cle = process.env.ATELIER_API_KEY;
  if (cle && cle.length >= 16 && timingSafeEqual(recu, createHash("sha256").update(cle).digest())) return true;
  const poste = await db.atelierPoste.findUnique({ where: { empreinte: recu.toString("hex") } });
  if (!poste?.autoriseLe) return false;
  if (!poste.vuLe || Date.now() - poste.vuLe.getTime() > 60_000) await db.atelierPoste.updateMany({ where: { id: poste.id }, data: { vuLe: new Date() } }).catch(() => null);
  return true;
}
