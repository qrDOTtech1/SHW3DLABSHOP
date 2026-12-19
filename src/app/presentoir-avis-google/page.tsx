import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site";
import { Bandeau } from "@/components/confiance";
import { Button } from "@/components/ui";
import { imagesProduit, photosVisibles } from "@/lib/images-produits";
import { jsonLd, SITE } from "@/lib/seo";
import { formatEuros } from "@/lib/utils";
import { fiche, schemasFiche } from "@/lib/fiche";
import { CODE_PRESENTOIR, FAQ_PRESENTOIR, METIERS_PRESENTOIR, URL_PRESENTOIR, lienConfigurateur, photoPresentoir, produitPresentoir } from "@/lib/presentoir";

export const dynamic = "force-dynamic";   // la compilation n'a pas la base : figée, la page perdait prix et produits à chaque mise en ligne

const TITRE = "Présentoir avis Google et plaque NFC personnalisée";
const DESCRIPTION = "Présentoir avis Google personnalisé, à votre nom et à votre logo : puce NFC et QR code en relief, sur un socle stable. Fabriqué en France, sans abonnement.";

export const metadata: Metadata = {
  title: TITRE, description: DESCRIPTION, alternates: { canonical: URL_PRESENTOIR },
  openGraph: { title: TITRE, description: DESCRIPTION, images: [photoPresentoir("restaurant")], type: "website", locale: "fr_FR" },
};

const COMPARAISON: [string, string, string][] = [
  ["Personnalisation", "Nom de l'établissement, logo, police, couleurs, phrase et étoiles en relief", "Souvent un modèle générique, au mieux un autocollant"],
  ["Fabrication", "En France, dans nos ateliers, à la commande", "Le plus souvent importée"],
  ["Abonnement", "Aucun : la puce ouvre directement votre lien", "Certaines offres passent par un service payant au mois"],
  ["Téléphones sans NFC", "QR code de secours en relief sur la plaque", "Variable selon les modèles"],
  ["Usages", "Avis Google, Instagram, prise de rendez-vous, Wi-Fi", "Souvent un seul usage"],
  ["Matière", "Plaque rigide imprimée en 3D, socle stable à fente inclinée", "Acrylique ou PVC, parfois un simple autocollant"],
];

const ETAPES: [string, string][] = [
  ["1. Personnalisez", "Nom de l'établissement, votre lien d'avis, vos couleurs : vous voyez votre présentoir sous tous les angles avant de commander."],
  ["2. Nous fabriquons", "La plaque est imprimée en 3D avec la puce NFC noyée à l'intérieur, programmée et testée avant l'envoi."],
  ["3. Posez-le", "Glissez la plaque dans son socle, posez-le près de la caisse : les avis arrivent au bon moment."],
];

