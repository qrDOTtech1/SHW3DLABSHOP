import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/site";
import { Button } from "@/components/ui";
import { article, html, image } from "@/lib/blog";
import { jsonLd, SITE } from "@/lib/seo";

export const revalidate = 3600;

/** Apercu avant publication : ?apercu=<ADMIN_LOGIN_SLUG> (l'adresse secrete de l'admin), jamais indexe. */
function visible(slug: string, apercu?: string) {
  const a = article(slug);
  if (!a) return null;
  const secret = process.env.ADMIN_LOGIN_SLUG?.trim();
  return a.publie || (secret && apercu === secret) ? a : null;
}

export async function generateMetadata({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ apercu?: string }> }): Promise<Metadata> {
  const a = visible((await params).slug, (await searchParams).apercu);
  if (!a) return {};
  const img = await image(a);
  const og = img?.src ?? "/nfc-photos/carte-mecanique-situation.jpg";
  return { title: a.titre, description: a.description, alternates: { canonical: `/blog/${a.slug}` },
    ...(a.publie ? {} : { robots: { index: false, follow: false } }),
    openGraph: { type: "article", title: a.titre, description: a.description, images: [og] },
    twitter: { card: "summary_large_image", title: a.titre, description: a.description, images: [og] } };
}

export default async function PageArticle({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ apercu?: string }> }) {
  const a = visible((await params).slug, (await searchParams).apercu);
  if (!a) notFound();
  const img = await image(a);
  const schema = { "@context": "https://schema.org", "@type": "Article", headline: a.titre, description: a.description,
    ...(img ? { image: [img.src] } : {}), ...(a.date ? { datePublished: a.date } : {}), keywords: a.tags.join(", "),
    author: { "@type": "Person", name: "Steven" },
    publisher: { "@type": "Organization", name: "SHW3D", logo: { "@type": "ImageObject", url: `${SITE}/brand/icone-192.png` } },
    mainEntityOfPage: `${SITE}/blog/${a.slug}` };
  return (
    <main className="flex min-h-screen flex-col">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(schema)} />
      <SiteHeader />
      <article className="mx-auto w-full max-w-3xl px-4 py-10">
        {!a.publie && <p className="mb-4 rounded-md border border-primary/50 bg-primary/5 p-3 text-sm">Aperçu : cet article n&apos;est pas publié (publie: false).</p>}
        <nav className="text-xs text-muted-foreground"><Link href="/blog" className="hover:underline">Blog</Link></nav>
        <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">{a.titre}</h1>
        {img && (
          <figure className="mt-6">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={img.src} alt="" className="w-full rounded-xl border object-cover" />
            {img.auteur && <figcaption className="mt-1 text-xs text-muted-foreground">Photo par <a href={img.lien} className="underline" rel="noreferrer">{img.auteur}</a> sur <a href="https://www.pexels.com" className="underline" rel="noreferrer">Pexels</a></figcaption>}
          </figure>
        )}
        <div className="prose-blog mt-8" dangerouslySetInnerHTML={{ __html: html(a) }} />
        <p className="mt-10 rounded-lg border p-4 text-sm">Vous voulez plus d&apos;avis Google ? <Link href="/presentoir-avis-google" className="font-medium text-primary hover:underline">Le présentoir avis Google NFC, personnalisé et sans abonnement →</Link></p>
        <div className="mt-6 rounded-2xl bg-primary p-6 text-center text-primary-foreground">
          <p className="text-xl font-black">Voyez la vôtre avant de commander</p>
          <Link href="/boutique" className="mt-4 inline-block"><Button size="lg" variant="secondary">Créer ma carte</Button></Link>
        </div>
      </article>
      <SiteFooter />
    </main>
  );
}
