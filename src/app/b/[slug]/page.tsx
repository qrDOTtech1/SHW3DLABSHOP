import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { paiementEnLigne } from "@/lib/stripe";
import { OrderWizard, type Product } from "./order-wizard";
import { Logo } from "@/components/logo";
import { FabriqueEnFrance } from "@/components/fabrique-en-france";
import { PageView } from "@/components/page-view";
import { Confiance } from "@/components/confiance";
import { SiteFooter, SiteHeader } from "@/components/site";

export const metadata = {
  title: "Boutique : cartes NFC, QR, porte-clés et présentoirs",
  description: "Créez votre carte de visite NFC ou QR, votre porte-clé ou votre présentoir avis Google, avec ou sans abonnement : voyez les photos de votre objet avant de commander. Fabriqué en France.",
  alternates: { canonical: `/b/${process.env.SHOP_SLUG?.trim() || "shw-3dlab"}` },
};

export default async function PublicShopPage({ params, searchParams }: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ name?: string; email?: string; phone?: string; p?: string; m?: string; parrain?: string }>;
}) {
  const { slug } = await params;
  const prefill = await searchParams;

  const business = await db.business.findFirst({
    where: { slug, isActive: true },
    select: {
      id: true, name: true, slug: true, email: true, phone: true, address: true,
      logoUrl: true, coverPhotoUrl: true, description: true,
      cancellationPolicy: true, stripeConnected: true, stripeAccountId: true, businessType: true,
      settings: { select: { showPublicGallery: true } },
    },
  });
  if (!business) notFound();

  const shopPhotos = await db.businessPhoto.findMany({
    where: { businessId: business.id, kind: "gallery" },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: { id: true, caption: true },
    take: 12,
  });

  // public gallery: only shareable+visible photos of consenting customers
  let galleryPhotos: { id: string; kind: string; caption: string | null }[] = [];
  if (business.settings?.showPublicGallery) {
    const candidates = await db.bookingPhoto.findMany({
      where: { businessId: business.id, isShareable: true, isPublicVisible: true },
      include: { booking: { select: { customerId: true } } },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }], take: 60,
    });
    const ownerIds = [...new Set(candidates
      .map((p) => p.customerId ?? p.booking?.customerId)
      .filter((x): x is string => Boolean(x)))];
    const consents = await db.customerConsent.findMany({
      where: { customerId: { in: ownerIds }, consentType: "public_photos", granted: true },
      select: { customerId: true },
    });
    const consented = new Set(consents.map((c) => c.customerId));
    galleryPhotos = candidates
      .filter((p) => {
        const owner = p.customerId ?? p.booking?.customerId;
        return owner && consented.has(owner);
      })
      .slice(0, 12)
      .map((p) => ({ id: p.id, kind: p.kind, caption: p.caption }));
  }

  const services = await db.service.findMany({
    where: { businessId: business.id, isActive: true },
    orderBy: { priceCents: "asc" },
    select: {
      id: true, name: true, description: true, category: true, priceCents: true,
      durationMinutes: true, imageUrl: true, withNfc: true, compareAtCents: true, priceTiers: true, couleursMax: true,
      surfaceImposee: true, logoClient: true, nomsMultiples: true, packContents: true, code: true, sansAbonnement: true, biTag: true, outil: true, optionBraille: true, optionLed: true, optionGrattoir: true, contactMoisInclus: true, contactAbonnementCents: true,
      addons: {
        where: { isActive: true }, orderBy: { createdAt: "asc" },
        select: { id: true, name: true, priceCents: true },
      },
    },
  });

  const offers = await db.offer.findMany({
    where: { businessId: business.id, isActive: true }, orderBy: { sortOrder: "asc" },
    select: { id: true, label: true, kind: true, serviceId: true, minQuantity: true, minTotalCents: true, discountPercent: true, giftLabel: true },
  });
  // ordre de la gamme (code stable du catalogue), puis par catégorie
  const ORDRE_CODES = ["pack-artisan", "carte-nfc-pro", "carte-bi-tag", "pack-lancement", "carte-nfc-essentiel", "carte-qr", "porte-cle-nfc", "porte-cle-bi-tag", "carte-aimantee", "carte-peigne", "carte-regle", "carte-jauge", "carte-pied", "carte-denudeur", "presentoir-avis"];
  const ordre = (s: { code: string | null; category: string }) => {
    const i = s.code ? ORDRE_CODES.indexOf(s.code) : -1;
    return i >= 0 ? i : 10 + (({ nfc: 0, keychain: 1, card_holder: 2, presentoir: 2, souvenir: 2, pack: 3 } as Record<string, number>)[s.category] ?? 5);
  };

  // offres de lancement (code « offre-… ») : hors gamme, visibles seulement par leur lien direct (?p=<id>)
  const offre = services.find((s) => s.code?.startsWith("offre-") && s.id === prefill.p);
  const visibles = offre ? [offre] : [...services].filter((s) => !s.code?.startsWith("offre-")).sort((a, b) => ordre(a) - ordre(b));

  return (
    <main className="flex min-h-screen flex-col">
      <PageView />
      <SiteHeader bandeau={offers.length ? offers.map((o) => o.label).join("  ·  ") : null} />
      <div className="mx-auto w-full min-w-0 max-w-6xl px-4 py-8">
        <header className="mb-6">
          <h1 className="text-3xl font-black tracking-tight sm:text-4xl">La gamme</h1>
          <p className="mt-1 text-muted-foreground">Choisissez un produit : vous le personnalisez ensuite et voyez les photos du vôtre avant de commander.</p>
        </header>

        {offre && (
          <div className="mb-6 rounded-xl border border-primary/50 bg-primary/5 p-4 text-sm">
            <p className="font-semibold">Offre de lancement réservée</p>
            <p className="text-muted-foreground">Vous avez reçu ce lien après notre passage : cette offre n&apos;apparaît pas dans la gamme publique.</p>
          </div>
        )}
        <OrderWizard
          slug={business.slug}
          initialModele={prefill.m}
          offers={offers}
          products={visibles.map((s) => ({
            id: s.id, name: s.name, description: s.description, category: s.category, with_nfc: s.withNfc,
            price_cents: s.priceCents, compare_at_cents: s.compareAtCents, lead_days: Math.max(1, Math.round(s.durationMinutes / 1440)),
            image_url: s.imageUrl, price_tiers: s.priceTiers, couleurs_max: s.couleursMax, surface_imposee: s.surfaceImposee,
            logo_client: s.logoClient, noms_multiples: s.nomsMultiples, sans_abonnement: s.sansAbonnement, bi_tag: s.biTag, code: s.code, outil: s.outil, option_braille: s.optionBraille, option_led: s.optionLed, option_grattoir: s.optionGrattoir,
            contact_mois: s.contactMoisInclus, contact_abonnement: s.contactAbonnementCents,
            pack_contents: (s.packContents as Product["pack_contents"]) ?? null,
            addons: s.addons.map((a) => ({ id: a.id, name: a.name, price_cents: a.priceCents })),
          }))}
          stripeConnected={paiementEnLigne(business)}
          policy={business.cancellationPolicy}
          prefill={prefill}
        />

        <Confiance />

        {galleryPhotos.length > 0 && (
          <section className="mt-10">
            <h2 className="mb-3 text-center text-lg font-semibold">Nos réalisations</h2>
            <div className="grid grid-cols-3 gap-2">
              {galleryPhotos.map((p) => (
                <figure key={p.id}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/public-photos/${p.id}`} alt={p.caption ?? "Réalisation"}
                    className="aspect-square w-full rounded-md border object-cover" loading="lazy" />
                  <figcaption className="mt-0.5 text-center text-[11px] text-muted-foreground">
                    {p.kind === "before" ? "Avant" : p.kind === "after" ? "Après" : p.caption ?? ""}
                  </figcaption>
                </figure>
              ))}
            </div>
          </section>
        )}

        <p className="mt-8 text-center text-xs text-muted-foreground">
          <Link href={`/b/${business.slug}/portail`} className="underline">Espace client</Link>
          {" · "}SHW3D — boutique officielle
          {" · "}<Link href="/legal/cgv" className="underline">CGV</Link>
          {" · "}<Link href="/legal/confidentialite" className="underline">Confidentialité</Link>
        </p>
      </div>
      <SiteFooter />
    </main>
  );
}
