import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";
import { rendreSite } from "@/lib/demo-site/rendu";
import { composerEmail, dateExpiration, JOUR_MS, JOURS_VALIDITE } from "@/lib/demo-site/envoi";
import { pageInconnue, reponseHtml } from "@/lib/demo-site/pages";

export const dynamic = "force-dynamic";

/** Aperçu pour l'atelier : la page (boutons inactifs, aucune vue comptée) ou l'email (?voir=email | relance). */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireBusiness();
  const d = await db.demoSite.findFirst({ where: { id: (await params).id, businessId: ctx.business.id } });
  if (!d || !d.nom) return reponseHtml(pageInconnue(), 404);
  const expireLe = d.envoyeLe ? d.expireLe : new Date(Date.now() + JOURS_VALIDITE * JOUR_MS);
  const voir = new URL(request.url).searchParams.get("voir");
  if (voir === "email" || voir === "relance") {
    const m = composerEmail({ ...d, jeton: d.envoyeLe ? d.jeton : "lien-prive-de-l-entreprise", expireLe }, voir === "relance" ? "relance" : "premier");
    const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    return reponseHtml(m.html.replace(/<body[^>]*>/, (b) => `${b}<p style="max-width:600px;margin:0 0 16px;padding-bottom:12px;border-bottom:1px solid #d4d4d8"><b>À :</b> ${esc(d.email)}<br><b>Objet :</b> ${esc(m.objet)}</p>`), 200, "'none'");
  }
  return reponseHtml(rendreSite({ ...d, jeton: "apercu", expire: dateExpiration(expireLe) }), 200, "'none'");
}
