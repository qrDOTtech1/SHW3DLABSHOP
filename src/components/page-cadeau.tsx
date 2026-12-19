import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site";
import { CODE_SOUVENIR, imageSouvenir, IMAGES_SOUVENIR, type PageCadeau } from "@/lib/cadeaux";
import { fiche, schemasFiche } from "@/lib/fiche";
import { mentionAbonnement } from "@/lib/mention-abonnement";
import { jsonLd, SITE } from "@/lib/seo";
import { formatEuros } from "@/lib/utils";

export function metaCadeau(c: PageCadeau): Metadata {
  return { title: c.titre, description: c.description, alternates: { canonical: `/${c.slug}` },
    openGraph: { title: c.titre, description: c.description, images: [imageSouvenir(c.photo, "situation")], type: "website", locale: "fr_FR" } };
}

/** Page cadeau : le produit, son prix et sa disponibilité viennent de la base. Retiré de la vente, la page n'a ni prix ni données produit. */
export async function Cadeau({ c }: { c: PageCadeau }) {
  const p = await fiche(CODE_SOUVENIR).catch(() => null), lien = p ? `/produits/${CODE_SOUVENIR}` : "/boutique";
  const photos = [imageSouvenir(c.photo, "situation"), ...c.modeles.map((m) => imageSouvenir(m))];
  const donnees: object[] = [
    ...(p ? [{ ...schemasFiche(p)[0], image: photos.map((x) => SITE + x) }] : []),
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: c.faq.map(([q, r]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: r } })) },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Accueil", item: SITE }, { "@type": "ListItem", position: 2, name: c.h1, item: `${SITE}/${c.slug}` }] },
  ];
  const bouton = <Link href={lien} className="inline-flex items-center rounded-md bg-primary px-5 py-3 font-semibold text-primary-foreground">{p ? "Créer ma carte souvenir" : "Voir la boutique"}</Link>;
  return (
    <main className="flex min-h-screen flex-col">
      {donnees.map((d, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={jsonLd(d)} />)}
      <SiteHeader />
      <section className="mx-auto grid w-full max-w-6xl items-center gap-8 px-4 py-10 lg:grid-cols-2">
        <div>
          <h1 className="text-4xl font-black tracking-tight sm:text-5xl">{c.h1}</h1>
          <p className="mt-4 max-w-xl text-lg text-muted-foreground">{c.intro}</p>
          <div className="mt-6 flex flex-wrap items-center gap-4">{bouton}
            {p && <span className="text-muted-foreground"><b className="text-foreground">{formatEuros(p.priceCents)}</b>, livraison offerte en France{mentionAbonnement(p)?.sans ? ", sans abonnement" : ""}</span>}</div>
        </div>
        <figure>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photos[0]} width={1000} height={750} alt={`${IMAGES_SOUVENIR[c.photo].alt}, posée sur une table en bois`} className="h-auto w-full rounded-xl" />
          <figcaption className="mt-2 text-sm text-muted-foreground">Aperçu 3D du modèle « {IMAGES_SOUVENIR[c.photo].titre} », avec des textes d&apos;exemple.</figcaption>
        </figure>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 pb-12">
        <h2 className="text-2xl font-bold">Les modèles</h2>
        <div className={`mt-5 grid gap-6 sm:grid-cols-2 ${c.modeles.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4"}`}>
          {c.modeles.map((m) => { const i = IMAGES_SOUVENIR[m]; return (
            <figure key={m}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imageSouvenir(m)} width={1000} height={750} loading="lazy" alt={i.alt} className="h-auto w-full rounded-xl" />
              <figcaption><h3 className="mt-3 font-semibold">{i.titre}</h3><p className="mt-1 text-muted-foreground">{i.texte}</p></figcaption>
            </figure>); })}
        </div>

        {c.sections.map((s) => (
          <div key={s.h} className="mt-12 max-w-[68ch]">
            <h2 className="text-2xl font-bold">{s.h}</h2>
            {s.p.map((x) => <p key={x} className="mt-3 text-muted-foreground">{x}</p>)}
          </div>
        ))}

        <div className="mt-12 max-w-[68ch]">
          <h2 className="text-2xl font-bold">Questions fréquentes</h2>
          <div className="mt-3 divide-y border-y">
            {c.faq.map(([q, r]) => <details key={q} className="py-3"><summary className="cursor-pointer font-semibold">{q}</summary><p className="mt-2 text-muted-foreground">{r}</p></details>)}
          </div>
        </div>
        <div className="mt-12">{bouton}</div>
        <p className="mt-6"><Link href={c.autre[1]} className="underline underline-offset-4">{c.autre[0]}</Link></p>
      </section>
      <SiteFooter />
    </main>
  );
}
