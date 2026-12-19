import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/site";
import { CONTENUS } from "@/lib/demo-site/metiers";
import { OFFRE_SITE, PRIX_SITE } from "@/lib/offre-site";
import { SITE } from "@/lib/seo";

const URL = `${SITE}/creation-site`;
const DESCRIPTION = `Un site qui montre votre métier en action, fait pour les artisans et les petites entreprises. ${PRIX_SITE}.`;
export const metadata: Metadata = { title: "Création de site pour artisans : votre métier en action", description: DESCRIPTION, alternates: { canonical: "/creation-site" } };

const COMPRIS = [
  ["Une page complète à votre métier", "Vos services, votre zone, vos photos de chantier et vos couleurs, sur ordinateur comme sur téléphone."],
  ["L'animation de votre métier", "La serrure qui s'ouvre, la tuile qui se pose, la fuite qui s'arrête. Votre client comprend ce que vous faites en faisant défiler."],
  ["Le nom de domaine et l'hébergement", "Compris dans l'abonnement. Le nom de domaine est à vous et le reste si vous partez."],
  ["Une petite modification par mois", "Un numéro, un horaire, une photo, un texte : vous l'écrivez, nous le faisons."],
  ["Une carte NFC à votre nom", "Imprimée dans nos ateliers. Votre client l'approche de son téléphone, touche la notification et arrive sur votre site."],
] as const;
const ETAPES = [
  ["Vous choisissez un exemple", "Dix métiers sont déjà prêts. Si le vôtre n'y est pas, demandez."],
  ["Vous nous envoyez vos informations", "Services, zone, photos et logo si vous en avez un. Un email suffit."],
  ["Vous relisez", "Nous corrigeons avec vous avant la mise en ligne."],
] as const;
const FAQ = [
  ["Puis-je arrêter quand je veux ?", "Oui. L'abonnement est sans engagement. Votre nom de domaine reste à vous."],
  ["Faut-il s'y connaître ?", "Non. Vous envoyez vos informations par email, nous nous occupons du reste."],
  ["J'ai déjà un site, que devient-il ?", "Il reste en ligne jusqu'à ce que le nouveau soit prêt. Si vous avez déjà un nom de domaine, nous pouvons le garder."],
  ["Serai-je premier sur Google ?", "Personne ne peut le promettre, et méfiez-vous de ceux qui le font. Votre site aura des textes clairs, un affichage mobile propre et les informations que Google attend."],
  ["L'animation ne va-t-elle pas ralentir le site ?", "Une version simple s'affiche tout de suite. L'animation en 3D la remplace quand elle est prête, et un bouton permet de la passer."],
] as const;

export default function CreationSite() {
  const ecrire = `mailto:steven@shw3d.pro?subject=${encodeURIComponent("Un site pour mon entreprise")}&body=${encodeURIComponent("Bonjour,\n\nMon métier :\nMa ville :\nMon site actuel, si j'en ai un :\n")}`;
  const donnees = [
    { "@context": "https://schema.org", "@type": "Service", name: "Création de site pour artisans et petites entreprises", serviceType: "Création de site internet", description: DESCRIPTION, url: URL, provider: { "@id": `${SITE}/#organisation` }, areaServed: { "@type": "Country", name: "France" } },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map(([q, r]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: r } })) },
  ];
  const bouton = "inline-block rounded-md px-6 py-3 text-base font-bold";
  return (
    <main className="flex min-h-screen flex-col">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(donnees).replace(/</g, "\\u003c") }} />
      <SiteHeader />
      <section className="mx-auto w-full max-w-6xl px-4 py-14">
        <h1 className="max-w-4xl text-4xl font-black tracking-tight sm:text-6xl">Votre métier, en action, sur votre site</h1>
        <p className="mt-5 max-w-2xl text-lg text-muted-foreground">Les autres sites disent « plombier ». Le vôtre montre la fuite qui s&apos;arrête.</p>
        <p className="mt-8 text-3xl font-black sm:text-4xl">{OFFRE_SITE.creation} € <span className="text-lg font-semibold text-muted-foreground">à la création, puis</span> {OFFRE_SITE.mois} € <span className="text-lg font-semibold text-muted-foreground">par mois, sans engagement</span></p>
        <div className="mt-8 flex flex-wrap gap-3">
          <a href={ecrire} className={`${bouton} bg-primary text-primary-foreground`}>Demander mon site</a>
          <a href="/exemples-sites" className={`${bouton} border`}>Voir les dix exemples</a>
        </div>
      </section>
      <section className="border-y bg-muted/30"><div className="mx-auto w-full max-w-6xl px-4 py-14">
        <h2 className="text-3xl font-black">Choisissez votre métier</h2>
        <ul className="mt-6 flex flex-wrap gap-3">
          {Object.entries(CONTENUS).map(([cle, { nom }]) => <li key={cle}><a href={`/exemples-sites/${cle}`} className="block rounded-full border bg-background px-5 py-3 font-semibold hover:border-primary hover:text-primary">{nom}</a></li>)}
        </ul>
      </div></section>
      <section className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-14 md:grid-cols-[1fr_2fr]">
        <h2 className="text-3xl font-black">Ce qui est compris</h2>
        <dl className="divide-y border-y">{COMPRIS.map(([t, d]) => <div key={t} className="py-5"><dt className="text-lg font-bold">{t}</dt><dd className="mt-1 text-muted-foreground">{d}</dd></div>)}</dl>
      </section>
      <section className="border-y bg-muted/30"><div className="mx-auto w-full max-w-6xl px-4 py-14">
        <h2 className="text-3xl font-black">Comment ça se passe</h2>
        <ol className="mt-8 grid gap-8 md:grid-cols-3">{ETAPES.map(([t, d], i) => <li key={t}><span className="text-4xl font-black text-primary">{i + 1}</span><h3 className="mt-2 text-lg font-bold">{t}</h3><p className="mt-1 text-muted-foreground">{d}</p></li>)}</ol>
        <p className="mt-10 max-w-2xl">Steven crée des sites depuis 2016. C&apos;est lui qui vous répond.</p>
      </div></section>
      <section className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-14 md:grid-cols-[1fr_2fr]">
        <h2 className="text-3xl font-black">Vos questions</h2>
        <dl className="space-y-6">{FAQ.map(([q, r]) => <div key={q}><dt className="text-lg font-bold">{q}</dt><dd className="mt-1 text-muted-foreground">{r}</dd></div>)}</dl>
      </section>
      <section className="mx-auto w-full max-w-6xl px-4 pb-16"><div className="rounded-2xl bg-primary p-8 text-primary-foreground">
        <p className="text-2xl font-black">Dites-nous votre métier et votre ville</p>
        <p className="mt-1">{PRIX_SITE}. TVA non applicable, art. 293 B du CGI.</p>
        <a href={ecrire} className={`${bouton} mt-5 bg-background text-foreground`}>Demander mon site</a>
      </div></section>
      <SiteFooter />
    </main>
  );
}