export default async function PagePresentoir() {
  const p = await produitPresentoir();
  const photos = ["trois_quarts", "face", "situation", "detail"].map((v) => photoPresentoir("restaurant", v));
  const grandes = imagesProduit("presentoir-avis");
  const f = await fiche(CODE_PRESENTOIR).catch(() => null);          // prix, disponibilité, livraison et retours : les mêmes que sur la fiche
  const images = [photos[0], ...grandes.map((x) => x.src)].map((x) => SITE + x);
  const produit = f ? { ...schemasFiche(f)[0], description: DESCRIPTION, image: images }
    : { "@context": "https://schema.org", "@type": "Product", name: "Présentoir avis Google NFC", description: DESCRIPTION, brand: { "@type": "Brand", name: "SHW3D" }, countryOfOrigin: "FR", image: images };
  const faq = {
    "@context": "https://schema.org", "@type": "FAQPage",
    mainEntity: FAQ_PRESENTOIR.map(([q, r]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: r } })),
  };
  const fil = {
    "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Accueil", item: SITE },
      { "@type": "ListItem", position: 2, name: "Présentoir avis Google", item: `${SITE}${URL_PRESENTOIR}` },
    ],
  };
  const cta = p ? lienConfigurateur() : "/boutique";
  return (
    <main className="flex min-h-screen flex-col">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(produit)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(faq)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(fil)} />
      <SiteHeader />

      <section className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-10 lg:grid-cols-2">
        <div>
          <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Présentoir et plaque avis Google</h1>
          <p className="mt-4 text-lg text-muted-foreground">
            Vos clients approchent leur téléphone de la plaque posée sur votre comptoir : une notification s&apos;affiche,
            votre client la touche et arrive sur votre page d&apos;avis. Pas d&apos;application, pas de recherche, pas d&apos;abonnement. Un QR code en relief prend le relais pour
            les téléphones sans NFC.
          </p>
          <ul className="mt-4 space-y-1 text-sm">
            <li>✓ Nom de votre établissement, votre logo, vos couleurs, cinq étoiles en relief</li>
            <li>✓ Puce NFC noyée dans la plaque, programmée avec votre lien et testée</li>
            <li>✓ Socle stable à fente inclinée, plaque A6 ou carrée</li>
            <li>✓ Aussi en version Instagram, prise de rendez-vous ou Wi-Fi</li>
            <li>✓ Fabriqué en France, à la commande, sans abonnement</li>
          </ul>
          <div className="[&>div]:justify-start"><Bandeau /></div>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <Link href={cta}><Button size="lg" className="text-base">{p ? "Créer mon présentoir" : "Voir la gamme"}</Button></Link>
            {p ? <span className="text-sm text-muted-foreground"><b className="text-foreground">{formatEuros(p.priceCents)}</b>, sans abonnement</span>
              : <span className="text-sm text-muted-foreground">Bientôt en ligne : écrivez-nous pour le commander dès maintenant.</span>}
          </div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photos[0]} alt="Présentoir avis Google NFC personnalisé pour restaurant, plaque debout dans son socle" className="w-full rounded-xl border bg-white" />
      </section>

      <section className="mx-auto w-full min-w-0 max-w-6xl px-4 pb-10">
        <h2 className="text-2xl font-bold">Comment ça marche</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {ETAPES.map(([t, d]) => (
            <div key={t} className="rounded-lg border p-4"><p className="font-semibold">{t}</p><p className="mt-1 text-sm text-muted-foreground">{d}</p></div>
          ))}
        </div>
        <div className="mt-6 grid grid-cols-3 gap-3">
          {photos.slice(1).map((x, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={x} src={x} width={1000} height={750} alt={["Plaque avis Google vue de face, cinq étoiles en relief et QR code", "Présentoir avis Google posé sur une table en bois", "Détail d'une plaque avis Google, nom du restaurant et étoiles en relief"][i]} loading="lazy" className="h-auto w-full rounded-lg border bg-white" />
          ))}
        </div>

        <h2 className="mt-12 text-2xl font-bold">Pourquoi les avis se demandent au comptoir</h2>
        <p className="mt-2 text-muted-foreground">
          Un client content le dit tout de suite, rarement le soir chez lui. Le présentoir capte ce moment : il est là, à côté du
          terminal de paiement, quand le client a déjà son téléphone en main. Il n&apos;a ni à chercher votre fiche ni à se souvenir
          de votre nom : un geste, il choisit ses étoiles, c&apos;est fait. Et vous n&apos;avez pas à le demander vous-même.
        </p>

        <h2 className="mt-12 text-2xl font-bold">Le présentoir de près</h2>
        <p className="mt-2 text-muted-foreground">Aperçus 3D de l&apos;objet, avec un nom d&apos;exemple. Le vôtre porte votre nom et vos couleurs. <Link href="/produits/presentoir-avis" className="text-foreground underline underline-offset-4">Voir les modèles et le prix</Link>.</p>
        <div className="mt-5 grid gap-6 lg:grid-cols-3">
          {photosVisibles("presentoir-avis").map((x) => (
            <figure key={x.src}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={x.src} width={x.l} height={x.h} loading="lazy" alt={x.alt} className="aspect-[4/3] h-auto w-full rounded-xl object-cover" />
              <figcaption className="mt-2 text-sm text-muted-foreground">{x.legende}</figcaption>
            </figure>
          ))}
        </div>

        <h2 className="mt-12 text-2xl font-bold">Notre présentoir face aux plaques importées</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-sm">
            <thead><tr className="border-b text-left"><th className="py-2 pr-3"></th><th className="py-2 pr-3">Présentoir SHW3D</th><th className="py-2">Plaque importée générique</th></tr></thead>
            <tbody>
              {COMPARAISON.map(([k, a, b]) => (
                <tr key={k} className="border-b align-top"><td className="py-2 pr-3 font-medium">{k}</td><td className="py-2 pr-3">{a}</td><td className="py-2 text-muted-foreground">{b}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Comparaison générale : les plaques du marché sont très variées, certaines sont de bonne qualité. Vérifiez toujours si un abonnement est nécessaire pour que le lien continue de fonctionner.</p>

        <h2 className="mt-12 text-2xl font-bold">Un présentoir par métier</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {METIERS_PRESENTOIR.map((m) => (
            <Link key={m.slug} href={`${URL_PRESENTOIR}/${m.slug}`} className="group overflow-hidden rounded-lg border bg-background">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photoPresentoir(m.modele)} alt={m.titre} loading="lazy" className="aspect-[4/3] w-full bg-white object-cover transition group-hover:scale-[1.03]" />
              <p className="p-2 text-xs font-medium">{m.nom}</p>
            </Link>
          ))}
        </div>

        <p className="mt-10 text-sm text-muted-foreground">Vous préférez imprimer vous-même ? <Link href="/outils/lien-qr-code-avis-google" className="font-medium text-foreground underline underline-offset-4">Créez gratuitement le QR code de vos avis Google</Link>. Et voici <Link href="/guides/demander-un-avis-google" className="font-medium text-foreground underline underline-offset-4">comment demander un avis à un client</Link>.</p>

        <h2 className="mt-12 text-2xl font-bold">Questions fréquentes</h2>
        <div className="mt-4 space-y-2">
          {FAQ_PRESENTOIR.map(([q, r]) => (
            <details key={q} className="rounded-lg border px-4 py-3">
              <summary className="cursor-pointer font-medium">{q}</summary>
              <p className="mt-2 text-sm text-muted-foreground">{r}</p>
            </details>
          ))}
        </div>

        <div className="mt-10 rounded-2xl bg-primary p-8 text-center text-primary-foreground">
          <p className="text-2xl font-black">Votre présentoir, à votre nom</p>
          <p className="mt-1 opacity-90">Vous le voyez sous tous les angles avant de commander. Vous aimez aussi les cartes ? <Link href="/cartes-nfc" className="underline">Cartes NFC par métier</Link>.</p>
          <Link href={cta} className="mt-4 inline-block"><Button size="lg" variant="secondary">{p ? "Créer mon présentoir" : "Voir la gamme"}</Button></Link>
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}
