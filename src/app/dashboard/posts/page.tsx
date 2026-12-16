import Link from "next/link";
import { readdir } from "node:fs/promises";
import path from "node:path";
import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";
import { configBuffer } from "@/lib/buffer";
import { Button, Card, CardContent, CardHeader, CardTitle, Input } from "@/components/ui";
import { FICHES, STATUTS_POST, prochainMardi, verifierTexte, versDateLocaleParis, type Fiche, type StatutPost } from "@/lib/posts-google";
import { annulerPost, publierMaintenant, reactiverPost, replanifierPost } from "./actions";
import { FormulairePost, ImportPlan } from "./formulaire";

export const dynamic = "force-dynamic";

const ONGLETS = {
  avenir: { titre: "À venir", statuts: ["programme", "envoi"] },
  publies: { titre: "Publiés", statuts: ["publie"] },
  echecs: { titre: "Échecs", statuts: ["echec"] },
  annules: { titre: "Annulés", statuts: ["annule"] },
} as const;
type Onglet = keyof typeof ONGLETS;

const dateParis = (d: Date) => d.toLocaleString("fr-FR", { timeZone: "Europe/Paris", weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

async function imagesLocales(): Promise<string[]> {
  try {
    const f = await readdir(path.join(process.cwd(), "public", "medias", "posts"));
    return f.filter((n) => /\.(jpe?g|png|webp)$/i.test(n)).map((n) => `/medias/posts/${n}`);
  } catch { return []; }
}

export default async function PostsGoogle({ searchParams }: { searchParams: Promise<{ onglet?: string; edit?: string; nouveau?: string }> }) {
  const ctx = await requireBusiness();
  const sp = await searchParams;
  const onglet: Onglet = sp.onglet && sp.onglet in ONGLETS ? (sp.onglet as Onglet) : "avenir";
  const [posts, comptes, images] = await Promise.all([
    db.postGoogle.findMany({
      where: { businessId: ctx.business.id, statut: { in: [...ONGLETS[onglet].statuts] } },
      orderBy: { publierLe: onglet === "avenir" ? "asc" : "desc" }, take: 200,
    }),
    db.postGoogle.groupBy({ by: ["statut"], where: { businessId: ctx.business.id }, _count: true }),
    imagesLocales(),
  ]);
  const nb = (o: Onglet) => comptes.filter((c) => (ONGLETS[o].statuts as readonly string[]).includes(c.statut)).reduce((s, c) => s + c._count, 0);
  const edite = sp.edit ? await db.postGoogle.findFirst({ where: { id: sp.edit, businessId: ctx.business.id } }) : null;
  const { manquantes } = configBuffer();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Posts Google</h1>
          <p className="text-sm text-muted-foreground">Publication automatique sur les fiches Google Business (Île-de-France et Vannes) via Buffer, à l&apos;heure prévue. En cas d&apos;échec, le texte vous est envoyé par email pour le coller à la main.</p>
        </div>
        <Link href="/dashboard/posts?nouveau=1"><Button size="sm">Nouveau post</Button></Link>
      </div>

      {manquantes.length > 0 && (
        <Card className="border-amber-300 bg-amber-50 dark:bg-amber-950/30">
          <CardContent className="space-y-1 p-4 text-sm">
            <p className="font-medium">Réglages incomplets : variables d&apos;environnement manquantes</p>
            <p><code>{manquantes.join(", ")}</code></p>
            <p className="text-xs text-muted-foreground">
              BUFFER_API_KEY : clé personnelle (publish.buffer.com → Settings → API, créée après le 3 décembre 2026 pour pouvoir envoyer des images).
              BUFFER_CHANNEL_IDF et BUFFER_CHANNEL_VANNES : identifiants des canaux Google Business dans Buffer.
              ADMIN_EMAIL : destinataire des emails de secours. Sans clé Buffer, chaque post dû vous est envoyé par email une fois.
            </p>
          </CardContent>
        </Card>
      )}

      {(sp.nouveau || edite) && (
        <Card>
          <CardHeader><CardTitle className="text-base">{edite ? "Modifier le post" : "Nouveau post"}</CardTitle></CardHeader>
          <CardContent>
            <FormulairePost
              key={edite?.id ?? "nouveau"}
              images={images}
              initial={edite
                ? { id: edite.id, fiche: edite.fiche, texte: edite.texte, lienCta: edite.lienCta ?? "", imageUrl: edite.imageUrl ?? "", publierLe: versDateLocaleParis(edite.publierLe) }
                : { fiche: "les_deux", texte: "", lienCta: "", imageUrl: "", publierLe: versDateLocaleParis(prochainMardi(new Date())) }}
            />
          </CardContent>
        </Card>
      )}

      <div className="flex gap-1 border-b">
        {(Object.keys(ONGLETS) as Onglet[]).map((o) => (
          <Link key={o} href={`/dashboard/posts?onglet=${o}`}
            className={`-mb-px border-b-2 px-3 py-2 text-sm ${o === onglet ? "border-primary font-medium" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
            {ONGLETS[o].titre} <span className="text-xs text-muted-foreground">({nb(o)})</span>
          </Link>
        ))}
      </div>

      <div className="space-y-3">
        {posts.length === 0 && <p className="text-sm text-muted-foreground">Aucun post dans cette liste.</p>}
        {posts.map((p) => {
          const v = verifierTexte(p.texte);
          const modifiable = p.statut !== "publie" && p.statut !== "envoi";
          return (
            <Card key={p.id}>
              <CardContent className="flex flex-wrap gap-4 p-4">
                {p.imageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.imageUrl} alt="" className="h-24 w-32 rounded-md object-cover" />
                )}
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-xs text-muted-foreground">
                    {FICHES[p.fiche as Fiche] ?? p.fiche} · {STATUTS_POST[p.statut as StatutPost] ?? p.statut} · {p.statut === "publie" && p.publieLe ? `publié le ${dateParis(p.publieLe)}` : dateParis(p.publierLe)}
                    {" · "}<span className={v.erreur ? "text-rose-600" : v.avertissement ? "text-amber-600" : ""}>{v.longueur} car.</span>
                    {!p.imageUrl && p.statut === "programme" && <span className="text-amber-600"> · sans image</span>}
                  </p>
                  <p className="whitespace-pre-wrap text-sm">{p.texte}</p>
                  {p.lienCta && <p className="text-xs">Bouton : <a href={p.lienCta} className="underline" target="_blank" rel="noreferrer">{p.lienCta}</a></p>}
                  {p.erreur && <p className="text-xs text-rose-600">{p.erreur}</p>}
                </div>
                <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:flex-col sm:items-stretch">
                  {modifiable && <Link href={`/dashboard/posts?onglet=${onglet}&edit=${p.id}`}><Button size="sm" variant="outline" className="w-full">Modifier</Button></Link>}
                  {modifiable && (
                    <form action={publierMaintenant}><input type="hidden" name="id" value={p.id} />
                      <Button size="sm" className="w-full">Publier maintenant</Button></form>
                  )}
                  {(p.statut === "programme" || p.statut === "echec") && (
                    <form action={annulerPost}><input type="hidden" name="id" value={p.id} />
                      <Button size="sm" variant="ghost" className="w-full">Annuler</Button></form>
                  )}
                  {(p.statut === "annule" || p.statut === "echec") && (
                    <form action={reactiverPost}><input type="hidden" name="id" value={p.id} />
                      <Button size="sm" variant="outline" className="w-full">{p.statut === "echec" ? "Réessayer" : "Réactiver"}</Button></form>
                  )}
                  {modifiable && (
                    <form action={replanifierPost} className="flex gap-1"><input type="hidden" name="id" value={p.id} />
                      <Input type="datetime-local" name="publierLe" defaultValue={versDateLocaleParis(p.publierLe)} className="h-8 text-xs" />
                      <Button size="sm" variant="outline">Replanifier</Button></form>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Importer le plan de posts</CardTitle></CardHeader>
        <CardContent><ImportPlan /></CardContent>
      </Card>
    </div>
  );
}
