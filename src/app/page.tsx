import Link from "next/link";
import { db } from "@/lib/db";
import { formatCents } from "@/lib/utils";
import { Button } from "@/components/ui";
import { productImage } from "@/lib/nfc-catalog";
import { Logo, BRAND_TAGLINE } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";

export const dynamic = "force-dynamic";

const catLabels: Record<string, string> = {
  nfc: "Cartes NFC", keychain: "Porte-clés", bookmark: "Marque-pages",
  token_clip: "Clips jetons", custom: "Sur mesure",
};

export default async function Home() {
  const shopSlug = process.env.SHOP_SLUG?.trim() || "shw-3dlab";
  const products = await db.service.findMany({
    where: { isActive: true, business: { slug: shopSlug } },
    orderBy: { createdAt: "desc" }, take: 24,
    select: { id: true, name: true, description: true, category: true, priceCents: true, imageUrl: true },
  });

  return (
    <main className="min-h-screen flex flex-col">
      <header className="border-b">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <Link href="/"><Logo size={30} /></Link>
          <nav className="flex items-center gap-2">
            <Link href="#catalogue"><Button variant="ghost" className="hidden sm:inline-flex">Catalogue</Button></Link>
            <Link href="/login"><Button variant="ghost">Connexion</Button></Link>
            <ThemeToggle />
          </nav>
        </div>
      </header>

      <section className="border-b">
        <div className="mx-auto max-w-3xl px-4 py-16 text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{BRAND_TAGLINE}</p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">
            Cartes NFC, porte-clés et pièces imprimées en 3D, personnalisés
          </h1>
          <p className="mt-4 text-lg text-muted-foreground">
            Choisis ton produit, personnalise-le, reçois-le chez toi ou retire-le à l&apos;atelier.
            Fabriqué sur commande par les ateliers SHW 3DLAB.
          </p>
          <div className="mt-8 flex justify-center gap-3">
            <Link href="/configurateur"><Button size="lg">Configurer ma carte NFC</Button></Link>
            <Link href="#catalogue"><Button size="lg" variant="outline">Voir le catalogue</Button></Link>
                      </div>
        </div>
      </section>

      <section className="border-b bg-muted/30">
        <div className="mx-auto max-w-5xl px-4 py-12">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Nouveau · configurateur en direct</p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight">Ta carte et ton porte-clé NFC, conçus sous tes yeux</h2>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            Choisis un modèle selon ton métier, saisis ton nom et ton lien : la photo de ton objet est calculée
            par le moteur de rendu SHW 3DLAB, avec ses règles de lisibilité. Un contact du téléphone ouvre ton lien.
          </p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {[
              ["Carte de visite NFC", "Formats carte bancaire, Europe, US, Japon, mini — 13 modèles métiers.", "/configurateur", "/nfc-photos/carte-avocat-face.jpg"],
              ["Porte-clé NFC", "9 formes : capsule, médaille, écusson, goutte, étiquette…", "/configurateur?objet=porte_cle", "/nfc-photos/porte_cle-mecanique-trois_quarts.jpg"],
            ].map(([t, d, href, img]) => (
              <Link key={t} href={href} className="overflow-hidden rounded-lg border bg-background transition-colors hover:bg-accent">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img} alt={t} className="aspect-[4/3] w-full object-cover" loading="lazy" />
                <div className="p-5">
                <p className="font-semibold">{t}</p>
                <p className="mt-1 text-sm text-muted-foreground">{d}</p>
                <p className="mt-3 text-sm font-medium underline">Ouvrir le configurateur →</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section id="catalogue" className="flex-1">
        <div className="mx-auto max-w-5xl px-4 py-12">
          <h2 className="text-2xl font-bold tracking-tight">Catalogue</h2>
          {products.length === 0 ? (
            <p className="mt-4 text-muted-foreground">La boutique ouvre bientôt — les premiers produits arrivent.</p>
          ) : (
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[...products].sort((a, b) => Number(["nfc", "keychain"].includes(b.category)) - Number(["nfc", "keychain"].includes(a.category))).slice(0, 12).map((p) => (
                <Link key={p.id} href={`/boutique?p=${p.id}`}
                  className="group overflow-hidden rounded-lg border transition-colors hover:bg-accent">
                  {productImage(p.category, p.imageUrl) ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={productImage(p.category, p.imageUrl)!} alt={p.name} className="aspect-[4/3] w-full object-cover" loading="lazy" />
                  ) : (
                    <div className="flex aspect-[4/3] w-full items-center justify-center bg-muted text-3xl">🛍️</div>
                  )}
                  <div className="p-3">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      {catLabels[p.category] ?? "Boutique"}
                    </p>
                    <p className="font-medium">{p.name}</p>
                    <p className="text-sm font-semibold">{formatCents(p.priceCents)}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="border-t bg-muted/30">
        <div className="mx-auto max-w-5xl px-4 py-12">
          <h2 className="text-2xl font-bold tracking-tight">Fabriqué dans nos ateliers</h2>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            Chaque commande est générée par le moteur SHW 3DLAB puis imprimée à l&apos;unité dans l&apos;atelier le plus
            adapté : puce NFC posée pendant l&apos;impression, contrôle et photo avant envoi.
          </p>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {[
              ["Atelier Île-de-France", "Impression 3D grand format, une couleur."],
              ["Atelier Bretagne", "Impression 3D multicolore (AMS)."],
              ["Atelier partenaire Nice", "Impression UV, laser, gravure, 3D pro."],
            ].map(([t, d]) => (
              <div key={t} className="rounded-lg border bg-background p-4">
                <p className="font-semibold">{t}</p>
                <p className="mt-1 text-sm text-muted-foreground">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-6 text-xs text-muted-foreground">
          <span>SHW3D — {BRAND_TAGLINE} · fabriqué en France par les ateliers SHW 3DLAB</span>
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
