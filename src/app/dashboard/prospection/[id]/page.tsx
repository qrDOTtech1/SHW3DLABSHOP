import Link from "next/link";
import { notFound } from "next/navigation";
import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Label, Textarea } from "@/components/ui";
import { STATUTS, TYPES_ACTION } from "@/lib/prospection";
import { modifierProspect, noterEchange, supprimerProspect } from "../actions";

export const dynamic = "force-dynamic";

const jour = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");

export default async function FicheProspect({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireBusiness();
  const p = await db.prospect.findFirst({ where: { id: (await params).id, businessId: ctx.business.id },
    include: { actions: { orderBy: { createdAt: "desc" } } } });
  if (!p) notFound();
  const dans3j = new Date(Date.now() + 3 * 86400_000);
  return (
    <div className="space-y-4">
      <Link href="/dashboard/prospection" className="text-sm text-muted-foreground hover:underline">← Prospection</Link>
      <div className="flex flex-wrap items-baseline gap-3">
        <h1 className="text-xl font-bold">{p.entreprise || p.nom}</h1>
        <span className="text-sm text-muted-foreground">{[p.nom, p.metier, p.ville].filter(Boolean).join(" · ")}</span>
      </div>
      <div className="flex flex-wrap gap-2 text-sm">
        {p.telephone && <a href={`tel:${p.telephone}`}><Button size="sm">Appeler {p.telephone}</Button></a>}
        {p.email && <a href={`mailto:${p.email}`}><Button size="sm" variant="outline">Écrire</Button></a>}
        {p.site && <a href={p.site} target="_blank" rel="noreferrer"><Button size="sm" variant="outline">Site</Button></a>}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Noter un échange</CardTitle></CardHeader>
          <CardContent>
            <form action={noterEchange} className="space-y-3">
              <input type="hidden" name="id" value={p.id} />
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1"><Label className="text-xs">Type</Label>
                  <select name="type" className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm">
                    {Object.entries(TYPES_ACTION).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select></div>
                <div className="space-y-1"><Label className="text-xs">Nouveau statut</Label>
                  <select name="statut" defaultValue={p.statut} className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm">
                    {Object.entries(STATUTS).map(([k, v]) => <option key={k} value={k}>{v.nom}</option>)}
                  </select></div>
              </div>
              <Textarea name="resume" rows={3} placeholder="Ce qui s'est dit, la prochaine étape…" />
              <div className="space-y-1"><Label className="text-xs">Prochaine relance</Label>
                <Input type="date" name="prochaine_action" defaultValue={jour(p.prochaineAction) || jour(dans3j)} /></div>
              <Button size="sm">Enregistrer</Button>
            </form>
            <div className="mt-6 space-y-3">
              {p.actions.length === 0 && <p className="text-sm text-muted-foreground">Aucun échange pour l&apos;instant.</p>}
              {p.actions.map((a) => (
                <div key={a.id} className="border-l-2 border-primary/40 pl-3 text-sm">
                  <p className="text-xs text-muted-foreground">{a.createdAt.toLocaleString("fr-FR")} · {TYPES_ACTION[a.type as keyof typeof TYPES_ACTION] ?? a.type}</p>
                  <p className="whitespace-pre-wrap">{a.resume || "—"}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Fiche</CardTitle></CardHeader>
          <CardContent>
            <form action={modifierProspect} className="grid gap-2 sm:grid-cols-2">
              <input type="hidden" name="id" value={p.id} />
              {([["entreprise", "Entreprise", p.entreprise], ["nom", "Contact", p.nom], ["metier", "Métier", p.metier], ["adresse", "Adresse (rue)", p.adresse], ["ville", "Ville", p.ville],
                 ["code_postal", "Code postal", p.codePostal], ["telephone", "Téléphone", p.telephone], ["email", "Email", p.email],
                 ["site", "Site", p.site], ["source", "Source", p.source]] as const).map(([k, l, v]) => (
                <div key={k} className="space-y-1"><Label className="text-xs">{l}</Label><Input name={k} defaultValue={v} /></div>
              ))}
              <div className="space-y-1"><Label className="text-xs">Statut</Label>
                <select name="statut" defaultValue={p.statut} className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm">
                  {Object.entries(STATUTS).map(([k, v]) => <option key={k} value={k}>{v.nom}</option>)}
                </select></div>
              <div className="space-y-1"><Label className="text-xs">Prochaine relance</Label><Input type="date" name="prochaine_action" defaultValue={jour(p.prochaineAction)} /></div>
              <div className="space-y-1"><Label className="text-xs">Montant (devis ou commande, €)</Label>
                <Input name="montant" defaultValue={p.montantCents ? String(p.montantCents / 100) : ""} /></div>
              <div className="space-y-1 sm:col-span-2"><Label className="text-xs">Notes</Label><Textarea name="notes" rows={4} defaultValue={p.notes} /></div>
              <div className="flex gap-2 sm:col-span-2"><Button size="sm">Enregistrer la fiche</Button></div>
            </form>
            <form action={supprimerProspect} className="mt-4">
              <input type="hidden" name="id" value={p.id} />
              <Button size="sm" variant="ghost" className="text-destructive">Supprimer ce prospect</Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
