import { db } from "@/lib/db";
import { etatPage, jetonValide } from "@/lib/demo-site/envoi";
import { pageInconnue, pageRetiree, pageSuppression, reponseHtml } from "@/lib/demo-site/pages";
import { retirerDemo } from "@/lib/demo-site/serveur";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ jeton: string }> };

const trouver = (jeton: string) => (jetonValide(jeton) ? db.demoSite.findUnique({ where: { jeton }, select: { statut: true, envoyeLe: true, expireLe: true } }) : Promise.resolve(null));

/** Lien de l'email : un bouton, car les antivirus ouvrent les liens tout seuls. Reste valable après l'expiration. */
export async function GET(_r: Request, { params }: Ctx) {
  const { jeton } = await params, d = await trouver(jeton);
  if (!d || etatPage(d, new Date()) === "inconnue") return reponseHtml(pageInconnue(), 404);
  return reponseHtml(d.statut === "retire" ? pageRetiree() : pageSuppression(jeton));
}

/** Désinscription en un clic depuis la messagerie (List-Unsubscribe-Post, RFC 8058). */
export async function POST(_r: Request, { params }: Ctx) {
  const { jeton } = await params, d = await trouver(jeton);
  if (!d || etatPage(d, new Date()) === "inconnue") return reponseHtml(pageInconnue(), 404);
  await retirerDemo(jeton);
  return reponseHtml(pageRetiree());
}
