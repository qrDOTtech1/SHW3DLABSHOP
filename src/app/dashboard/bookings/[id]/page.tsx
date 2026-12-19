import Link from "next/link";
import { notFound } from "next/navigation";
import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";
import { updateBookingStatus, updateOrderTracking } from "../../actions";
import { formatCents, formatDateTime } from "@/lib/utils";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, StatusBadge } from "@/components/ui";
import { PhotoPanel } from "./photo-panel";
import { RefundButton } from "./refund-button";
import { nfcConfigSchema } from "@/lib/nfc-catalog";
import { REFUS } from "@/lib/orders";
import { adminModifierCarte, changerDestination, prolongerCarte } from "../../liens/actions";
import { profilSchema } from "@/lib/contact";
import { statsCarte } from "@/lib/carte-stats";
import { CarteStatsVue } from "@/components/carte-stats-vue";
import { CarteContactForm } from "@/app/portal/carte-contact-form";

/** La commande stocke le réglage moteur + la config d'origine (_config) pour ré-afficher l'aperçu. */
function rebuildCfg(j: Record<string, unknown>) {
  return (j._config as Record<string, unknown>) ?? {};
}

const transitions: Record<string, [string, string][]> = {
  pending: [["confirmed", "Lancer la fabrication"], ["cancelled", "Annuler"]],
  confirmed: [["completed", "Prête / expédiée"], ["no_show", "Retournée"], ["cancelled", "Annuler"]],
  completed: [], cancelled: [], no_show: [],
};

