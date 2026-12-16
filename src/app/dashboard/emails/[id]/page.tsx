import Link from "next/link";
import { notFound } from "next/navigation";
import { Paperclip, ShieldAlert } from "lucide-react";
import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";
import { Badge, Button, Card, CardContent } from "@/components/ui";
import { authentificationDouteuse, documentIframe, nettoyerHtml, tailleLisible, texteEnHtml, type Piece } from "@/lib/courriels";
import { basculerArchive, basculerEtoile, marquerNonLu, supprimerDefinitivement } from "../actions";
import { ConfirmerSuppression } from "./confirmer";

export const dynamic = "force-dynamic";

type P = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function EmailDetail({ params, searchParams }: P) {
  const ctx = await requireBusiness();
  const { id } = await params;
  const images = (await searchParams).images === "1";
  const c = await db.courriel.findFirst({ where: { id, businessId: ctx.business.id } });
  if (!c) notFound();

  const fil = await db.courriel.findMany({
    where: { businessId: ctx.business.id, threadKey: c.threadKey },
    orderBy: { recuLe: "asc" }, take: 100,
  });
  const nonLus = fil.filter((x) => !x.lu).map((x) => x.id);
  if (nonLus.length) await db.courriel.updateMany({ where: { id: { in: nonLus } }, data: { lu: true } });

  let bloquees = 0;
  const rendus = fil.map((m) => {
    const brut = m.html?.trim() ? m.html : texteEnHtml(m.texte || "");
    const { html, imagesBloquees } = nettoyerHtml(brut, { images });
    bloquees += imagesBloquees;
    return { m, doc: documentIframe(html, images) };
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href="/dashboard/emails" className="text-sm text-muted-foreground hover:underline">← Emails</Link>
          <h1 className="mt-1 text-xl font-bold break-words">{c.objet || "(sans objet)"}</h1>
          {fil.length > 1 && <p className="text-sm text-muted-foreground">{fil.length} emails dans cette conversation</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/dashboard/emails/nouveau?reponse=${c.id}`}><Button size="sm">Répondre</Button></Link>
          <Link href={`/dashboard/emails/nouveau?transfert=${c.id}`}><Button size="sm" variant="outline">Transférer</Button></Link>
          <form action={marquerNonLu}><input type="hidden" name="id" value={c.id} /><Button size="sm" variant="outline">Marquer non lu</Button></form>
          <form action={basculerEtoile}><input type="hidden" name="id" value={c.id} /><Button size="sm" variant="outline">{c.etoile ? "Retirer l'étoile" : "Étoile"}</Button></form>
          <form action={basculerArchive}><input type="hidden" name="id" value={c.id} /><Button size="sm" variant="outline">{c.archive ? "Désarchiver" : "Archiver"}</Button></form>
          {c.archive
            ? <ConfirmerSuppression id={c.id} action={supprimerDefinitivement} />
            : <form action={basculerArchive}><input type="hidden" name="id" value={c.id} /><Button size="sm" variant="destructive" title="Supprimer range l'email dans Archivés">Supprimer</Button></form>}
        </div>
      </div>

      {bloquees > 0 && !images && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/50 px-3 py-2 text-sm">
          <span>Les images distantes sont bloquées pour protéger votre vie privée.</span>
          <Link href={`/dashboard/emails/${c.id}?images=1`}><Button size="sm" variant="outline">Afficher les images</Button></Link>
        </div>
      )}

      {rendus.map(({ m, doc }) => {
        const pieces = (Array.isArray(m.pieces) ? m.pieces : []) as unknown as Piece[];
        const alerte = m.sens === "recu" && authentificationDouteuse(m.spf, m.dkim);
        return (
          <Card key={m.id} id={m.id} className={m.id === c.id ? "ring-1 ring-primary/40" : ""}>
            <CardContent className="space-y-3 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2 text-sm">
                <div className="min-w-0">
                  <p><span className="font-medium">{m.deNom || m.de}</span> {m.deNom && <span className="text-muted-foreground">&lt;{m.de}&gt;</span>}
                    {" "}<Badge variant={m.sens === "recu" ? "muted" : "secondary"}>{m.sens === "recu" ? "Reçu" : "Envoyé"}</Badge></p>
                  <p className="text-xs text-muted-foreground break-words">À : {m.a.join(", ")}{m.cc.length ? ` · Cc : ${m.cc.join(", ")}` : ""}</p>
                </div>
                <span className="text-xs text-muted-foreground">{m.recuLe.toLocaleString("fr-FR", { timeZone: "Europe/Paris" })}</span>
              </div>
              {alerte && (
                <p className="flex items-center gap-2 rounded-md bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:bg-rose-950 dark:text-rose-200">
                  <ShieldAlert className="h-4 w-4" /> Authentification en échec (SPF : {m.spf ?? "?"}, DKIM : {m.dkim ?? "?"}, DMARC : {m.dmarc ?? "?"}). Méfiez-vous des liens et des pièces jointes.
                </p>
              )}
              {m.aRecuperer && <p className="text-xs text-amber-700">Contenu pas encore récupéré auprès de Resend : nouvel essai automatique chaque heure.</p>}
              <iframe
                title={`Email ${m.objet}`}
                sandbox="allow-popups allow-popups-to-escape-sandbox"
                srcDoc={doc}
                className="h-[480px] w-full rounded-md border bg-white"
              />
              {pieces.length > 0 && (
                <ul className="flex flex-wrap gap-2 text-sm">
                  {pieces.map((p) => (
                    <li key={p.id}>
                      {m.sens === "recu" && m.resendId
                        ? <a href={`/dashboard/emails/${m.id}/piece/${encodeURIComponent(p.id)}`} className="inline-flex items-center gap-1 rounded-md border px-2 py-1 hover:bg-accent"><Paperclip className="h-3.5 w-3.5" />{p.filename} <span className="text-xs text-muted-foreground">{tailleLisible(p.size)}</span></a>
                        : <span className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-muted-foreground"><Paperclip className="h-3.5 w-3.5" />{p.filename} <span className="text-xs">{tailleLisible(p.size)}</span></span>}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
