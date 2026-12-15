import Link from "next/link";
import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";
import { Button, Card, CardContent } from "@/components/ui";
import { formatEuros } from "@/lib/utils";

export const dynamic = "force-dynamic";
const NOMS: Record<string, string> = { en_attente: "En attente (14 j)", valide: "Validé", annule: "Annulé" };

export default async function Parrainages() {
  const ctx = await requireBusiness();
  const ps = await db.parrainage.findMany({ where: { businessId: ctx.business.id }, orderBy: { createdAt: "desc" },
    include: { parrain: { select: { fullName: true, codeParrain: true, avoirCents: true } }, filleul: { select: { fullName: true } },
      booking: { select: { id: true, totalPriceCents: true } } } });
  const avoirs = await db.customer.aggregate({ where: { businessId: ctx.business.id }, _sum: { avoirCents: true } });
  const valides = ps.filter((p) => p.statut === "valide");
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Parrainages</h1>
          <p className="text-sm text-muted-foreground">−10 € pour le filleul, +10 € d&apos;avoir pour le parrain 14 jours après le paiement. 10 par parrain et par an au maximum.</p>
        </div>
        <a href="/dashboard/parrainages/export"><Button variant="outline" size="sm">Exporter (CSV)</Button></a>
      </div>
      <div className="grid gap-3 sm:grid-cols-4">
        {[["Parrainages", String(ps.length)], ["Validés", String(valides.length)], ["Chiffre des filleuls", formatEuros(ps.filter((p) => p.statut !== "annule").reduce((t, p) => t + p.booking.totalPriceCents, 0))],
          ["Avoirs non utilisés", formatEuros(avoirs._sum.avoirCents ?? 0)]].map(([t, v]) => (
          <Card key={t}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{t}</p><p className="text-lg font-bold">{v}</p></CardContent></Card>
        ))}
      </div>
      <Card>
        <CardContent className="divide-y p-0 text-sm">
          {ps.length === 0 && <p className="p-6 text-muted-foreground">Aucun parrainage pour l&apos;instant. Chaque client qui paie reçoit son code dans l&apos;email de confirmation et dans son espace.</p>}
          {ps.map((p) => (
            <div key={p.id} className="flex flex-wrap items-center gap-3 p-3">
              <span className="min-w-0 flex-1"><b>{p.parrain.fullName}</b> <span className="text-muted-foreground">({p.parrain.codeParrain})</span> → {p.filleul.fullName}</span>
              <Link href={`/dashboard/bookings/${p.booking.id}`} className="text-xs underline">{formatEuros(p.booking.totalPriceCents)}</Link>
              <span className="text-xs text-muted-foreground">{p.createdAt.toLocaleDateString("fr-FR")}</span>
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs">{NOMS[p.statut] ?? p.statut}</span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
