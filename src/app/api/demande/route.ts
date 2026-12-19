import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/mailer";
import { rateLimit } from "@/lib/rate-limit";
import { SITE } from "@/lib/seo";
import { adresseReseau, demandeSchema, FICHIERS_MAX, lireCorps, net, POIDS_MAX, robot, SUJETS, typeFichier } from "@/lib/vitrine/demande";
import { esc } from "@/lib/vitrine/rendu";

const refus = (error: string, status = 400) => NextResponse.json({ error }, { status });

/** Formulaire « Dites-nous ce qu'il vous faut » : enregistré d'abord, puis envoyé à la boîte commune (admin > Emails). */
const BOITE = "contact@shw3d.pro", POIDS_JOUR = 150_000_000, EMAILS_JOUR = 60;
export async function POST(req: Request) {
  const ip = adresseReseau(await headers());
  if (!rateLimit(`demande:${ip}`, 12, 3600_000)) return refus("Trop d'envois d'affilée.", 429);
  const corps = await lireCorps(req, POIDS_MAX + 200_000);
  if (!corps) return refus("Fichiers trop lourds : 10 Mo au maximum.", 413);
  const fd = await new Response(corps, { headers: { "Content-Type": req.headers.get("content-type") ?? "" } }).formData().catch(() => null);
  if (!fd) return refus("Envoi illisible.");
  if (robot(fd.get("site_web"), fd.get("duree"))) return NextResponse.json({ ok: true });      // un robot n'apprend rien
  const p = demandeSchema.safeParse(Object.fromEntries(["sujet", "nom", "email", "tel", "message"].map((k) => [k, net(String(fd.get(k) ?? ""))])));
  if (!p.success) return refus(p.error.issues[0]?.message ?? "Formulaire incomplet.");
  const recus = fd.getAll("fichiers").filter((f): f is File => f instanceof File && f.size > 0);
  if (recus.length > FICHIERS_MAX || recus.reduce((a, f) => a + f.size, 0) > POIDS_MAX) return refus("Cinq fichiers et 10 Mo au maximum.");
  const refuse = recus.find((f) => !typeFichier(f.name));
  if (refuse) return refus(`Format non accepté : ${refuse.name.slice(0, 60)}. Photos, PDF, STL, 3MF ou STEP.`);

  // compté en base : la limite tient aussi avec plusieurs serveurs
  const empreinte = createHash("sha256").update(`${process.env.SESSION_SECRET ?? ""}|demande|${ip}`).digest("hex").slice(0, 32), jour = new Date(Date.now() - 86_400_000);
  const [parPersonne, total] = await Promise.all([db.demande.count({ where: { empreinte, createdAt: { gte: jour } } }), db.demande.count({ where: { createdAt: { gte: jour } } })]);
  if (parPersonne >= 6 || total >= 200) return refus("Trop d'envois aujourd'hui.", 429);
  if (recus.length) { const [{ n }] = await db.$queryRaw<{ n: number }[]>`SELECT COALESCE(SUM(OCTET_LENGTH(f."data")), 0)::float8 AS n FROM "demande_fichiers" f JOIN "demandes" d ON d."id" = f."demande_id" WHERE d."created_at" >= ${jour}`; if (n + corps.byteLength > POIDS_JOUR) return refus("Nous ne pouvons plus recevoir de fichiers aujourd'hui. Envoyez votre message sans fichier.", 429); }
  const d = p.data, fichiers = await Promise.all(recus.map(async (f) => ({ nom: net(f.name).slice(-120), mime: typeFichier(f.name)!, data: Buffer.from(await f.arrayBuffer()) })));
  const x = await db.demande.create({ data: { sujet: d.sujet, nom: d.nom, email: d.email, tel: d.tel || null, message: d.message, empreinte, fichiers: { create: fichiers } }, select: { id: true } });

  const sujet = `${SUJETS[d.sujet]} : demande de ${d.nom}`.replace(/[\r\n]+/g, " ").slice(0, 150);
  const html = `<p><b>${esc(d.nom)}</b> · <a href="mailto:${esc(d.email)}">${esc(d.email)}</a>${d.tel ? ` · ${esc(d.tel)}` : ""}</p><p style="white-space:pre-wrap">${esc(d.message)}</p>${fichiers.length ? `<p>Fichiers joints : ${fichiers.map((f) => esc(f.nom)).join(", ")}</p>` : ""}<p><a href="${SITE}/dashboard/demandes#${x.id}">Ouvrir dans l'admin</a></p><p style="color:#71717a">Répondez à cet email : la réponse part directement à la personne.</p>`;
  if (total < EMAILS_JOUR) await sendEmail({ type: "new_booking_pro", to: BOITE, subject: sujet, html, replyTo: d.email });      // au-delà : admin > Demandes seulement
  return NextResponse.json({ ok: true });
}
