import Link from "next/link";
import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Label } from "@/components/ui";
import { formatEuros } from "@/lib/utils";
import { STATUTS_LOT, type StatutLot } from "@/lib/postal";
import { statsLot } from "@/lib/postal-serveur";
import { enregistrerReglages } from "./actions";

export const dynamic = "force-dynamic";

const eur = (c: number) => (c / 100).toFixed(2).replace(".", ",");

export default async function Postal() {
  const ctx = await requireBusiness();
  const [lots, reglages] = await Promise.all([
    db.lotCourrier.findMany({ where: { businessId: ctx.business.id }, orderBy: { creeLe: "desc" } }),
    db.postalReglages.findUnique({ where: { businessId: ctx.business.id } }),
  ]);
  const lignes = await Promise.all(lots.map(async (l) => ({ l, s: await statsLot(l) })));
  lignes.sort((a, b) => (b.s.roiCents ?? -Infinity) - (a.s.roiCents ?? -Infinity));
  const unit = reglages ? reglages.carteCents + reglages.papierCents + reglages.enveloppeCents + reglages.timbreCents : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Postal</h1>
          <p className="text-sm text-muted-foreground">Les tournées de courrier : carte offerte + mot déposés chez les commerces, et ce qu&apos;elles rapportent.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/dashboard/postal/nouveau"><Button size="sm">Nouveau lot</Button></Link>
          <a href="/dashboard/postal/export"><Button size="sm" variant="outline">Export rapport (CSV)</Button></a>
        </div>
      </div>

      <Card>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr>{["Lot", "Responsable", "Statut", "Prospects", "Cartes réclamées", "Commandes", "CA attribué", "ROI"].map((h) => <th key={h} className="p-3">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y">
              {lignes.length === 0 && <tr><td colSpan={8} className="p-6 text-muted-foreground">Aucun lot pour l&apos;instant. Créez une première tournée.</td></tr>}
              {lignes.map(({ l, s }) => (
                <tr key={l.id} className="hover:bg-accent/40">
                  <td className="p-3"><Link href={`/dashboard/postal/${l.id}`} className="font-medium hover:underline">{l.nom}</Link>
                    <p className="text-xs text-muted-foreground">{l.creeLe.toLocaleDateString("fr-FR")}</p></td>
                  <td className="p-3">{l.responsable}</td>
                  <td className="p-3">{STATUTS_LOT[l.statut as StatutLot] ?? l.statut}</td>
                  <td className="p-3">{s.prospects}</td>
                  <td className="p-3">{s.cartesReclamees}</td>
                  <td className="p-3">{s.commandes}</td>
                  <td className="p-3">{formatEuros(s.caCents)}</td>
                  <td className="p-3">{s.roiCents == null ? <span className="text-xs text-muted-foreground">coût non saisi</span> : <span className={s.roiCents >= 0 ? "text-emerald-600" : "text-rose-600"}>{formatEuros(s.roiCents)}</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Card className="max-w-xl">
        <CardHeader><CardTitle className="text-base">Coût d&apos;un kit (par commerce)</CardTitle></CardHeader>
        <CardContent>
          <form action={enregistrerReglages} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {([["carte", "Carte (€)", reglages?.carteCents], ["papier", "Papier (€)", reglages?.papierCents], ["enveloppe", "Enveloppe (€)", reglages?.enveloppeCents], ["timbre", "Timbre (€)", reglages?.timbreCents]] as const).map(([k, l, v]) => (
              <div key={k} className="space-y-1"><Label className="text-xs">{l}</Label><Input name={k} inputMode="decimal" defaultValue={v ? eur(v) : ""} placeholder="0,00" /></div>
            ))}
            <p className="col-span-2 self-center text-xs text-muted-foreground sm:col-span-3">{unit ? `Total : ${formatEuros(unit)} par commerce.` : "Non renseigné : le coût du lot restera à saisir."}</p>
            <Button size="sm">Enregistrer</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
