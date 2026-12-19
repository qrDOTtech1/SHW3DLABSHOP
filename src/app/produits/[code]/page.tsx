import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/site";
import { Bandeau } from "@/components/confiance";
import { Button } from "@/components/ui";
import { fiche, metaFiche, placesOffre, pointsFiche, schemasFiche } from "@/lib/fiche";
import { objetOf } from "@/lib/nfc-catalog";
import { jsonLd, SHOP_SLUG } from "@/lib/seo";
import { formatEuros } from "@/lib/utils";
import { VideoDemo } from "@/components/video-demo";

export const dynamic = "force-dynamic";   // compteur de l'offre a jour

const produit = (code: string) => fiche(code).catch(() => null);

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const p = await produit((await params).code);
  if (!p) return {};
  const m = metaFiche(p);
  return { title: m.titre, description: m.description, alternates: { canonical: m.chemin },
    ...(m.cachee ? { robots: { index: false, follow: false } } : {}),
    openGraph: { title: p.name, description: m.description, images: m.image ? [m.image] : [] } };
}

export default async function PageProduit({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ ville?: string }> }) {
  const p = await produit((await params).code);
  if (!p) notFound();
  const ville = String((await searchParams).ville ?? "").trim().slice(0, 60), places = await placesOffre(p, ville);
  const img = metaFiche(p).image, objet = objetOf(p.category), points = pointsFiche(p);
  return (
    <main className="flex min-h-screen flex-col">
      {schemasFiche(p).map((s, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={jsonLd(s)} />)}
      <SiteHeader />
      <section className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-10 lg:grid-cols-2">
        <div className="space-y-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {img && <img src={img} alt={p.name} className="w-full rounded-xl border bg-white" />}
          <VideoDemo />
        </div>
        <div>
          <nav className="text-xs text-muted-foreground"><Link href={`/b/${SHOP_SLUG}`} className="hover:underline">La gamme</Link> › {p.name}</nav>
          <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">{p.name}</h1>
          <p className="mt-3 flex items-baseline gap-3">
            <span className="text-3xl font-bold">{formatEuros(p.priceCents)}</span>
            {p.compareAtCents && p.compareAtCents > p.priceCents && <span className="text-muted-foreground line-through">{formatEuros(p.compareAtCents)}</span>}
            {p.sansAbonnement && !p.contactAbonnementCents && <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-bold text-white">Sans abonnement</span>}
          </p>
          {p.description && <p className="mt-4 text-lg text-muted-foreground">{p.description}</p>}
          {places !== null && (
            <p className={`mt-3 inline-block rounded-full px-3 py-1 text-sm font-semibold ${places > 0 ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}>
              {places > 0 ? `Offre encore disponible à ${ville}` : `Offre complète à ${ville}`}
            </p>
          )}
          <ul className="mt-5 space-y-2 text-sm">
            {points.map((x) => <li key={x} className="flex gap-2"><span className="text-primary">✓</span>{x}</li>)}
          </ul>
          <div className="[&>div]:justify-start"><Bandeau /></div>
          <Link href={`/b/${SHOP_SLUG}?p=${p.id}&ouvrir=1`} className="mt-6 inline-block"><Button size="lg" className="text-base">
            {objet || p.category === "pack" ? "Personnaliser le mien" : "Commander"}</Button></Link>
          <p className="mt-2 text-xs text-muted-foreground">Vous voyez les photos de votre objet sous tous les angles avant de payer.</p>
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}
