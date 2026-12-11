import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatCents } from "@/lib/utils";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState } from "@/components/ui";
import { deleteOffer, toggleOffer } from "./actions";
import { OfferForm } from "./offer-form";

export default async function OffresPage() {
  const ctx = await requireBusiness();
  const [offres, produits] = await Promise.all([
    db.offer.findMany({ where: { businessId: ctx.business.id }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] }),
    db.service.findMany({ where: { businessId: ctx.business.id }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  const declenchees = await db.booking.groupBy({ by: ["offerLabel"], where: { businessId: ctx.business.id, offerLabel: { not: null } }, _count: { _all: true } });
  const cadeaux = await db.booking.count({ where: { businessId: ctx.business.id, giftLabel: { not: null } } });
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-3">
        <h1 className="text-xl font-bold">Offres</h1>
        <p className="text-sm text-muted-foreground">
          Affichées en bandeau sur le site et dans le tunnel (« encore 1 exemplaire pour… »), appliquées automatiquement
          à la commande. Une seule remise s&apos;applique (la meilleure) ; tous les cadeaux atteints sont offerts.
        </p>
        {offres.length === 0 ? <EmptyState title="Aucune offre" /> : offres.map((o) => (
          <Card key={o.id} className={o.isActive ? "" : "opacity-60"}>
            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <p className="font-medium">{o.label} {!o.isActive && <Badge variant="muted">inactive</Badge>}</p>
                <p className="text-xs text-muted-foreground">
                  {o.kind === "quantite" ? `Remise ${o.discountPercent} %` : `Cadeau : ${o.giftLabel}`}
                  {o.minQuantity ? ` · dès ${o.minQuantity} ex.` : ""}{o.minTotalCents ? ` · dès ${formatCents(o.minTotalCents)}` : ""}
                  {o.serviceId ? ` · ${produits.find((p) => p.id === o.serviceId)?.name ?? "produit"}` : " · tous produits"}
                  {o.kind === "quantite" ? ` · déclenchée ${declenchees.find((x) => x.offerLabel === o.label)?._count._all ?? 0} fois` : ""}
                </p>
              </div>
              <div className="flex gap-2">
                <form action={toggleOffer}><input type="hidden" name="id" value={o.id} />
                  <Button size="sm" variant="outline">{o.isActive ? "Désactiver" : "Activer"}</Button></form>
                <form action={deleteOffer}><input type="hidden" name="id" value={o.id} />
                  <Button size="sm" variant="ghost">Supprimer</Button></form>
              </div>
            </CardContent>
          </Card>
        ))}
        <p className="text-xs text-muted-foreground">Commandes avec cadeau : {cadeaux}.</p>
      </div>
      <Card className="h-fit">
        <CardHeader><CardTitle>Nouvelle offre</CardTitle></CardHeader>
        <CardContent><OfferForm produits={produits} /></CardContent>
      </Card>
    </div>
  );
}
