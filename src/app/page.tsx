import Link from "next/link";
import { db } from "@/lib/db";
import { formatEuros } from "@/lib/utils";
import { Button } from "@/components/ui";
import { SiteFooter, SiteHeader } from "@/components/site";
import { PageView } from "@/components/page-view";
import { Bandeau, CommentCaMarche, FAQ, Faq } from "@/components/confiance";
import { jsonLd, ORGANISATION, SITE_WEB } from "@/lib/seo";
import { BiTag } from "@/components/difference";
import { METIERS } from "@/lib/metiers";
import { productImage, vignetteModele } from "@/lib/nfc-catalog";

export const dynamic = "force-dynamic";

const ORDRE: Record<string, number> = { nfc: 0, keychain: 1, card_holder: 2, presentoir: 2, souvenir: 2 };
const ORDRE_CODES = ["presentoir-avis", "pack-artisan", "carte-nfc-pro", "carte-bi-tag", "pack-lancement", "carte-nfc-essentiel", "porte-cle-nfc", "carte-souvenir", "porte-cle-bi-tag", "carte-aimantee", "carte-peigne", "carte-regle", "carte-jauge", "carte-pied", "carte-denudeur", "carte-qr"];

export const metadata = { alternates: { canonical: "/" },
  description: "Cartes de visite NFC et QR, porte-clés et présentoirs avis Google, fabriqués en France à votre nom. Sans abonnement obligatoire : votre carte fonctionne à vie." };

