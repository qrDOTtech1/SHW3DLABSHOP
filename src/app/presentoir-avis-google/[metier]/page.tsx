import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/site";
import { Bandeau } from "@/components/confiance";
import { Button } from "@/components/ui";
import { METIERS } from "@/lib/metiers";
import { jsonLd, SITE } from "@/lib/seo";
import { formatEuros } from "@/lib/utils";
import { METIERS_PRESENTOIR, URL_PRESENTOIR, lienConfigurateur, metierPresentoir, photoPresentoir, produitPresentoir } from "@/lib/presentoir";

export const dynamic = "force-dynamic";   // la compilation n'a pas la base : figée, la page perdait prix et produits à chaque mise en ligne
export function generateStaticParams() { return METIERS_PRESENTOIR.map((m) => ({ metier: m.slug })); }

export async function generateMetadata({ params }: { params: Promise<{ metier: string }> }): Promise<Metadata> {
  const m = metierPresentoir((await params).metier);
  if (!m) return {};
  return {
    title: m.titre, description: m.description, alternates: { canonical: `${URL_PRESENTOIR}/${m.slug}` },
    openGraph: { title: m.titre, description: m.description, images: [photoPresentoir(m.modele)], type: "website", locale: "fr_FR" },
  };
}

export default async function PagePresentoirMetier({ params }: { params: Promise<{ metier: string }> }) {
  const m = metierPresentoir((await params).metier);
  if (!m) notFound();
  const p = await produitPresentoir();
  const photos = ["trois_quarts", "face", "situation"].map((v) => photoPresentoir(m.modele, v));
  const cartes = METIERS.find((x) => x.modele === m.modele);
  const cta = p ? lienConfigurateur(m.modele) : "/boutique";
  const produit = {
    "@context": "https://schema.org", "@type": "Product", name: m.titre, description: m.description, brand: { "@type": "Brand", name: "SHW3D" },
    image: photos.map((x) => SITE + x), countryOfOrigin: "FR",
    ...(p ? { offers: { "@type": "Offer", priceCurrency: "EUR", price: (p.priceCents / 100).toFixed(2),
      availability: "https://schema.org/InStock", url: `${SITE}${URL_PRESENTOIR}/${m.slug}` } } : {}),
  };
  const fil = {
    "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Accueil", item: SITE },
      { "@type": "ListItem", position: 2, name: "Présentoir avis Google", item: `${SITE}${URL_PRESENTOIR}` },
      { "@type": "ListItem", position: 3, name: m.nom, item: `${SITE}${URL_PRESENTOIR}/${m.slug}` },
    ],
  };
  return (
    <main className="flex min-h-screen flex-col">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(produit)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(fil)} />
      <SiteHeader />

      <section className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-10 lg:grid-cols-2">
        <div>
          <nav className="text-xs text-muted-foreground"><Link href={URL_PRESENTOIR} className="hover:underline">Présentoir avis Google</Link> › {m.nom}</nav>
          <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">{m.titre}</h1>
          <p className="mt-4 text-lg text-muted-foreground">{m.intro}</p>
          <div className="[&>div]:justify-start"><Bandeau /></div>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <Link href={cta}><Button size="lg" className="text-base">{p ? "Créer mon présentoir" : "Voir la gamme"}</Button></Link>
            {p && <span className="text-sm text-muted-foreground"><b className="text-foreground">{formatEuros(p.priceCents)}</b>, sans abonnement</span>}
          </div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photos[0]} alt={`${m.titre} : plaque NFC personnalisée debout dans son socle`} className="w-full rounded-xl border bg-white" />
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-10">
        <h2 className="text-xl font-bold">Où le poser</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {m.ou.map(([t, d]) => (
            <div key={t} className="rounded-lg border p-4"><p className="font-semibold">{t}</p><p className="mt-1 text-sm text-muted-foreground">{d}</p></div>
          ))}
        </div>
        <p className="mt-6 rounded-lg bg-muted p-4 text-sm"><b>Notre conseil :</b> {m.conseil}</p>
        <h2 className="mt-10 text-xl font-bold">Ce que vous personnalisez</h2>
        <p className="mt-2 text-muted-foreground">
          Le nom de votre établissement, la phrase (« Laissez-nous un avis » par défaut), votre logo ou un pictogramme de votre métier,
          la police, les deux couleurs, la taille de la plaque (A6 ou carrée) et le lien ouvert par la puce NFC et le QR code.
          Pas de logo Google imprimé (c&apos;est une marque déposée) : des étoiles en relief, plus personnelles.
          Tout est fabriqué en France, à la commande, sans abonnement.
        </p>
        <div className="mt-6 grid grid-cols-2 gap-3">
          {photos.slice(1).map((x) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={x} src={x} alt={`Présentoir avis Google ${m.nom}`} loading="lazy" className="w-full rounded-lg border bg-white" />
          ))}
        </div>
        {cartes && (
          <p className="mt-8 text-sm">Assortissez-le à vos cartes : <Link href={`/cartes-nfc/${cartes.slug}`} className="font-medium text-primary hover:underline">{cartes.titre} →</Link></p>
        )}
        <div className="mt-10 rounded-2xl bg-primary p-8 text-center text-primary-foreground">
          <p className="text-2xl font-black">Votre présentoir, à votre nom</p>
          <p className="mt-1 opacity-90">Modèle « {m.nom} » prêt à personnaliser.</p>
          <Link href={cta} className="mt-4 inline-block"><Button size="lg" variant="secondary">{p ? "Créer mon présentoir" : "Voir la gamme"}</Button></Link>
        </div>
        <h2 className="mt-12 text-lg font-bold">Autres métiers</h2>
        <div className="mt-3 flex flex-wrap gap-2 text-sm">
          {METIERS_PRESENTOIR.filter((x) => x.slug !== m.slug).map((x) => (
            <Link key={x.slug} href={`${URL_PRESENTOIR}/${x.slug}`} className="rounded-full border px-3 py-1 hover:bg-accent">{x.nom}</Link>
          ))}
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}
