import Link from "next/link";
import { requireBusiness } from "@/lib/auth";
import { statsBoutique } from "@/lib/stats";
import { formatCents } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui";

export const dynamic = "force-dynamic";

function Liste({ titre, items, unite = "" }: { titre: string; items: { cle: string; nom: string; n: number }[]; unite?: string }) {
  const max = Math.max(1, ...items.map((i) => i.n));
  return (
    <Card>
      <CardHeader><CardTitle className="text-sm">{titre}</CardTitle></CardHeader>
      <CardContent className="space-y-1.5">
        {items.length === 0 ? <p className="text-xs text-muted-foreground">Pas encore de données.</p> : items.map((i) => (
          <div key={i.cle} className="text-xs">
            <div className="flex justify-between"><span>{i.nom}</span><span className="font-medium">{i.n}{unite}</span></div>
            <div className="mt-0.5 h-1.5 rounded bg-muted"><div className="h-1.5 rounded bg-primary" style={{ width: `${(i.n * 100) / max}%` }} /></div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

export default async function StatsPage({ searchParams }: { searchParams: Promise<{ jours?: string }> }) {
  await requireBusiness();
  const jours = Math.max(1, Math.min(365, Number((await searchParams).jours) || 30));
  const s = await statsBoutique(jours);
  const t = s.tunnel;
  const etapes: [string, number][] = [["Visites", t.visites], ["Produit choisi", t.produits_choisis], ["Configurateur ouvert", t.configurateur_ouvert],
    ["Commande commencée", t.commande_commencee], ["Commandes", t.commandes]];
  const maxJour = Math.max(1, ...s.par_jour.map((j) => j.visites));
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold">Statistiques</h1>
        <div className="flex gap-1 text-sm">
          {[7, 30, 90].map((j) => (
            <Link key={j} href={`/dashboard/stats?jours=${j}`}
              className={`rounded-md border px-3 py-1 ${j === jours ? "border-primary bg-primary text-primary-foreground" : ""}`}>{j} j</Link>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[["Visites", String(s.audience.visites)], ["Commandes", String(s.ventes.commandes)], ["Conversion", `${t.conversion_pct} %`],
          ["Chiffre d'affaires", formatCents(s.ventes.chiffre_affaires_cents)], ["Panier moyen", formatCents(s.ventes.panier_moyen_cents)],
          ["Exemplaires", String(s.ventes.exemplaires)], ["Remises offres", formatCents(s.ventes.remises_offres_cents)], ["Cadeaux", String(s.ventes.cadeaux)],
        ].map(([k, v]) => (
          <div key={k} className="rounded-lg border bg-background p-4"><p className="text-xs text-muted-foreground">{k}</p><p className="text-xl font-bold">{v}</p></div>
        ))}
      </div>
      <Card>
        <CardHeader><CardTitle className="text-sm">Tunnel de vente</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {etapes.map(([k, n]) => (
            <div key={k} className="text-sm">
              <div className="flex justify-between"><span>{k}</span><span className="font-medium">{n}{t.visites ? ` · ${Math.round((n * 100) / t.visites)} %` : ""}</span></div>
              <div className="mt-1 h-2 rounded bg-muted"><div className="h-2 rounded bg-primary" style={{ width: `${t.visites ? (n * 100) / t.visites : 0}%` }} /></div>
            </div>
          ))}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-sm">Visites par jour</CardTitle></CardHeader>
        <CardContent>
          <div className="flex h-28 items-end gap-0.5">
            {s.par_jour.map((j) => (
              <div key={j.jour} className="group relative flex-1" title={`${j.jour} : ${j.visites} visites, ${j.commandes} commandes`}>
                <div className="rounded-t bg-primary/70" style={{ height: `${(j.visites * 100) / maxJour}%`, minHeight: j.visites ? 2 : 0 }} />
                {j.commandes > 0 && <div className="absolute -top-2 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-emerald-500" />}
              </div>
            ))}
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">Barres : visites · points verts : jours avec commande.</p>
        </CardContent>
      </Card>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Liste titre="Modèles commandés" items={s.demande.modeles_commandes} />
        <Liste titre="Modèles essayés" items={s.demande.modeles_choisis} />
        <Liste titre="Couleurs commandées (exemplaires)" items={s.demande.couleurs_commandees} />
        <Liste titre="Couleurs essayées" items={s.demande.couleurs_essayees} />
        <Liste titre="Polices essayées" items={s.demande.polices} />
        <Liste titre="Pictogrammes essayés" items={s.demande.pictos} />
        <Liste titre="Produits regardés" items={s.demande.produits_vus} />
        <Liste titre="Sources de visites" items={s.audience.sources} />
        <Liste titre="Commandes commencées, par source (liens ?src=)" items={s.audience.commandes_par_source} />
        <Liste titre="Appareils" items={s.audience.appareils} />
      </div>
      <p className="text-xs text-muted-foreground">
        Mesure d&apos;audience anonyme, sans cookie ni identifiant. Les mêmes chiffres sont lisibles par l&apos;atelier via
        <code className="mx-1">GET /api/atelier/stats?jours=30</code> (clé ATELIER_API_KEY).
      </p>
    </div>
  );
}