export default async function BookingDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ refus?: string }> }) {
  const { id } = await params, { refus } = await searchParams;
  const ctx = await requireBusiness();

  const booking = await db.booking.findFirst({
    where: { id, businessId: ctx.business.id },
    include: {
      service: true, customer: true,
      bookingAddons: true,
      photos: { select: { id: true, kind: true, isShareable: true }, orderBy: { createdAt: "asc" } },
    },
  });
  if (!booking) notFound();

  const consent = await db.customerConsent.findUnique({
    where: { customerId_consentType: { customerId: booking.customerId, consentType: "public_photos" } },
  });

  const [settings, history, payments] = await Promise.all([
    db.businessSettings.findUnique({ where: { businessId: ctx.business.id }, select: { timezone: true } }),
    db.bookingStatusHistory.findMany({ where: { bookingId: id }, orderBy: { changedAt: "desc" } }),
    db.payment.findMany({ where: { bookingId: id }, orderBy: { createdAt: "desc" } }),
  ]);
  const tz = settings?.timezone ?? "Europe/Paris";
  const renderHash = (booking.configJson as Record<string, unknown> | null)?._renderHash as string | undefined;
  const render = renderHash
    ? await db.nfcRender.findUnique({ where: { hash: renderHash }, select: { status: true } })
    : null;
  const liens = await db.shortLink.findMany({ where: { bookingId: booking.id }, include: { demandes: { orderBy: { createdAt: "desc" }, take: 5 } } });
  const statsLiens = new Map(await Promise.all(liens.filter((l) => l.mode === "carte").map(async (l) => [l.id, await statsCarte(l.id)] as const)));
  const nfc = nfcConfigSchema.safeParse(booking.configJson ? { ...(booking.configJson as object), ...rebuildCfg(booking.configJson as Record<string, unknown>) } : null);

  return (
    <div className="space-y-6">
      <Link href="/dashboard/bookings" className="text-sm text-muted-foreground hover:underline">← Commandes</Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold">{booking.quantity > 1 ? `${booking.quantity} × ` : ""}{booking.service.name} — {booking.customer.fullName}</h1>
        <StatusBadge status={booking.status} />
      </div>

      {(refus === "payee" || refus === "injoignable") && <p role="alert" className="rounded-md border border-destructive p-3 text-sm font-medium">{REFUS[refus]}</p>}
      <div className="flex flex-wrap gap-2">
        {(transitions[booking.status] ?? []).map(([status, label]) => (
          <form key={status} action={updateBookingStatus}>
            <input type="hidden" name="id" value={booking.id} />
            <input type="hidden" name="status" value={status} />
            <Button type="submit" variant={status === "cancelled" ? "destructive" : "default"} size="sm">{label}</Button>
          </form>
        ))}
        {booking.status === "completed" && (
          <Link href={`/dashboard/invoices/new?booking_id=${booking.id}`}>
            <Button variant="outline" size="sm">Facturer</Button>
          </Link>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader><CardTitle>Détails</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p><span className="text-muted-foreground">Commandée le :</span> {formatDateTime(booking.startsAt.toISOString(), tz)}</p>
            <p><span className="text-muted-foreground">Prête vers le :</span> {formatDateTime(booking.endsAt.toISOString(), tz)}</p>
            <p><span className="text-muted-foreground">Quantité :</span> {booking.quantity}</p>
            {booking.personalization && (
              <p className="rounded-md bg-primary/10 p-2"><span className="text-muted-foreground">Personnalisation :</span> <strong>{booking.personalization}</strong></p>
            )}
            {booking.offerLabel && <p className="text-emerald-600">Offre : {booking.offerLabel} (−{formatCents(booking.offerDiscountCents)})</p>}
            {booking.giftLabel && <p className="rounded-md bg-emerald-500/10 p-2 font-medium text-emerald-700">🎁 À joindre : {booking.giftLabel}</p>}
            <p><span className="text-muted-foreground">Total :</span> {formatCents(booking.totalPriceCents)}</p>
            {booking.bookingAddons.length > 0 && (
              <p>
                <span className="text-muted-foreground">Options :</span>{" "}
                {booking.bookingAddons.map((a) => `${a.name} (+${formatCents(a.priceCents)})`).join(", ")}
              </p>
            )}
            <p>
              <span className="text-muted-foreground">Paiement en ligne :</span> {formatCents(booking.depositAmountCents)}{" "}
              {booking.depositAmountCents > 0 && (
                <Badge variant={booking.depositPaid ? "success" : "warning"}>{booking.depositPaid ? "payé" : "non payé"}</Badge>
              )}
            </p>
            {booking.notes && <p><span className="text-muted-foreground">Notes :</span> {booking.notes}</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Client & livraison</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>
              <Link href={`/dashboard/customers/${booking.customer.id}`} className="font-medium hover:underline">
                {booking.customer.fullName}
              </Link><br />
              <span className="text-muted-foreground">{[booking.customer.email, booking.customer.phone].filter(Boolean).join(" · ")}</span>
            </p>
            <p>
              <span className="text-muted-foreground">Mode :</span>{" "}
              {booking.deliveryMethod === "ship" ? "Expédition" : "Retrait à l'atelier"}
              {booking.shippingAddress && <><br /><span className="whitespace-pre-line">{booking.shippingAddress}</span></>}
            </p>
            {booking.deliveryMethod === "ship" && (
              <form action={updateOrderTracking} className="flex gap-2">
                <input type="hidden" name="id" value={booking.id} />
                <input name="tracking_number" defaultValue={booking.trackingNumber ?? ""}
                  placeholder="N° de suivi colis"
                  className="flex h-8 w-full rounded-md border border-input bg-background px-2 text-xs" />
                <Button type="submit" size="sm" variant="outline">OK</Button>
              </form>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Paiements & historique</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {payments.map((p) => (
              <div key={p.id} className="flex justify-between rounded-md border p-2">
                <span>{formatCents(p.amountCents)}</span>
                <StatusBadge status={p.status} />
              </div>
            ))}
            {["cancelled", "no_show"].includes(booking.status) && payments.some((p) => p.status === "succeeded") && (
              <RefundButton bookingId={booking.id} />
            )}
            {history.map((h) => (
              <p key={h.id} className="text-xs text-muted-foreground">
                {formatDateTime(h.changedAt.toISOString(), tz)} : {h.oldStatus ?? "—"} → {h.newStatus}
              </p>
            ))}
          </CardContent>
        </Card>
      </div>

      {nfc.success && (
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Configuration NFC (prête pour 3DLAB)</CardTitle>
            <a href={`/api/orders/${booking.id}/config`}>
              <Button variant="outline" size="sm">Télécharger les réglages .json</Button>
            </a>
          </CardHeader>
          <CardContent className="space-y-3">
            {render?.status === "done" && renderHash ? (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {(["trois_quarts", "face", "dessus", "detail", "situation"] as const).map((v) => (
                  <a key={v} href={`/api/nfc/render/${renderHash}/${v}`} target="_blank" rel="noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/api/nfc/render/${renderHash}/${v}`} alt={`Rendu ${v}`}
                      className="aspect-[4/3] w-full rounded-md border bg-white object-cover" loading="lazy" />
                  </a>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Photo exacte {render ? `en cours de calcul par un poste 3DLAB (statut : ${render.status})` : "non demandée"}.
              </p>
            )}
            <p className="text-xs text-muted-foreground">{booking.personalization}</p>
            {nfc.success && nfc.data.logoId && (
              <p className="text-xs">Logo du client : <a className="underline" href={`/api/atelier/fichiers/${nfc.data.logoId}`} target="_blank" rel="noreferrer">voir le fichier</a>
                <span className="text-muted-foreground"> (3DLAB le récupère tout seul)</span></p>
            )}
            {liens.map((l) => (
              <form key={l.id} action={changerDestination} className="flex flex-wrap items-center gap-2 rounded-md border p-2 text-xs">
                <input type="hidden" name="id" value={l.id} />
                <span className="font-medium">shw3d.pro/r/{l.code}</span><span className="text-muted-foreground">→</span>
                <input name="url" defaultValue={l.url} className="h-8 min-w-60 flex-1 rounded-md border border-input bg-background px-2" />
                <Button size="sm" variant="outline">Changer la destination</Button>
                <span className="text-muted-foreground">{l.clics} scan(s)</span>
                <span className="w-full text-muted-foreground">
                  {l.mode === "carte" ? "Carte de contact" : "Redirection"} ·{" "}
                  {l.modifiableJusquau ? `modifiable par le client jusqu'au ${l.modifiableJusquau.toLocaleDateString("fr-FR")}` : "fixée à la commande"}
                  {" · "}<a href={`/r/${l.code}`} target="_blank" rel="noreferrer" className="underline">voir</a>
                </span>
              </form>
            ))}
            {liens.map((l) => (
              <div key={`p-${l.id}`} className="flex flex-wrap gap-2">
                {[1, 12].map((m) => (
                  <form key={m} action={prolongerCarte}>
                    <input type="hidden" name="id" value={l.id} /><input type="hidden" name="mois" value={m} />
                    <Button size="sm" variant="outline">Prolonger de {m} mois</Button>
                  </form>
                ))}
              </div>
            ))}
            {liens.filter((l) => l.mode === "carte").map((l) => (
              <div key={`c-${l.id}`} className="space-y-2">
                <p className="text-xs text-muted-foreground">
                  Abonnement : {l.abonnement ?? "aucun"}{l.stripeSubscriptionId ? ` (${l.stripeSubscriptionId})` : ""}
                </p>
                <CarteStatsVue s={statsLiens.get(l.id)!} total={l.clics} />
                {l.demandes.length > 0 && (
                  <div className="text-xs">
                    <p className="font-medium">Demandes « Me recontacter »</p>
                    {l.demandes.map((d) => <p key={d.id} className="text-muted-foreground">{d.createdAt.toLocaleDateString("fr-FR")} · {d.nom} · {d.coordonnee}{d.message ? ` · ${d.message}` : ""}</p>)}
                  </div>
                )}
                <details className="rounded-md border p-2">
                  <summary className="cursor-pointer text-sm font-medium">Configurer la carte du client (service gratuit)</summary>
                  <div className="mt-3">
                    <CarteContactForm id={l.id} code={l.code} mode={l.mode} url={l.url} action={adminModifierCarte}
                      profil={profilSchema.safeParse(l.profil).data ?? profilSchema.parse({})} />
                  </div>
                </details>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <PhotoPanel bookingId={booking.id} consentGranted={Boolean(consent?.granted)}
        photos={booking.photos.map((p) => ({ id: p.id, kind: p.kind, isShareable: p.isShareable }))} />
    </div>
  );
}
