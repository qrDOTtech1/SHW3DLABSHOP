import Link from "next/link";
import { requirePortalCustomer } from "@/lib/portal-auth";
import { db } from "@/lib/db";
import { formatCents, formatDateTime } from "@/lib/utils";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, StatusBadge } from "@/components/ui";
import { demarrerAbonnement, modifierCarteContact, portalSignOut, resilierAbonnement, setPortalConsent, suspendreCarte, basculerStats } from "./actions";
import { OutilsCarte } from "./outils-carte";
import { appUrl } from "@/lib/stripe";
import { ThemeToggle } from "@/components/theme-toggle";
import { CarteContactForm } from "./carte-contact-form";
import { carteVierge, imagesCarte, profilSchema } from "@/lib/contact";
import { statsCarte } from "@/lib/carte-stats";
import { CarteStatsVue } from "@/components/carte-stats-vue";
import { DemandeConfig } from "./demande-config";
import { formatEuros } from "@/lib/utils";
import { assurerCode } from "@/lib/parrainage";
import { walletEligible } from "@/lib/google-wallet-objet";
import { walletConfigure } from "@/lib/google-wallet";

function loyaltyLabel(completed: number, isVip: boolean) {
  if (isVip) return { label: "Client VIP ⭐", variant: "success" };
  if (completed >= 5) return { label: "Client fidèle", variant: "success" };
  if (completed >= 2) return { label: "Client régulier", variant: "secondary" };
  return { label: "Bienvenue !", variant: "muted" };
}

