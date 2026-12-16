import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";
import { refreshStripeStatus, connectStripe } from "../actions";
import { modeStripe, configDirectManquante, EVENEMENTS_WEBHOOK, URL_WEBHOOK_DIRECT } from "@/lib/stripe";
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Label } from "@/components/ui";
import { BusinessSettingsForm, BookingSettingsForm } from "./settings-forms";
import { PromoManager } from "./promo-manager";
import { ShopProfileForm, LogoCoverUpload, GalleryManager } from "./shop-profile";

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ stripe?: string }> }) {
  const { stripe: stripeParam } = await searchParams;
  const ctx = await requireBusiness();
  const direct = modeStripe() === "direct";
  const manquant = direct ? configDirectManquante() : [];

  // returning from Stripe onboarding — refresh connection status
  if (!direct && stripeParam === "return" && ctx.business.stripe_account_id && !ctx.business.stripe_connected) {
    await refreshStripeStatus();
  }

  const [settings, promos, business, galleryPhotos] = await Promise.all([
    db.businessSettings.findUnique({ where: { businessId: ctx.business.id } }),
    db.promotion.findMany({
      where: { businessId: ctx.business.id },
      include: { _count: { select: { redemptions: true } } },
      orderBy: { createdAt: "desc" },
    }),
    db.business.findUnique({
      where: { id: ctx.business.id },
      select: { description: true, siret: true, vatNumber: true, logoUrl: true, coverPhotoUrl: true },
    }),
    db.businessPhoto.findMany({
      where: { businessId: ctx.business.id, kind: "gallery" },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: { id: true, caption: true },
    }),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold">Réglages</h1>

      {direct ? (
        <Card id="stripe">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              Paiement en ligne
              {manquant.length === 0
                ? <Badge variant="success">Actif</Badge>
                : <Badge variant="warning">À configurer</Badge>}
            </CardTitle>
            <CardDescription>
              {manquant.length === 0
                ? "Paiement en ligne : actif (encaissement direct sur votre compte Stripe)."
                : "Encaissement direct sur votre compte Stripe : configuration incomplète."}
            </CardDescription>
          </CardHeader>
          {manquant.length > 0 && (
            <CardContent className="space-y-3 text-sm">
              <div>
                <p className="font-medium">Variables manquantes sur le serveur :</p>
                <ul className="list-disc pl-5">
                  {manquant.map((k) => <li key={k}><code>{k}</code></li>)}
                </ul>
              </div>
              {manquant.includes("STRIPE_WEBHOOK_SECRET") && (
                <div>
                  <p>
                    Dans Stripe : Développeurs → Webhooks → Ajouter une destination, type « Votre compte »,
                    URL <code>{URL_WEBHOOK_DIRECT}</code>, puis copier le secret de signature (whsec_…) dans STRIPE_WEBHOOK_SECRET.
                  </p>
                  <p className="mt-2 font-medium">Événements à sélectionner :</p>
                  <ul className="list-disc pl-5">
                    {EVENEMENTS_WEBHOOK.map((e) => <li key={e}><code>{e}</code></li>)}
                  </ul>
                </div>
              )}
            </CardContent>
          )}
        </Card>
      ) : (
        <Card id="stripe">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              Stripe Connect
              {ctx.business.stripe_connected
                ? <Badge variant="success">Connecté</Badge>
                : <Badge variant="warning">Non connecté</Badge>}
            </CardTitle>
            <CardDescription>
              Les paiements de tes clients sont encaissés directement sur TON compte Stripe.
              La plateforme ne prélève aucune commission.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <form action={connectStripe}>
              <Button type="submit">
                {ctx.business.stripe_account_id ? "Reprendre / gérer l'onboarding Stripe" : "Connecter mon compte Stripe"}
              </Button>
            </form>
            {ctx.business.stripe_account_id && (
              <form action={refreshStripeStatus}>
                <Button type="submit" variant="outline">Vérifier le statut</Button>
              </form>
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Atelier</CardTitle>
            <CardDescription>Boutique publique : /b/{ctx.business.slug} (non modifiable)</CardDescription>
          </CardHeader>
          <CardContent><BusinessSettingsForm business={ctx.business} /></CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Commandes & messages</CardTitle>
            <CardDescription>Messages clients, avis Google et galerie.</CardDescription>
          </CardHeader>
          <CardContent>
            <BookingSettingsForm settings={settings ? {
              timezone: settings.timezone,
              confirmation_message: settings.confirmationMessage,
              google_review_url: settings.googleReviewUrl,
              show_public_gallery: settings.showPublicGallery,
            } : null} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Profil de l&apos;atelier</CardTitle>
          <CardDescription>
            Logo, photo de couverture, description et galerie — affichés sur ta boutique publique.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <LogoCoverUpload logoUrl={business?.logoUrl ?? null} coverUrl={business?.coverPhotoUrl ?? null} />
          <ShopProfileForm profile={{
            description: business?.description ?? null,
            siret: business?.siret ?? null,
            vat_number: business?.vatNumber ?? null,
          }} />
          <div>
            <Label className="mb-2 block">Galerie de l&apos;atelier</Label>
            <GalleryManager photos={galleryPhotos} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Codes promo</CardTitle>
          <CardDescription>
            Tes clients saisissent le code dans ta boutique — la remise s&apos;applique au total.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <PromoManager promos={promos.map((p) => ({
            id: p.id, code: p.code, label: p.label,
            discount_type: p.discountType, discount_value: p.discountValue,
            is_active: p.isActive, ends_at: p.endsAt?.toISOString() ?? null,
            usage_limit: p.usageLimit, redemptions: p._count.redemptions,
          }))} />
        </CardContent>
      </Card>
    </div>
  );
}
