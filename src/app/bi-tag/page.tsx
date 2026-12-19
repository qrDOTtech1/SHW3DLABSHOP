import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { SiteFooter, SiteHeader } from "@/components/site";
import { BiTag } from "@/components/difference";
import { productImage } from "@/lib/nfc-catalog";
import { formatEuros } from "@/lib/utils";
import { SHOP_SLUG } from "@/lib/seo";

export const dynamic = "force-dynamic";   // la compilation n'a pas la base : figée, la page perdait prix et produits à chaque mise en ligne
export const metadata: Metadata = {
  title: "Bi Tag : la carte NFC à deux faces, contact et avis Google",
  description: "Une puce de chaque côté : recto, votre client enregistre votre contact ; verso, il laisse un avis Google. Carte ou porte-clé Bi Tag, fabriqués en France.",
  alternates: { canonical: "/bi-tag" },
  openGraph: { images: ["/nfc-photos/bitag-carte-verso.jpg"] },
};

const QUESTIONS = [
  ["Comment le téléphone sait-il quelle face lire ?", "Les deux puces sont séparées par un écran qui bloque l'autre côté : le téléphone ne lit que la face qu'il touche."],
  ["Je peux mettre autre chose qu'un avis au verso ?", "Oui : votre prise de rendez-vous, votre Instagram, votre menu… Chaque face a son lien, modifiable plus tard."],
  ["Et le QR code ?", "La carte Bi Tag est pensée pour le NFC, qui marche sur les iPhone récents et la quasi-totalité des Android, sans application."],
] as const;

export default async function PageBiTag() {
  const produits = await db.service.findMany({
    where: { isActive: true, biTag: true, business: { slug: SHOP_SLUG } }, orderBy: { priceCents: "desc" },
    select: { id: true, name: true, description: true, priceCents: true, category: true, imageUrl: true, code: true },
  }).catch(() => []);
  return (
    <main className="flex min-h-screen flex-col">
      <SiteHeader />
      <section className="mx-auto w-full max-w-6xl px-4 py-10">
        <p className="text-xs font-bold uppercase tracking-[0.25em] text-primary">Nouveau</p>
        <h1 className="mt-2 text-4xl font-black tracking-tight sm:text-5xl">Une carte, deux gestes.</h1>
        <p className="mt-3 max-w-2xl text-lg text-muted-foreground">
          La plupart des cartes NFC n&apos;ouvrent qu&apos;un lien. Le Bi Tag en a deux : votre contact d&apos;un côté, vos avis Google de l&apos;autre.
        </p>
      </section>
      <section className="mx-auto w-full max-w-6xl px-4"><BiTag biTagDispo={produits.length > 0} biTagHref="#produits-bitag" lien="Choisir mon Bi Tag" /></section>

      {produits.length > 0 && (
        <section id="produits-bitag" className="mx-auto w-full max-w-6xl px-4 pt-12">
          <h2 className="text-2xl font-bold tracking-tight">La gamme Bi Tag</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {produits.map((p) => (
              <Link key={p.id} href={`/b/${SHOP_SLUG}?p=${p.id}&ouvrir=1`} className="group grid overflow-hidden rounded-xl border bg-background sm:grid-cols-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={productImage(p.category, p.imageUrl, p.code) ?? ""} alt={p.name} className="aspect-[4/3] w-full bg-white object-cover" />
                <div className="flex flex-col p-4">
                  <p className="font-semibold">{p.name}</p>
                  <p className="text-xl font-bold">{formatEuros(p.priceCents)}</p>
                  {p.description && <p className="mt-2 text-sm text-muted-foreground">{p.description}</p>}
                  <p className="mt-auto pt-3 text-sm font-medium text-primary">Personnaliser →</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="mx-auto w-full max-w-3xl px-4 py-12">
        <h2 className="text-center text-xl font-bold">Questions sur le Bi Tag</h2>
        <div className="mt-4 divide-y rounded-lg border">
          {QUESTIONS.map(([q, r]) => (
            <details key={q} className="group p-4">
              <summary className="cursor-pointer list-none font-medium">{q}<span className="float-right text-muted-foreground group-open:rotate-45">+</span></summary>
              <p className="mt-2 text-sm text-muted-foreground">{r}</p>
            </details>
          ))}
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}
