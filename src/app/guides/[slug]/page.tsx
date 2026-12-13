import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/site";
import { Button } from "@/components/ui";
import { GUIDES, guideParSlug } from "@/lib/guides";
import { jsonLd, SITE } from "@/lib/seo";

export function generateStaticParams() { return GUIDES.map((g) => ({ slug: g.slug })); }

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const g = guideParSlug((await params).slug);
  return g ? { title: g.titre, description: g.description, alternates: { canonical: `/guides/${g.slug}` }, openGraph: { type: "article", title: g.titre, description: g.description } } : {};
}

export default async function PageGuide({ params }: { params: Promise<{ slug: string }> }) {
  const g = guideParSlug((await params).slug);
  if (!g) notFound();
  const article = { "@context": "https://schema.org", "@type": "Article", headline: g.titre, description: g.description,
    author: { "@type": "Organization", name: "SHW3D" }, publisher: { "@type": "Organization", name: "SHW3D", logo: { "@type": "ImageObject", url: `${SITE}/brand/icone-192.png` } },
    mainEntityOfPage: `${SITE}/guides/${g.slug}` };
  const faq = { "@context": "https://schema.org", "@type": "FAQPage",
    mainEntity: g.faq.map(([q, r]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: r } })) };
  return (
    <main className="flex min-h-screen flex-col">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(article)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(faq)} />
      <SiteHeader />
      <article className="mx-auto w-full max-w-3xl px-4 py-10">
        <nav className="text-xs text-muted-foreground"><Link href="/guides" className="hover:underline">Guides</Link> › {g.titre}</nav>
        <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">{g.titre}</h1>
        <p className="mt-4 text-lg text-muted-foreground">{g.intro}</p>
        {g.sections.map((s) => (
          <section key={s.h} className="mt-8">
            <h2 className="text-xl font-bold">{s.h}</h2>
            {s.p.map((x) => <p key={x} className="mt-3 leading-relaxed">{x}</p>)}
          </section>
        ))}
        <section className="mt-10">
          <h2 className="text-xl font-bold">Questions fréquentes</h2>
          <div className="mt-3 divide-y rounded-lg border">
            {g.faq.map(([q, r]) => <div key={q} className="p-4"><h3 className="font-medium">{q}</h3><p className="mt-1 text-sm text-muted-foreground">{r}</p></div>)}
          </div>
        </section>
        <div className="mt-10 rounded-2xl bg-primary p-6 text-center text-primary-foreground">
          <Link href={g.cta.href}><Button size="lg" variant="secondary">{g.cta.texte}</Button></Link>
        </div>
        <p className="mt-8 text-sm text-muted-foreground">Autres guides :{" "}
          {GUIDES.filter((x) => x.slug !== g.slug).map((x, i) => <span key={x.slug}>{i ? " · " : ""}<Link href={`/guides/${x.slug}`} className="underline">{x.titre}</Link></span>)}
        </p>
      </article>
      <SiteFooter />
    </main>
  );
}