export default async function Home() {
  const shopSlug = process.env.SHOP_SLUG?.trim() || "shw-3dlab";
  const [products, offers] = await Promise.all([
    db.service.findMany({
      where: { isActive: true, business: { slug: shopSlug }, NOT: { code: { startsWith: "offre-" } } }, take: 24,
      select: { id: true, name: true, description: true, category: true, priceCents: true, compareAtCents: true,
        imageUrl: true, withNfc: true, code: true, biTag: true, sansAbonnement: true },
    }),
    db.offer.findMany({ where: { isActive: true, business: { slug: shopSlug } }, orderBy: { sortOrder: "asc" }, select: { id: true, label: true } }),
  ]);
  const rang = (p: { code: string | null; category: string }) => {
    const i = p.code ? ORDRE_CODES.indexOf(p.code) : -1;
    return i >= 0 ? i : 10 + (ORDRE[p.category] ?? 9);
  };
  const tries = [...products].sort((a, b) => rang(a) - rang(b));
  const VEDETTES = ["presentoir-avis", "carte-nfc-pro", "carte-bi-tag", "pack-artisan"];
  const vedettes = [...VEDETTES.map((c) => products.find((p) => p.code === c)).filter((p): p is (typeof products)[number] => Boolean(p)),
    ...tries.filter((p) => !VEDETTES.includes(p.code ?? ""))].slice(0, 4);
  const aPartirDe = products.length ? Math.min(...products.map((p) => p.priceCents)) : null;

  return (
    <main className="flex min-h-screen flex-col">
      <PageView />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(ORGANISATION)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(SITE_WEB)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd({ "@context": "https://schema.org", "@type": "FAQPage",
        mainEntity: FAQ.map(([q, r]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: r } })) })} />
      <SiteHeader bandeau={offers.length ? offers.map((o) => o.label).join("  ·  ") : null} />

      {/* 1. La promesse */}
      <section className="border-b">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-12 lg:grid-cols-2 lg:py-16">
          <div>
            <h1 className="text-4xl font-black tracking-tight sm:text-5xl">La carte de visite qu&apos;on garde.</h1>
            <p className="mt-4 text-lg text-muted-foreground">
              Fabriquée à votre nom. Votre client approche son téléphone, touche la notification et arrive sur votre carte de contact.
              Vous voyez votre carte sous tous les angles avant de la commander.
            </p>
            <div className="[&>div]:justify-start"><Bandeau /></div>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/boutique"><Button size="lg" className="text-base">Créer ma carte</Button></Link>
              <Link href="/pourquoi-shw3d"><Button size="lg" variant="outline" className="text-base">Pourquoi SHW3D</Button></Link>
            </div>
            <p className="mt-4 inline-block rounded-full bg-emerald-600/10 px-3 py-1 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
              Sans abonnement obligatoire : votre carte fonctionne à vie.
            </p>
            {aPartirDe ? <p className="mt-4 text-sm text-muted-foreground">À partir de <b className="text-foreground">{formatEuros(aPartirDe)}</b></p> : null}
          </div>
          <div className="grid grid-cols-2 gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/nfc-photos/carte-avocat-face.jpg" alt="Carte de visite NFC en relief" className="col-span-2 aspect-[4/3] w-full rounded-xl border bg-white object-cover shadow-lg" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/nfc-photos/bitag-carte-verso.jpg" alt="Carte Bi Tag, verso « Laissez un avis »" className="aspect-[4/3] w-full rounded-xl border bg-white object-cover" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/nfc-photos/porte_cle-coiffure-trois_quarts.jpg" alt="Porte-clé NFC" className="aspect-[4/3] w-full rounded-xl border bg-white object-cover" />
          </div>
        </div>
      </section>

      {/* 2. Les incontournables */}
      <section id="produits" className="border-b bg-muted/30">
        <div className="mx-auto max-w-6xl px-4 py-12">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="text-2xl font-bold tracking-tight">Les incontournables</h2>
            <Link href="/boutique" className="text-sm font-medium text-primary hover:underline">Toute la gamme ({products.length} produits) →</Link>
          </div>
          {vedettes.length === 0 ? (
            <p className="mt-4 text-muted-foreground">La boutique ouvre très bientôt.</p>
          ) : (
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {vedettes.map((p) => {
                const img = productImage(p.category, p.imageUrl, p.code);
                const remise = p.compareAtCents && p.compareAtCents > p.priceCents ? Math.round(100 - (p.priceCents * 100) / p.compareAtCents) : 0;
                return (
                  <Link key={p.id} href={p.code ? `/produits/${p.code}` : `/boutique?p=${p.id}`}
                    className="group relative overflow-hidden rounded-xl border bg-background transition hover:-translate-y-0.5 hover:shadow-lg">
                    {remise > 0 && <span className="absolute left-2 top-2 z-10 rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-primary-foreground">−{remise} %</span>}
                    {p.biTag && <span className="absolute right-2 top-2 z-10 rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-primary-foreground">Nouveau</span>}
                    {p.sansAbonnement && <span className="absolute bottom-2 left-2 z-10 rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] font-bold text-white">Sans abonnement</span>}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {img ? <img src={img} alt={p.name} className="aspect-[4/3] w-full bg-white object-cover transition group-hover:scale-[1.02]" loading="lazy" />
                      : <div className="aspect-[4/3] w-full bg-muted" />}
                    <div className="p-3">
                      <p className="font-medium leading-tight">{p.name}</p>
                      <p className="mt-1 flex items-baseline gap-2">
                        <span className="text-lg font-bold">{formatEuros(p.priceCents)}</span>
                        {remise > 0 && <span className="text-sm text-muted-foreground line-through">{formatEuros(p.compareAtCents!)}</span>}
                      </p>
                      {p.description && <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{p.description}</p>}
                      <p className="mt-2 text-sm font-medium text-primary">Personnaliser →</p>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Démo : la vraie carte de contact, à scanner ou à ouvrir */}
      <section className="mx-auto w-full max-w-6xl px-4 pt-12">
        <div className="grid items-center gap-6 rounded-2xl border bg-muted/30 p-6 sm:grid-cols-[auto_1fr] lg:p-8">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/demo-qr.svg" alt="QR code de la carte de démonstration" className="mx-auto h-40 w-40 rounded-lg bg-white p-2" />
          <div>
            <h2 className="text-2xl font-black tracking-tight">Essayez-la, comme vos clients</h2>
            <p className="mt-2 text-muted-foreground">
              Scannez ce code avec votre téléphone : c&apos;est exactement la page qui s&apos;ouvre quand on approche une carte SHW3D,
              avec le bouton « Ajouter aux contacts ».
            </p>
            <Link href="/demo" className="mt-4 inline-block"><Button variant="outline">Voir la démo sur cet écran</Button></Link>
          </div>
        </div>
      </section>

      {/* 3. Teaser Bi Tag */}
      <section className="mx-auto w-full max-w-6xl px-4 pt-12">
        <BiTag biTagDispo={products.some((p) => p.biTag)} biTagHref="/bi-tag" lien="Découvrir le Bi Tag" />
        <div className="mt-10 rounded-2xl border p-6 sm:flex sm:items-center sm:justify-between sm:gap-6">
          <div>
            <p className="text-lg font-bold">Une pièce cassée, un objet sur mesure ?</p>
            <p className="mt-1 text-sm text-muted-foreground">Nos deux ateliers impriment aussi en 3D vos pièces de rechange introuvables, vos prototypes et vos petites séries.</p>
          </div>
          <div className="mt-4 flex shrink-0 flex-wrap gap-2 sm:mt-0">
            <Link href="/reparation-piece-3d"><Button size="sm">Réparation 3D</Button></Link>
            <Link href="/impression-3d-sur-mesure"><Button size="sm" variant="outline">Impression 3D sur mesure</Button></Link>
          </div>
        </div>
      </section>

      {/* 4. Pourquoi SHW3D, en 3 points */}
      <section className="mx-auto w-full max-w-6xl px-4 pt-12">
        <h2 className="text-center text-2xl font-black tracking-tight">Pas une carte PVC de plus</h2>
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          {[["Un objet, pas un rectangle imprimé", "Textes et logo en relief, plus de 70 teintes, finitions mates, soie ou pailletées."],
            ["Fabriqué en France, à la commande", "Chaque pièce est vérifiée et photographiée avant l'envoi."],
            ["Une vraie page de contact", "Au scan, une page à votre nom avec « Ajouter aux contacts », pas une simple redirection."]].map(([t, d]) => (
            <div key={t} className="rounded-xl border p-5"><p className="font-semibold">{t}</p><p className="mt-1 text-sm text-muted-foreground">{d}</p></div>
          ))}
        </div>
        <p className="mt-4 text-center"><Link href="/pourquoi-shw3d" className="text-sm font-medium text-primary hover:underline">Le comparatif complet →</Link></p>
      </section>

      {/* 5. Comment ça marche */}
      <div className="mx-auto w-full max-w-6xl px-4 pt-12"><CommentCaMarche /></div>

      {/* 5 bis. Présentoir avis Google (la recherche qui monte chaque année) */}
      <section className="mx-auto w-full max-w-6xl px-4 pt-12">
        <Link href="/presentoir-avis-google" className="grid items-center gap-6 overflow-hidden rounded-2xl border bg-background p-6 transition hover:shadow-md sm:grid-cols-[1fr_1.2fr]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/nfc-photos/presentoir-restaurant-trois_quarts.jpg" alt="Présentoir avis Google NFC personnalisé" loading="lazy" className="w-full rounded-xl bg-white" />
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Plaque avis Google NFC, à votre nom</h2>
            <p className="mt-2 text-muted-foreground">Posée sur le comptoir, elle invite vos clients à approcher leur téléphone : une notification s&apos;affiche, ils la touchent et arrivent sur votre page d&apos;avis. Étoiles en relief, QR code de secours, socle stable. Fabriquée en France, sans abonnement.</p>
            <p className="mt-3 text-sm font-medium text-primary">Découvrir le présentoir avis Google →</p>
          </div>
        </Link>
      </section>

      {/* 6. Métiers + FAQ + appel final */}
      <section className="mx-auto w-full max-w-6xl px-4 pb-12">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-2xl font-bold tracking-tight">Un modèle pour chaque métier</h2>
          <Link href="/cartes-nfc" className="text-sm font-medium text-primary hover:underline">Tous les métiers →</Link>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {METIERS.slice(0, 10).map((m) => (
            <Link key={m.slug} href={`/cartes-nfc/${m.slug}`} className="group overflow-hidden rounded-lg border bg-background">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={vignetteModele("carte", m.modele)} alt={m.titre} className="aspect-[4/3] w-full bg-white object-cover transition group-hover:scale-[1.03]" loading="lazy" />
              <p className="p-2 text-xs font-medium">{m.nom}</p>
            </Link>
          ))}
        </div>
        <Faq />
        <div className="mt-10 rounded-2xl bg-primary p-8 text-center text-primary-foreground">
          <p className="text-2xl font-black">Votre carte en deux minutes</p>
          <p className="mt-1 opacity-90">Choisissez un modèle, mettez votre nom, regardez le résultat sous tous les angles.</p>
          <Link href="/boutique" className="mt-5 inline-block"><Button size="lg" variant="secondary" className="text-base">Commencer</Button></Link>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
