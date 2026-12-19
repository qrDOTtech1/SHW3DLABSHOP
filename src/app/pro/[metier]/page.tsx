import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { SiteFooter, SiteHeader } from "@/components/site";
import { Bandeau } from "@/components/confiance";
import { VideoDemo } from "@/components/video-demo";
import { Button } from "@/components/ui";
import { productImage } from "@/lib/nfc-catalog";
import { SHOP_SLUG } from "@/lib/seo";
import { formatEuros } from "@/lib/utils";

/** Pages de commande express (liens des campagnes email) : 3 produits pour le metier, modele du metier deja choisi. */
const PRO: Record<string, { titre: string; modele: string; codes: string[]; accroche: string }> = {
  coiffeur: { titre: "Coiffeurs et barbiers", modele: "coiffure", codes: ["presentoir-avis", "carte-bi-tag", "carte-peigne"],
    accroche: "Votre client repart avec votre contact, et laisse un avis Google en retournant la carte." },
  garage: { titre: "Garages et mécaniciens", modele: "mecanique", codes: ["offre-lancement-artisan", "carte-jauge", "porte-cle-nfc"],
    accroche: "Une carte qui ne se froisse pas dans une boîte à gants, et qui sert : jauge, porte-clé avec les clés du véhicule." },
  artisan: { titre: "Artisans du bâtiment", modele: "btp", codes: ["offre-lancement-artisan", "carte-aimantee", "carte-regle"],
    accroche: "Laissée sur le frigo du client grâce à ses aimants : le jour d'une panne, c'est vous qu'il appelle." },
  resto: { titre: "Restaurants et traiteurs", modele: "restaurant", codes: ["presentoir-avis", "carte-bi-tag", "carte-nfc-pro"],
    accroche: "Sur le comptoir, le client approche son téléphone, touche la notification et arrive sur votre page d'avis Google." },
};

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ metier: string }> }): Promise<Metadata> {
  const m = PRO[(await params).metier];
  return m ? { title: `Cartes NFC pour ${m.titre.toLowerCase()} : commande rapide`, robots: { index: false } } : {};
}

export default async function PagePro({ params, searchParams }: { params: Promise<{ metier: string }>; searchParams: Promise<{ ville?: string }> }) {
  const cle = (await params).metier, m = PRO[cle];
  if (!m) notFound();
  const ville = ((await searchParams).ville ?? "").slice(0, 60);
  const ps = await db.service.findMany({ where: { code: { in: m.codes }, isActive: true, business: { slug: SHOP_SLUG } },
    select: { id: true, code: true, name: true, description: true, priceCents: true, compareAtCents: true, category: true, imageUrl: true, durationMinutes: true } }).catch(() => []);
  const produits = m.codes.map((c) => ps.find((p) => p.code === c)).filter((p): p is (typeof ps)[number] => Boolean(p));
  const jours = produits.length ? Math.max(...produits.map((p) => Math.round(p.durationMinutes / 1440))) : 3;
  return (
    <main className="flex min-h-screen flex-col">
      <SiteHeader />
      <section className="mx-auto w-full max-w-5xl px-4 py-10">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">{m.titre}{ville ? ` · ${ville}` : ""}</p>
        <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Votre carte, à votre nom, en 3 étapes</h1>
        <p className="mt-3 max-w-2xl text-lg text-muted-foreground">{m.accroche}</p>
        <ol className="mt-4 grid gap-2 text-sm sm:grid-cols-3">
          {["Choisissez votre produit ci-dessous", "Indiquez votre nom et votre téléphone, ajoutez votre logo si vous en avez un",
            `Payez : nous vous envoyons la photo de votre carte, puis elle part sous ~${jours} jours`].map((t, i) => (
            <li key={t} className="rounded-lg border p-3"><b className="text-primary">{i + 1}.</b> {t}</li>
          ))}
        </ol>
        <div className="[&>div]:justify-start"><Bandeau /></div>
      </section>
      <section className="mx-auto grid w-full max-w-5xl gap-4 px-4 sm:grid-cols-3">
        {produits.map((p) => {
          const img = productImage(p.category, p.imageUrl, p.code);
          const href = `/boutique?p=${p.id}&m=${m.modele}`;
          return (
            <div key={p.id} className="flex flex-col overflow-hidden rounded-xl border">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {img && <img src={img} alt={p.name} className="aspect-[4/3] w-full bg-white object-cover" />}
              <div className="flex flex-1 flex-col p-4">
                <p className="font-semibold">{p.name}</p>
                <p className="mt-1 flex items-baseline gap-2"><span className="text-xl font-bold">{formatEuros(p.priceCents)}</span>
                  {p.compareAtCents && p.compareAtCents > p.priceCents && <span className="text-sm text-muted-foreground line-through">{formatEuros(p.compareAtCents)}</span>}</p>
                {p.description && <p className="mt-2 text-sm text-muted-foreground">{p.description}</p>}
                <Link href={p.code?.startsWith("offre-") ? `/produits/${p.code}${ville ? `?ville=${encodeURIComponent(ville)}` : ""}` : href} className="mt-auto pt-4">
                  <Button className="w-full">Commander</Button>
                </Link>
              </div>
            </div>
          );
        })}
      </section>
      <section className="mx-auto w-full max-w-5xl px-4 py-10"><VideoDemo className="mx-auto max-w-md" /></section>
      <SiteFooter />
    </main>
  );
}
