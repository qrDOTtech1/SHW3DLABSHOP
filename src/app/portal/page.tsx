import Link from "next/link";
import { requirePortalCustomer } from "@/lib/portal-auth";
import { db } from "@/lib/db";
import { formatCents, formatDateTime } from "@/lib/utils";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, StatusBadge } from "@/components/ui";
import { portalSignOut, setPortalConsent } from "./actions";
import { ThemeToggle } from "@/components/theme-toggle";
import { CarteContactForm } from "./carte-contact-form";
import { profilSchema } from "@/lib/contact";
import { formatEuros } from "@/lib/utils";

function loyaltyLabel(completed: number, isVip: boolean) {
  if (isVip) return { label: "Client VIP ⭐", variant: "success" };
  if (completed >= 5) return { label: "Client fidèle", variant: "success" };
  if (completed >= 2) return { label: "Client régulier", variant: "secondary" };
  return { label: "Bienvenue !", variant: "muted" };
}

export default async function PortalPage() {
  const customer = await requirePortalCustomer();
  const now = new Date();

  const [bookings, photos, consent, settings, promos] = await Promise.all([
    db.booking.findMany({
      where: { customerId: customer.id, businessId: customer.businessId },
      include: { service: true },
      orderBy: { startsAt: "desc" }, take: 50,
    }),
    db.bookingPhoto.findMany({
      where: {
        businessId: customer.businessId,
        OR: [
          { customerId: customer.id },
          { booking: { customerId: customer.id } },
        ],
      },
      select: { id: true, kind: true, caption: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], take: 40,
    }),
    db.customerConsent.findUnique({
      where: { customerId_consentType: { customerId: customer.id, consentType: "public_photos" } },
    }),
    db.businessSettings.findUnique({ where: { businessId: customer.businessId }, select: { timezone: true } }),
    db.promotion.findMany({
      where: {
        businessId: customer.businessId, isActive: true,
        OR: [{ endsAt: null }, { endsAt: { gte: now } }],
      },
      take: 3,
    }),
  ]);

  const tz = settings?.timezone ?? "Europe/Paris";
  const cartes = await db.shortLink.findMany({
    where: { bookingId: { in: bookings.map((b) => b.id) } }, orderBy: { createdAt: "desc" },
  });
  const tarif = (bookingId: string | null) => bookings.find((b) => b.id === bookingId)?.service.contactAbonnementCents ?? null;
  const upcoming = bookings.filter((b) => ["pending", "confirmed"].includes(b.status));
  const past = bookings.filter((b) => !["pending", "confirmed"].includes(b.status));
  const completedCount = bookings.filter((b) => b.status === "completed").length;
  const loyalty = loyaltyLabel(completedCount, customer.isVip);
  const biz = customer.business;

  return (
    <main className="min-h-screen bg-muted/40">
      <header className="border-b bg-background">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-4">
          <div className="flex items-center gap-2">
            {biz.logoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={biz.logoUrl} alt="" className="h-8 w-8 rounded-full object-cover" />
            )}
            <span className="font-semibold">{biz.name}</span>
          </div>
          <div className="flex items-center gap-1">
            <form action={portalSignOut}><Button variant="ghost" size="sm">Déconnexion</Button></form>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-2xl space-y-4 px-4 py-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-bold">Bonjour {customer.fullName.split(" ")[0]} 👋</h1>
            <Badge variant={loyalty.variant}>{loyalty.label}</Badge>
          </div>
          <Link href={`/b/${biz.slug}`}>
            <Button>Commander à nouveau</Button>
          </Link>
        </div>

        {promos.length > 0 && (
          <Card className="border-emerald-300 bg-emerald-50">
            <CardContent className="p-4 text-sm">
              {promos.map((p) => (
                <p key={p.id}>
                  <strong>{p.label || "Promo"}</strong> — code <strong>{p.code}</strong> :{" "}
                  {p.discountType === "fixed" ? `${formatCents(p.discountValue)} de remise` : `-${p.discountValue}%`}
                  {p.endsAt ? ` (jusqu'au ${formatDateTime(p.endsAt.toISOString(), tz)})` : ""}
                </p>
              ))}
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader><CardTitle>Commandes en cours</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {upcoming.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Aucune commande en cours. <Link href={`/b/${biz.slug}`} className="underline">Retourner à la boutique</Link>
              </p>
            ) : upcoming.map((b) => (
              <div key={b.id} className="flex items-center justify-between rounded-md border p-3 text-sm">
                <div>
                  <p className="font-medium">{b.quantity > 1 ? `${b.quantity} × ` : ""}{b.service.name}</p>
                  <p className="text-xs text-muted-foreground">
                    Commandée le {formatDateTime(b.startsAt.toISOString(), tz)}
                    {b.trackingNumber ? ` · suivi ${b.trackingNumber}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span>{formatCents(b.totalPriceCents)}</span>
                  <StatusBadge status={b.status} />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {photos.length > 0 && (
          <Card>
            <CardHeader><CardTitle>Photos de mes commandes</CardTitle></CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-2">
                {photos.map((p) => (
                  <figure key={p.id}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/api/photos/${p.id}`} alt={p.caption ?? p.kind}
                      className="aspect-square w-full rounded-md border object-cover" />
                    <figcaption className="mt-0.5 text-center text-[11px] text-muted-foreground">
                      {p.kind === "before" ? "Avant" : p.kind === "after" ? "Après" : p.caption ?? ""}
                    </figcaption>
                  </figure>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {cartes.length > 0 && (
          <Card>
            <CardHeader><CardTitle>Mes cartes de contact</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              {cartes.map((c) => {
                const modifiable = c.modifiableJusquau && c.modifiableJusquau > now;
                const p = profilSchema.safeParse(c.profil);
                return (
                  <div key={c.id} className="space-y-2 rounded-md border p-3 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <a href={`/r/${c.code}`} target="_blank" rel="noreferrer" className="font-medium underline">shw3d.pro/r/{c.code}</a>
                      <span className="text-xs text-muted-foreground">{c.clics} scan(s)</span>
                    </div>
                    {modifiable ? (
                      <>
                        <p className="text-xs text-muted-foreground">Modifiable jusqu&apos;au {formatDateTime(c.modifiableJusquau!.toISOString(), tz)}</p>
                        <CarteContactForm id={c.id} mode={c.mode} url={c.url} profil={p.success ? p.data : profilSchema.parse({})} />
                      </>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        Votre carte reste en ligne et fonctionne toujours.{" "}
                        {c.modifiableJusquau
                          ? <>Pour la modifier à nouveau et suivre les scans : {tarif(c.bookingId) ? `${formatEuros(tarif(c.bookingId)!)}/mois` : "option de suivi"}, sans engagement — répondez à l&apos;email de votre commande ou écris-nous.</>
                          : <>Elle a été réglée à la commande ; pour un changement, répondez à l&apos;email de votre commande.</>}
                      </p>
                    )}
                  </div>
                );
              })}
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader><CardTitle>Historique des commandes</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {past.length === 0 ? <p className="text-sm text-muted-foreground">—</p> :
              past.slice(0, 10).map((b) => (
                <div key={b.id} className="flex items-center justify-between rounded-md border p-3 text-sm">
                  <div>
                    <p className="font-medium">{b.quantity > 1 ? `${b.quantity} × ` : ""}{b.service.name}</p>
                    <p className="text-xs text-muted-foreground">{formatDateTime(b.startsAt.toISOString(), tz)}</p>
                  </div>
                  <StatusBadge status={b.status} />
                </div>
              ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Mes photos et la galerie publique</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p className="text-muted-foreground">
              {biz.name} peut présenter des photos de vos commandes réalisées dans sa galerie
              publique, uniquement avec votre accord. Vous pouvez changer d&apos;avis à tout moment.
            </p>
            <form action={setPortalConsent}>
              <input type="hidden" name="granted" value={consent?.granted ? "false" : "true"} />
              <Button type="submit" variant={consent?.granted ? "outline" : "default"} size="sm">
                {consent?.granted ? "Retirer mon accord" : "Donner mon accord"}
              </Button>
            </form>
            <p className="text-xs text-muted-foreground">
              Statut actuel : {consent?.granted ? "accord donné ✅" : "pas d'accord — aucune photo publiée"}
            </p>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-muted-foreground">
          {[biz.phone, biz.email].filter(Boolean).join(" · ")}
        </p>
      </div>
    </main>
  );
}