export default async function PortalPage({ searchParams }: { searchParams: Promise<{ abonnement?: string }> }) {
  const retourAbonnement = (await searchParams).abonnement;
  const customer = await requirePortalCustomer();
  // parrainage : code cree des qu'une commande est payee
  const aPaye = await db.booking.count({ where: { customerId: customer.id, OR: [{ depositPaid: true }, { status: { in: ["confirmed", "completed"] } }] } });
  const codeParrain = aPaye ? await assurerCode(customer.id).catch(() => null) : null;
  const filleuls = codeParrain ? await db.parrainage.findMany({ where: { parrainId: customer.id }, orderBy: { createdAt: "desc" },
    select: { id: true, statut: true, creditCents: true, createdAt: true, filleul: { select: { fullName: true } } } }) : [];
  const avoirClient = (await db.customer.findUnique({ where: { id: customer.id }, select: { avoirCents: true } }))?.avoirCents ?? 0;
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
    where: { OR: [{ bookingId: { in: bookings.map((b) => b.id) } }, { customerId: customer.id, businessId: customer.businessId }] }, orderBy: { createdAt: "desc" },
    include: { demandes: { orderBy: { createdAt: "desc" }, take: 5 }, _count: { select: { demandes: true } } },
  });
  const stats = new Map(await Promise.all(cartes.filter((c) => c.mode === "carte" && c.modifiableJusquau && c.modifiableJusquau > now)
    .map(async (c) => [c.id, await statsCarte(c.id)] as const)));
  const nbCartesActives = cartes.filter((c) => c.mode === "carte" && c.modifiableJusquau && c.modifiableJusquau > now).length;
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
              {retourAbonnement === "ok" && <p className="rounded-md bg-emerald-50 p-2 text-sm text-emerald-700">Abonnement enregistré : merci. Le premier prélèvement a lieu à la fin de vos mois offerts.</p>}
              {retourAbonnement && !["ok", "annule"].includes(retourAbonnement) && <p className="rounded-md bg-red-50 p-2 text-sm text-red-700">{retourAbonnement}</p>}
              {cartes.map((c) => {
                const modifiable = c.modifiableJusquau && c.modifiableJusquau > now;
                const p = profilSchema.safeParse(c.profil);
                const profil = p.success ? p.data : profilSchema.parse({});
                const prix = tarif(c.bookingId);
                const st = stats.get(c.id);
                return (
                  <div key={c.id} className="space-y-3 rounded-md border p-3 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <a href={`/r/${c.code}`} target="_blank" rel="noreferrer" className="font-medium underline">shw3d.pro/r/{c.code}</a>
                      <span className="text-xs text-muted-foreground">{c.clics} scan(s)</span>
                    </div>
                    {c.suspendu && <p className="rounded-md bg-red-50 p-2 text-xs text-red-700">Carte désactivée : le scan affiche « Carte désactivée ».</p>}
                    {c._count.demandes > 0 && (
                      <div className="space-y-0.5 text-xs">
                        <div className="flex justify-between"><span className="font-medium">Demandes de rappel ({c._count.demandes})</span>
                          <a href={`/portal/demandes/${c.id}`} className="underline">Exporter (CSV)</a></div>
                        {c.demandes.map((d) => <p key={d.id} className="text-muted-foreground">{formatDateTime(d.createdAt.toISOString(), tz)} · {d.nom} · {d.coordonnee}{d.message ? ` · ${d.message}` : ""}</p>)}
                      </div>
                    )}
                    {walletConfigure() && walletEligible(c, p.success ? p.data : null) && (
                      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                        <a href={`/r/${c.code}/wallet`} rel="nofollow" aria-label="Ajouter à Google Wallet">
                          {/* badge officiel Google, non modifié */}
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src="/google-wallet/ajouter-google-wallet-fr.svg" alt="Ajouter au Google Wallet" height={48} style={{ height: 48, width: "auto" }} />
                        </a>
                        <span>Sa version Google Wallet est livrée avec votre carte. Elle suit vos modifications.</span>
                      </div>
                    )}
                    {c.mode === "carte" && !carteVierge(profil) && (
                      <OutilsCarte p={profil} code={c.code} pageUrl={appUrl(`/r/${c.code}`)} photo={imagesCarte(c.code, profil).photoSrc ?? imagesCarte(c.code, profil).logoSrc} />
                    )}
                    <form action={basculerStats} className="text-xs">
                      <input type="hidden" name="id" value={c.id} /><input type="hidden" name="couper" value={c.statsDesactivees ? "0" : "1"} />
                      <button className="text-muted-foreground underline">{c.statsDesactivees ? "Réactiver les statistiques" : "Désactiver les statistiques (seul le total des scans reste compté)"}</button>
                    </form>
                    <form action={suspendreCarte} className="text-xs">
                      <input type="hidden" name="id" value={c.id} /><input type="hidden" name="suspendre" value={c.suspendu ? "0" : "1"} />
                      <button className="text-muted-foreground underline">{c.suspendu ? "Réactiver ma carte" : "Carte perdue ? Désactiver la carte"}</button>
                    </form>
                    {modifiable ? (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                          <span>
                            {c.abonnement === "actif" ? `Abonnement actif (${prix ? formatEuros(prix) : ""}/mois) · ` : c.abonnement === "resilie" ? "Abonnement résilié · " : c.abonnement === "impaye" ? "Paiement refusé, mettez à jour votre carte bancaire · " : ""}
                            Modifiable jusqu&apos;au {formatDateTime(c.modifiableJusquau!.toISOString(), tz)}
                          </span>
                          {prix && (!c.abonnement || c.abonnement === "termine") ? (
                            <form action={demarrerAbonnement}><input type="hidden" name="id" value={c.id} />
                              <Button size="sm" variant="outline">Continuer après les mois offerts ({formatEuros(prix!)}/mois)</Button></form>
                          ) : c.abonnement === "actif" || c.abonnement === "resilie" ? (
                            <form action={resilierAbonnement}><input type="hidden" name="id" value={c.id} />
                              {c.abonnement === "resilie" && <input type="hidden" name="reprendre" value="1" />}
                              <button className="underline">{c.abonnement === "resilie" ? "Reprendre l'abonnement" : "Résilier"}</button></form>
                          ) : null}
                        </div>
                        {c.mode === "carte" && carteVierge(profil) && (
                          <div className="rounded-md bg-accent/60 p-3 text-xs">
                            <p className="font-medium">Votre carte est prête à être configurée.</p>
                            <p className="mt-0.5 text-muted-foreground">Remplissez-la ci-dessous : elle est en ligne dès l&apos;enregistrement.</p>
                            <div className="mt-2"><DemandeConfig id={c.id} /></div>
                          </div>
                        )}
                        {st && <CarteStatsVue s={st} total={c.clics} />}
                        <CarteContactForm id={c.id} code={c.code} mode={c.mode} url={c.url} profil={profil} action={modifierCarteContact}
                          autresCartes={Math.max(0, nbCartesActives - 1)} />
                      </>
                    ) : (
                      <div className="space-y-2 text-xs text-muted-foreground">
                        <p>Votre carte reste en ligne et fonctionne toujours.</p>
                        {c.modifiableJusquau && prix ? (
                          <form action={demarrerAbonnement} className="flex flex-wrap items-center gap-2">
                            <input type="hidden" name="id" value={c.id} />
                            <span>Pour la modifier à nouveau, suivre les scans et recevoir les demandes de rappel : {formatEuros(prix)}/mois, sans engagement.</span>
                            <Button size="sm" variant="outline">Réactiver</Button>
                          </form>
                        ) : <p>Elle a été réglée à la commande ; pour un changement, répondez à l&apos;email de votre commande.</p>}
                      </div>
                    )}
                  </div>
                );
              })}
            </CardContent>
          </Card>
        )}

        {codeParrain && (
          <Card>
            <CardHeader><CardTitle>Parrainage</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p>Offrez <b>10 €</b> à un professionnel sur sa première carte : vous recevez <b>10 € d&apos;avoir</b> quand il commande
                (validé 14 jours après son paiement, déduit automatiquement de votre prochaine commande).</p>
              <div className="flex flex-wrap items-center gap-3 rounded-md bg-muted p-3">
                <span className="font-mono text-lg font-bold">{codeParrain}</span>
                <a href={`/parrainage/${codeParrain}`} target="_blank" rel="noreferrer" className="underline">shw3d.pro/parrainage/{codeParrain}</a>
              </div>
              <p>Votre avoir : <b>{formatEuros(avoirClient)}</b></p>
              {filleuls.length > 0 && (
                <ul className="space-y-1">
                  {filleuls.map((f) => (
                    <li key={f.id} className="flex justify-between text-xs">
                      <span>{f.filleul.fullName} · {f.createdAt.toLocaleDateString("fr-FR")}</span>
                      <span>{f.statut === "valide" ? `+${formatEuros(f.creditCents)} crédités` : f.statut === "annule" ? "annulé" : "en attente (14 jours)"}</span>
                    </li>
                  ))}
                </ul>
              )}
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
