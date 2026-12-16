import Link from "next/link";
import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Label } from "@/components/ui";
import { ORDRE_PIPELINE, STATUTS, type Statut } from "@/lib/prospection";
import { formatEuros } from "@/lib/utils";
import { actionGroupee, changerStatut, creerProspect } from "./actions";
import { ImportForm } from "./import-form";

export const dynamic = "force-dynamic";

function Pastille({ s }: { s: string }) {
  const x = STATUTS[s as Statut] ?? STATUTS.a_contacter;
  return <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-medium text-white ${x.couleur}`}>{x.nom}</span>;
}

export default async function Prospection({ searchParams }: { searchParams: Promise<{ statut?: string; q?: string; metier?: string; ville?: string; archives?: string }> }) {
  const ctx = await requireBusiness();
  const f = await searchParams;
  const tous = await db.prospect.findMany({ where: { businessId: ctx.business.id, ...(f.archives ? {} : { archive: false }) }, orderBy: [{ prochaineAction: "asc" }, { updatedAt: "desc" }],
    include: { actions: { orderBy: { createdAt: "desc" }, take: 1 } } });
  const finJour = new Date(); finJour.setHours(23, 59, 59, 999);
  const aRelancer = tous.filter((p) => p.prochaineAction && p.prochaineAction <= finJour && !["gagne", "perdu", "stop"].includes(p.statut));
  const q = (f.q ?? "").toLowerCase();
  const liste = tous.filter((p) => (!f.statut || p.statut === f.statut) && (!f.metier || p.metier === f.metier) && (!f.ville || p.ville === f.ville)
    && (!q || [p.nom, p.entreprise, p.telephone, p.email, p.notes].join(" ").toLowerCase().includes(q)));
  const compte = (s: string) => tous.filter((p) => p.statut === s).length;
  const contactes = tous.filter((p) => p.statut !== "a_contacter").length;
  const gagnes = tous.filter((p) => p.statut === "gagne");
  const ca = gagnes.reduce((t, p) => t + (p.montantCents ?? 0), 0);
  const metiers = [...new Set(tous.map((p) => p.metier).filter(Boolean))].sort();
  const villes = [...new Set(tous.map((p) => p.ville).filter(Boolean))].sort();
  const lienFiltre = (o: Record<string, string | undefined>) => "/dashboard/prospection?" + new URLSearchParams(Object.entries({ ...f, ...o }).filter(([, v]) => v) as [string, string][]).toString();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Prospection</h1>
          <p className="text-sm text-muted-foreground">Les professionnels à démarcher, où vous en êtes avec chacun, et qui relancer aujourd&apos;hui.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/dashboard/prospection/sources"><Button variant="outline" size="sm">Sources automatiques</Button></Link>
          <Link href="/dashboard/prospection/campagne"><Button size="sm">Campagnes email</Button></Link>
          <a href="/dashboard/prospection/export"><Button variant="outline" size="sm">Exporter (CSV)</Button></a>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        {[["Prospects", String(tous.length)], ["Contactés", `${contactes} (${tous.length ? Math.round((contactes * 100) / tous.length) : 0} %)`],
          ["Gagnés", `${gagnes.length}${contactes ? ` · ${Math.round((gagnes.length * 100) / contactes)} % des contactés` : ""}`], ["Chiffre gagné", formatEuros(ca)]].map(([t, v]) => (
          <Card key={t}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{t}</p><p className="text-lg font-bold">{v}</p></CardContent></Card>
        ))}
      </div>

      <div className="flex flex-wrap gap-2 text-sm">
        <Link href={lienFiltre({ statut: undefined })} className={`rounded-full border px-3 py-1 ${!f.statut ? "border-primary font-semibold" : ""}`}>Tous ({tous.length})</Link>
        {[...ORDRE_PIPELINE, "perdu", "stop"].map((s) => (
          <Link key={s} href={lienFiltre({ statut: s })} className={`rounded-full border px-3 py-1 ${f.statut === s ? "border-primary font-semibold" : ""}`}>
            {STATUTS[s as Statut].nom} ({compte(s)})
          </Link>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          {aRelancer.length > 0 && !f.statut && (
            <Card className="border-primary/50">
              <CardHeader><CardTitle className="text-base">À relancer aujourd&apos;hui ({aRelancer.length})</CardTitle></CardHeader>
              <CardContent className="space-y-1 text-sm">
                {aRelancer.map((p) => (
                  <Link key={p.id} href={`/dashboard/prospection/${p.id}`} className="flex items-center justify-between rounded px-2 py-1.5 hover:bg-accent">
                    <span><b>{p.entreprise || p.nom}</b> <span className="text-muted-foreground">· {p.metier} · {p.ville}</span></span>
                    <span className="flex items-center gap-2"><a href={`tel:${p.telephone}`} className="text-xs underline">{p.telephone}</a><Pastille s={p.statut} /></span>
                  </Link>
                ))}
              </CardContent>
            </Card>
          )}

          <form className="flex flex-wrap gap-2">
            {f.statut && <input type="hidden" name="statut" value={f.statut} />}
            <Input name="q" defaultValue={f.q} placeholder="Rechercher (nom, téléphone, notes…)" className="max-w-xs" />
            <select name="metier" defaultValue={f.metier ?? ""} className="h-9 rounded-md border border-input bg-background px-2 text-sm">
              <option value="">Tous les métiers</option>{metiers.map((m) => <option key={m}>{m}</option>)}
            </select>
            <select name="ville" defaultValue={f.ville ?? ""} className="h-9 rounded-md border border-input bg-background px-2 text-sm">
              <option value="">Toutes les villes</option>{villes.map((m) => <option key={m}>{m}</option>)}
            </select>
            <label className="flex items-center gap-1 text-xs"><input type="checkbox" name="archives" value="1" defaultChecked={!!f.archives} /> Afficher les archivés</label>
            <Button size="sm" variant="outline">Filtrer</Button>
          </form>

          <form id="lot" action={actionGroupee} className="flex flex-wrap items-center gap-2 rounded-md border bg-muted/40 p-2 text-sm">
            <span className="text-xs text-muted-foreground">Lignes cochées :</span>
            <select name="quoi" className="h-8 rounded-md border border-input bg-background px-2 text-xs">
              <option value="courrier">Courrier envoyé (note + contacté + relance J+14)</option>
              {Object.entries(STATUTS).map(([k, v]) => <option key={k} value={k}>Passer en « {v.nom} »</option>)}
            </select>
            <Input name="note" placeholder="Note (facultatif)" className="h-8 max-w-xs text-xs" />
            <Button size="sm" className="h-8">Appliquer</Button>
          </form>
          <Card>
            <CardContent className="divide-y p-0">
              {liste.length === 0 && <p className="p-6 text-sm text-muted-foreground">Aucun prospect. Importez une liste du commercial ou ajoutez-en un à droite.</p>}
              {liste.map((p) => (
                <div key={p.id} className="flex flex-wrap items-center gap-3 p-3 text-sm">
                  <input type="checkbox" name="ids" value={p.id} form="lot" aria-label="Sélectionner" className="h-4 w-4" />
                  <Link href={`/dashboard/prospection/${p.id}`} className="min-w-0 flex-1">
                    <p className="truncate font-medium">{p.archive && <span className="mr-1 rounded bg-muted px-1.5 text-[10px] font-normal text-muted-foreground">archivé</span>}{p.entreprise || p.nom}{p.entreprise && p.nom ? <span className="font-normal text-muted-foreground"> · {p.nom}</span> : null}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {[p.metier, p.ville, p.telephone].filter(Boolean).join(" · ")}
                      {p.actions[0] ? ` · dernier échange le ${p.actions[0].createdAt.toLocaleDateString("fr-FR")}` : ""}
                      {p.prochaineAction ? ` · relance le ${p.prochaineAction.toLocaleDateString("fr-FR")}` : ""}
                    </p>
                  </Link>
                  <form action={changerStatut} className="flex items-center gap-1">
                    <input type="hidden" name="id" value={p.id} />
                    <select name="statut" defaultValue={p.statut} className="h-8 rounded-md border border-input bg-background px-1 text-xs">
                      {Object.entries(STATUTS).map(([k, v]) => <option key={k} value={k}>{v.nom}</option>)}
                    </select>
                    <Button size="sm" variant="ghost" className="h-8 px-2 text-xs">OK</Button>
                  </form>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Importer une liste</CardTitle></CardHeader>
            <CardContent><ImportForm /></CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-base">Ajouter un prospect</CardTitle></CardHeader>
            <CardContent>
              <form action={creerProspect} className="space-y-2">
                {([["entreprise", "Entreprise"], ["nom", "Contact"], ["metier", "Métier"], ["ville", "Ville"], ["telephone", "Téléphone"], ["email", "Email"], ["source", "Source (où trouvé)"]] as const).map(([k, l]) => (
                  <div key={k} className="space-y-1"><Label className="text-xs">{l}</Label><Input name={k} /></div>
                ))}
                <Button size="sm" className="w-full">Ajouter</Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
