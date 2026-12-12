import Link from "next/link";
import { db } from "@/lib/db";
import { formatCents } from "@/lib/utils";
import { Button } from "@/components/ui";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { PageView } from "@/components/page-view";
import { Bandeau, CommentCaMarche, Confiance, FAQ } from "@/components/confiance";
import { jsonLd, ORGANISATION } from "@/lib/seo";
import { Difference } from "@/components/difference";
import { METIERS } from "@/lib/metiers";
import { FabriqueEnFrance } from "@/components/fabrique-en-france";
import { MODELES, productImage, vignetteModele } from "@/lib/nfc-catalog";

export const dynamic = "force-dynamic";

const ORDRE: Record<string, number> = { nfc: 0, keychain: 1, card_holder: 2 };
const ORDRE_CODES = ["pack-artisan", "carte-nfc-pro", "carte-bi-tag", "pack-lancement", "carte-nfc-essentiel", "carte-qr", "porte-cle-nfc", "porte-cle-bi-tag", "carte-aimantee", "carte-peigne", "carte-regle", "carte-jauge", "presentoir-avis"];

export default async function Home() {
  const shopSlug = process.env.SHOP_SLUG?.trim() || "shw-3dlab";
  const [products, offers] = await Promise.all([
    db.service.findMany({
      where: { isActive: true, business: { slug: shopSlug } }, take: 24,
      select: { id: true, name: true, description: true, category: true, priceCents: true, compareAtCents: true,
        imageUrl: true, withNfc: true, code: true, biTag: true },
    }),
    db.offer.findMany({ where: { isActive: true, business: { slug: shopSlug } }, orderBy: { sortOrder: "asc" }, select: { id: true, label: true } }),
  ]);
  const rang = (p: { code: string | null; category: string }) => {
    const i = p.code ? ORDRE_CODES.indexOf(p.code) : -1;
    return i >= 0 ? i : 10 + (ORDRE[p.category] ?? 9);
  };
  const tries = [...products].sort((a, b) => rang(a) - rang(b));
  const aPartirDe = products.length ? Math.min(...products.map((p) => p.priceCents)) : null;

  return (
    <main className="flex min-h-screen flex-col">
      <PageView />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(ORGANISATION)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd({ "@context": "https://schema.org", "@type": "FAQPage",
        mainEntity: FAQ.map(([q, r]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: r } })) })} />
      <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <Link href="/"><Logo size={30} tagline /></Link>
          <nav className="flex items-center gap-2">
            <Link href="#produits" className="hidden text-sm text-muted-foreground hover:text-foreground sm:block">Produits</Link>
            <Link href="/boutique/portail" className="hidden text-sm text-muted-foreground hover:text-foreground sm:block">Mes commandes</Link>
            <Link href="/configurateur"><Button size="sm">Créer ma carte</Button></Link>
            <ThemeToggle />
          </nav>
        </div>
        {offers.length > 0 && (
          <div className="bg-primary py-1.5 text-center text-xs font-semibold text-primary-foreground">
            {offers.map((o) => o.label).join("  ·  ")}
          </div>
        )}
      </header>

      <section className="border-b">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-12 lg:grid-cols-2 lg:py-16">
          <div>
            <h1 className="text-4xl font-black tracking-tight sm:text-5xl">
              La carte de visite qu&apos;on garde.
            </h1>
            <p className="mt-4 text-lg text-muted-foreground">
              Fabriquée à votre nom. Votre client pose son téléphone dessus et votre carte de contact s&apos;ouvre.
              Vous voyez votre carte sous tous les angles avant de la commander.
            </p>
            <div className="[&>div]:justify-start"><Bandeau /></div>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/configurateur"><Button size="lg" className="text-base">Créer ma carte NFC</Button></Link>
              <Link href="#produits"><Button size="lg" variant="outline" className="text-base">Voir la gamme et les packs</Button></Link>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">
              {aPartirDe ? <>À partir de <b className="text-foreground">{formatCents(aPartirDe)}</b></> : null}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/nfc-photos/carte-avocat-face.jpg" alt="Carte de visite NFC" className="col-span-2 aspect-[4/3] w-full rounded-xl border bg-white object-cover shadow-lg" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/nfc-photos/porte_cle-mecanique-trois_quarts.jpg" alt="Porte-clé NFC" className="aspect-[4/3] w-full rounded-xl border bg-white object-cover" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/nfc-photos/support-tech-trois_quarts.jpg" alt="Porte-cartes" className="aspect-[4/3] w-full rounded-xl border bg-white object-cover" />
          </div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-6xl px-4 pt-12"><Difference biTagDispo={products.some((p) => p.biTag)}
        biTagHref={`/boutique`} /></div>
      <div className="mx-auto w-full max-w-6xl px-4 pt-10"><CommentCaMarche /></div>

      <section id="produits" className="border-b bg-muted/30">
        <div className="mx-auto max-w-6xl px-4 py-12">
          <h2 className="text-2xl font-bold tracking-tight">Nos produits</h2>
          {tries.length === 0 ? (
            <p className="mt-4 text-muted-foreground">La boutique ouvre très bientôt.</p>
          ) : (
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {tries.map((p) => {
                const img = productImage(p.category, p.imageUrl, p.code);
                const remise = p.compareAtCents && p.compareAtCents > p.priceCents ? Math.round(100 - (p.priceCents * 100) / p.compareAtCents) : 0;
                return (
                  <Link key={p.id} href={`/boutique?p=${p.id}`}
                    className="group relative overflow-hidden rounded-xl border bg-background transition hover:-translate-y-0.5 hover:shadow-lg">
                    {remise > 0 && <span className="absolute left-2 top-2 z-10 rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-primary-foreground">−{remise} %</span>}
                    {!p.withNfc && ORDRE[p.category] !== undefined && <span className="absolute right-2 top-2 z-10 rounded-full bg-black/75 px-2 py-0.5 text-[11px] font-semibold text-white">QR code</span>}
                    {img ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={img} alt={p.name} className="aspect-[4/3] w-full bg-white object-cover transition group-hover:scale-[1.02]" loading="lazy" />
                    ) : <div className="aspect-[4/3] w-full bg-muted" />}
                    <div className="p-3">
                      <p className="font-medium leading-tight">{p.name}</p>
                      <p className="mt-1 flex items-baseline gap-2">
                        <span className="text-lg font-bold">{formatCents(p.priceCents)}</span>
                        {remise > 0 && <span className="text-sm text-muted-foreground line-through">{formatCents(p.compareAtCents!)}</span>}
                      </p>
                      <p className="mt-2 text-sm font-medium text-primary">Personnaliser →</p>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <section className="border-b">
        <div className="mx-auto max-w-6xl px-4 py-12">
          <h2 className="text-2xl font-bold tracking-tight">Un modèle pour chaque métier</h2>
          <p className="mt-1 text-muted-foreground">Partez d&apos;un modèle et changez ce que vous voulez : texte, police, pictogramme, couleurs.</p>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {Object.entries(MODELES).slice(0, 10).map(([k, m]) => (
              <Link key={k} href="/configurateur" className="group overflow-hidden rounded-lg border bg-background">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={vignetteModele("carte", k)} alt={m.nom} className="aspect-[4/3] w-full bg-white object-cover transition group-hover:scale-[1.03]" loading="lazy" />
                <p className="p-2 text-xs font-medium">{m.nom}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-6xl px-4 pb-12">
        <Confiance />
        <section className="mt-10">
          <h2 className="text-center text-xl font-bold">Un modèle pour chaque métier</h2>
          <div className="mt-4 flex flex-wrap justify-center gap-2 text-sm">
            {METIERS.map((m) => (
              <Link key={m.slug} href={`/cartes-nfc/${m.slug}`} className="rounded-full border px-3 py-1 hover:bg-accent">{m.nom}</Link>
            ))}
          </div>
        </section>
        <div className="mt-10 rounded-2xl bg-primary p-8 text-center text-primary-foreground">
          <p className="text-2xl font-black">Votre carte en deux minutes</p>
          <p className="mt-1 opacity-90">Choisissez un modèle, mettez votre nom, regardez le résultat sous tous les angles.</p>
          <Link href="/configurateur" className="mt-5 inline-block"><Button size="lg" variant="secondary" className="text-base">Commencer</Button></Link>
        </div>
      </div>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-6 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">SHW3D — Boutique officielle · <FabriqueEnFrance /></span>
          <span className="flex gap-3">
            <Link href="/legal/cgv" className="underline">CGV</Link>
            <Link href="/legal/mentions-legales" className="underline">Mentions légales</Link>
            <Link href="/legal/confidentialite" className="underline">Confidentialité</Link>
          </span>
        </div>
      </footer>
    </main>
  );
}
