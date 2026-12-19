import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatCents } from "@/lib/utils";
import { Badge, Card, CardContent, CardHeader, CardTitle, EmptyState } from "@/components/ui";
import { ServiceForm, ServiceRowActions } from "./service-form";
import { createNfcStarterPack } from "../actions";
import { Button } from "@/components/ui";
import { AddonManager } from "./addon-manager";

const catLabels: Record<string, string> = {
  nfc: "Cartes NFC", keychain: "Porte-clés", bookmark: "Marque-pages",
  token_clip: "Clips jetons", custom: "Sur mesure", card_holder: "Supports de cartes", presentoir: "Présentoirs avis", souvenir: "Cartes souvenir", other: "Autre",
};

export default async function ServicesPage() {
  const ctx = await requireBusiness();
  const services = await db.service.findMany({
    where: { businessId: ctx.business.id }, orderBy: { createdAt: "asc" },
    include: { addons: { where: { isActive: true }, orderBy: { createdAt: "asc" } } },
  });

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-xl font-bold">Produits</h1>
          {services.filter((s) => s.code).length < 5 && (
            <form action={createNfcStarterPack}>
              <Button type="submit" size="sm">+ Catalogue de base (cartes, porte-clés, porte-cartes NFC / QR)</Button>
            </form>
          )}
        </div>
        {services.length === 0 ? (
          <EmptyState title="Aucun produit" description="Ajoute ton premier produit avec le formulaire ci-contre." />
        ) : (
          services.map((s) => (
            <Card key={s.id} className={s.isActive ? "" : "opacity-60"}>
              <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <p className="font-medium">{s.name} {!s.isActive && <Badge variant="muted">Inactif</Badge>}</p>
                  <p className="text-sm text-muted-foreground">
                    {catLabels[s.category]} · {formatCents(s.priceCents)} · fabrication {Math.max(1, Math.round(s.durationMinutes / 1440))} j
                  </p>
                </div>
                <ServiceRowActions service={{
                  id: s.id, name: s.name, description: s.description, category: s.category,
                  price_cents: s.priceCents, duration_minutes: s.durationMinutes,
                  deposit_required: s.depositRequired, deposit_type: s.depositType,
                  deposit_value: s.depositValue, is_active: s.isActive,
                  rebook_after_days: s.rebookAfterDays, image_url: s.imageUrl, with_nfc: s.withNfc, compare_at_cents: s.compareAtCents, sans_abonnement: s.sansAbonnement, bi_tag: s.biTag, outil: s.outil, option_braille: s.optionBraille, option_led: s.optionLed, option_grattoir: s.optionGrattoir, contact_mois: s.contactMoisInclus, contact_abonnement: s.contactAbonnementCents,
                  paliers: Array.isArray(s.priceTiers) ? (s.priceTiers as { min: number; unitCents: number; lot?: boolean }[])
                    .map((t) => `${t.min}=${(t.unitCents / 100).toFixed(2).replace(".", ",")}${t.lot ? " lot" : ""}`).join(", ") : "",
                }} />
                <AddonManager serviceId={s.id}
                  addons={s.addons.map((a) => ({ id: a.id, name: a.name, price_cents: a.priceCents }))} />
              </CardContent>
            </Card>
          ))
        )}
      </div>
      <Card className="h-fit">
        <CardHeader><CardTitle>Nouveau produit</CardTitle></CardHeader>
        <CardContent><ServiceForm /></CardContent>
      </Card>
    </div>
  );
}
