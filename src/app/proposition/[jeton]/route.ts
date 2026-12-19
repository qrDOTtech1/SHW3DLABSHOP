import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { SESSION_COOKIE } from "@/lib/session";
import { rendreSite } from "@/lib/demo-site/rendu";
import { dateExpiration, etatPage, jetonValide, lireReponse, vraieVisite } from "@/lib/demo-site/envoi";
import { pageErreur, pageFermee, pageInconnue, pageMerci, pageMessageRecu, pageRetiree, reponseHtml } from "@/lib/demo-site/pages";
import { noterInteret, retirerDemo } from "@/lib/demo-site/serveur";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ jeton: string }> };

const trouver = (jeton: string) => (jetonValide(jeton) ? db.demoSite.findUnique({ where: { jeton } }) : Promise.resolve(null));

/** Page privée d'une entreprise. Un GET ne change rien, sauf la date de première vue. */
export async function GET(request: Request, { params }: Ctx) {
  const d = await trouver((await params).jeton), maintenant = new Date(), etat = etatPage(d, maintenant);
  if (!d || etat === "inconnue") return reponseHtml(pageInconnue(), 404);
  if (etat === "fermee") return reponseHtml(pageFermee(), 410);
  const equipe = (request.headers.get("cookie") ?? "").includes(`${SESSION_COOKIE}=`);
  if (!d.vuLe && !equipe && vraieVisite({ methode: request.method, entetes: request.headers, envoyeLe: d.envoyeLe, maintenant }))
    await db.demoSite.updateMany({ where: { id: d.id, vuLe: null }, data: { vuLe: maintenant } }).catch(() => null);
  return reponseHtml(rendreSite({ nom: d.nom, metier: d.metier, ville: d.ville, telephone: d.telephone, jeton: d.jeton, expire: dateExpiration(d.expireLe), mesure: !equipe }));
}

export async function POST(request: Request, { params }: Ctx) {
  const { jeton } = await params;
  const d = await trouver(jeton), etat = etatPage(d, new Date());
  if (!d || etat === "inconnue") return reponseHtml(pageInconnue(), 404);
  if (Number(request.headers.get("content-length") ?? 0) > 20_000) return reponseHtml(pageErreur(), 413);
  let r: ReturnType<typeof lireReponse>;
  try { r = lireReponse(await request.formData()); } catch { r = { action: "invalide" }; }
  if (r.action === "retirer") { await retirerDemo(jeton); return reponseHtml(pageRetiree()); }
  if (etat === "fermee") return reponseHtml(pageFermee(), 410);
  if (r.action === "invalide") return reponseHtml(pageErreur(), 400);
  const avecMessage = Boolean(r.message || r.rappel);
  if (avecMessage && !rateLimit(`demo:${d.id}`, 5, 3600_000)) return reponseHtml(pageErreur(), 429);
  await noterInteret(d, r.message, r.rappel);
  return reponseHtml(avecMessage ? pageMessageRecu() : pageMerci(jeton));
}
