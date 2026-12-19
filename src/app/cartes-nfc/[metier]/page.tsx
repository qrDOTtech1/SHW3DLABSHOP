import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/site";
import { Bandeau } from "@/components/confiance";
import { METIERS, metierParSlug } from "@/lib/metiers";
import { METIERS_PRESENTOIR, URL_PRESENTOIR, photoPresentoir } from "@/lib/presentoir";
import { jsonLd, PRIX_APPEL, prixMini, SITE } from "@/lib/seo";
import { formatEuros } from "@/lib/utils";

export const dynamic = "force-dynamic";   // la compilation n'a pas la base : figée, la page perdait prix et produits à chaque mise en ligne
export function generateStaticParams() { return METIERS.map((m) => ({ metier: m.slug })); }

export async function generateMetadata({ params }: { params: Promise<{ metier: string }> }): Promise<Metadata> {
  const m = metierParSlug((await params).metier);
  if (!m) return {};
  const image = `/nfc-photos/carte-${m.modele}-trois_quarts.jpg`;
  return {
    title: m.titre, description: m.description, alternates: { canonical: `/cartes-nfc/${m.slug}` },
    openGraph: { title: m.titre, description: m.description, images: [image], type: "website", locale: "fr_FR" },
  };
}

export default async function PageMetier({ params }: { params: Promise<{ metier: string }> }) {
  const m = metierParSlug((await params).metier);
  if (!m) notFound();
  const prix = await prixMini();
  const photos = ["trois_quarts", "face", "situation"].map((v) => `/nfc-photos/carte-${m.modele}-${v}.jpg`);
  const lien = `/boutique?m=${m.modele}`;
  const produit = {
    "@context": "https://schema.org", "@type": "Product", name: m.titre, description: m.description, brand: { "@type": "Brand", name: "SHW3D" },
    image: photos.map((p) => SITE + p), countryOfOrigin: "FR",
    // toujours un prix (Google l'exige) : base indisponible pendant la generation -> prix d'appel du catalogue
    offers: { "@type": "AggregateOffer", priceCurrency: "EUR", lowPrice: ((prix ?? PRIX_APPEL) / 100).toFixed(2),
      highPrice: "69.00", offerCount: 13, availability: "https://schema.org/InStock", url: `${SITE}${lien}` },
  };
  const fil = {
    "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Accueil", item: SITE },
      { "@type": "ListItem", position: 2, name: "Cartes de visite par métier", item: `${SITE}/cartes-nfc` },
      { "@type": "ListItem", position: 3, name: m.nom, item: `${SITE}/cartes-nfc/${m.slug}` },
    ],
  };
  return (
    <main className="flex min-h-screen flex-col">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(produit)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(fil)} />
      <SiteHeader />

      <section className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-10 lg:grid-cols-2">
        <div>
          <nav className="text-xs text-muted-foreground"><Link href="/cartes-nfc" className="hover:underline">Cartes de visite par métier</Link> › {m.nom}</nav>
          <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">{m.titre}</h1>
          <p className="mt-4 text-lg">{m.accroche}</p>
          <p className="mt-3 text-muted-foreground">{m.intro}</p>
          <div className="[&>div]:justify-start"><Bandeau /></div>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <Link href={lien} className="rounded-md bg-primary px-5 py-3 font-semibold text-primary-foreground">Créer ma carte</Link>
            {prix && <span className="text-sm text-muted-foreground">À partir de <b className="text-foreground">{formatEuros(prix)}</b></span>}
          </div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photos[0]} alt={`${m.titre} — modèle ${m.nom}`} className="w-full rounded-xl border bg-white" />
      </section>

      <section className="mx-auto w-full min-w-0 max-w-6xl px-4 pb-10">
        <h2 className="text-xl font-bold">Comment l&apos;utiliser</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {m.usages.map(([t, d]) => (
            <div key={t} className="rounded-lg border p-4"><p className="font-semibold">{t}</p><p className="mt-1 text-sm text-muted-foreground">{d}</p></div>
          ))}
        </div>
        {m.idees && <>
          <h2 className="mt-10 text-xl font-bold">Des idées pour votre métier</h2>
          <ul className="mt-3 space-y-2">{m.idees.map(([t, u]) => <li key={u}><Link href={u} className="font-medium underline underline-offset-4 hover:text-primary">{t}</Link></li>)}</ul>
        </>}
        <h2 className="mt-10 text-xl font-bold">Ce qui s&apos;ouvre sur le téléphone</h2>
        <p className="mt-2 text-muted-foreground">
          Une page à votre nom avec un bouton « Ajouter aux contacts », et ce qui compte pour vous : {/^[A-Z][a-z]+[A-Z]/.test(m.scan) ? m.scan : m.scan.charAt(0).toLowerCase() + m.scan.slice(1)}
          {" "}Pas d&apos;application à installer : le NFC marche sur les iPhone récents et la quasi-totalité des Android, le QR code avec n&apos;importe quel appareil photo.
        </p>
        <div className="mt-6 grid grid-cols-2 gap-3">
          {photos.slice(1).map((p) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={p} src={p} alt={`Carte de visite en relief, modèle ${m.nom}`} loading="lazy" className="w-full rounded-lg border bg-white" />
          ))}
        </div>
        <div className="mt-10 rounded-2xl bg-primary p-8 text-center text-primary-foreground">
          <p className="text-2xl font-black">Votre carte, à votre nom</p>
          <p className="mt-1 opacity-90">Modèle « {m.nom} » prêt à personnaliser : police, couleurs, logo.</p>
          <Link href={lien} className="mt-4 inline-block rounded-md bg-background px-5 py-2.5 font-semibold text-foreground">Créer ma carte</Link>
        </div>
        {(() => { const pm = METIERS_PRESENTOIR.find((x) => x.modele === m.modele);
          return (
            <Link href={pm ? `${URL_PRESENTOIR}/${pm.slug}` : URL_PRESENTOIR} className="mt-10 flex items-center gap-4 rounded-xl border p-4 transition hover:shadow-md">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photoPresentoir(pm?.modele ?? "restaurant")} alt="Présentoir avis Google NFC" loading="lazy" className="h-24 w-32 rounded-md bg-white object-cover" />
              <span><b>Et sur le comptoir ?</b> <span className="text-sm text-muted-foreground">Le présentoir avis Google assorti : vos clients approchent leur téléphone, touchent la notification et arrivent sur votre page d&apos;avis.</span></span>
            </Link>
          ); })()}
        <h2 className="mt-12 text-lg font-bold">Autres métiers</h2>
        <div className="mt-3 flex flex-wrap gap-2 text-sm">
          {METIERS.filter((x) => x.slug !== m.slug).map((x) => (
            <Link key={x.slug} href={`/cartes-nfc/${x.slug}`} className="rounded-full border px-3 py-1 hover:bg-accent">{x.nom}</Link>
          ))}
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}
