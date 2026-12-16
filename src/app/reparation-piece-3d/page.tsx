import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site";
import { Button } from "@/components/ui";
import { jsonLd, SITE } from "@/lib/seo";
import { legal } from "@/lib/legal";

export const dynamic = "force-dynamic";   // l'email de contact vient des variables d'environnement (legal())

const DESCRIPTION = "Pièce cassée ou introuvable ? Nous la refaisons sur mesure en impression 3D dans nos ateliers du Val-de-Marne (94) et de Vannes (56). Envoi partout en France.";
const URL = `${SITE}/reparation-piece-3d`;

export const metadata: Metadata = {
  title: { absolute: "Réparation par impression 3D : pièce cassée refaite sur mesure | SHW3D" },
  description: DESCRIPTION,
  alternates: { canonical: "/reparation-piece-3d" },
  openGraph: { title: "Réparation par impression 3D : votre pièce cassée refaite sur mesure", description: DESCRIPTION },
};

const POSSIBLE = [
  ["Petites pièces du quotidien", "Clips, attaches, boutons, molettes, caches, pieds, entretoises."],
  ["Supports et fixations", "Supports, équerres légères, guides, butées."],
  ["Mécanique simple", "Engrenages simples et pièces de mécanisme peu sollicitées."],
  ["Électroménager", "Poignées, boutons, caches et clips d'appareils, hors pièces chaudes ou sous pression."],
  ["Meubles et jouets", "Pièces de meuble, de jouet, de luminaire ou de rangement."],
  ["Vélo et auto (intérieur)", "Caches, clips et supports d'habitacle sans rôle de sécurité."],
] as const;

const REFUS = [
  "Les pièces de sécurité : freinage, direction, levage, fixation de charges",
  "Les pièces de sièges auto pour enfants et d'équipements de protection",
  "Les pièces sous pression ou en contact avec des aliments chauds",
  "Les pièces soumises à homologation ou à certification",
];

const ETAPES = [
  ["Vous nous décrivez la pièce", "Des photos et des dimensions, la pièce cassée envoyée ou déposée à l'atelier, ou directement un fichier 3D."],
  ["Avis honnête et devis", "Nous vous disons franchement si la pièce est faisable en impression 3D, puis nous vous envoyons un devis."],
  ["Modélisation et impression", "Nous redessinons la pièce si besoin, puis nous l'imprimons dans l'un de nos ateliers."],
  ["Retrait ou livraison", "Vous la récupérez à l'atelier, ou nous vous l'envoyons partout en France."],
] as const;

const A_ENVOYER = [
  "Plusieurs photos de la pièce, sous différents angles, avec une règle ou un mètre à côté",
  "Les dimensions principales (longueur, largeur, épaisseur, diamètres des trous)",
  "La marque et la référence de l'appareil ou du meuble concerné",
  "Si possible, une photo de l'endroit où la pièce se monte",
];

const FAQ_ITEMS = [
  ["Quel est le délai pour refaire une pièce ?", "Il dépend de la pièce : sa complexité, la modélisation nécessaire et la taille. Le délai vous est indiqué avec le devis."],
  ["En quelle matière la pièce est-elle imprimée ?", "Nous imprimons en PLA d'origine végétale. Si votre pièce demande une autre matière, précisez-le dans votre demande et nous vous dirons ce qui est possible."],
  ["La pièce imprimée sera-t-elle aussi solide que l'originale ?", "Pas toujours. Une pièce imprimée en 3D ne se comporte pas comme une pièce injectée ou métallique. Pour les petites pièces peu sollicitées, elle convient généralement très bien ; quand nous avons un doute, nous vous le disons avant le devis."],
  ["Faut-il fournir un fichier 3D ?", "Non. Des photos avec une règle et quelques dimensions suffisent souvent. Si vous avez un fichier 3D, joignez-le : cela simplifie la fabrication."],
  ["Puis-je vous envoyer la pièce cassée ?", "Oui. Vous pouvez l'envoyer par la poste ou la déposer dans l'un de nos ateliers, ce qui permet de prendre les mesures directement."],
  ["Travaillez-vous pour les particuliers et les professionnels ?", "Oui, les deux : une pièce unique pour un particulier comme des pièces pour un atelier, un commerce ou une entreprise."],
  ["Dans quelle zone intervenez-vous ?", "Nos ateliers sont en Val-de-Marne (94), près de Paris, et à Vannes (56), dans le Morbihan. Nous expédions partout en France."],
  ["Quelles pièces refusez-vous ?", "Toutes les pièces dont la rupture pourrait blesser quelqu'un : freinage, direction, levage, sièges enfants, pièces sous pression ou en contact avec des aliments chauds, et pièces soumises à homologation."],
] as const;

export default function ReparationPiece3D() {
  const email = legal().email;
  const emailOk = /^\S+@\S+\.\S+$/.test(email);
  const sujet = encodeURIComponent("Demande de réparation par impression 3D");
  const service = {
    "@context": "https://schema.org", "@type": "Service", name: "Réparation par impression 3D : pièce cassée refaite sur mesure",
    serviceType: "Réparation par impression 3D", description: DESCRIPTION, url: URL,
    provider: { "@id": `${SITE}/#organisation` }, areaServed: { "@type": "Country", name: "France" },
  };
  const faq = {
    "@context": "https://schema.org", "@type": "FAQPage",
    mainEntity: FAQ_ITEMS.map(([q, r]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: r } })),
  };
  const fil = {
    "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Accueil", item: SITE },
      { "@type": "ListItem", position: 2, name: "Impression 3D sur mesure", item: `${SITE}/impression-3d-sur-mesure` },
      { "@type": "ListItem", position: 3, name: "Réparation par impression 3D", item: URL },
    ],
  };
  return (
    <main className="flex min-h-screen flex-col">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(service)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(faq)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(fil)} />
      <SiteHeader />
      <section className="mx-auto w-full max-w-6xl px-4 py-10">
        <nav className="text-sm text-muted-foreground" aria-label="Fil d'Ariane">
          <Link href="/" className="hover:text-foreground">Accueil</Link> ›{" "}
          <Link href="/impression-3d-sur-mesure" className="hover:text-foreground">Impression 3D sur mesure</Link> › Réparation
        </nav>
        <h1 className="mt-3 text-4xl font-black tracking-tight sm:text-5xl">Réparation par impression 3D : votre pièce cassée refaite sur mesure</h1>
        <p className="mt-4 max-w-3xl text-lg text-muted-foreground">
          Un clip qui casse, un bouton perdu, une attache introuvable : nous refaisons votre pièce de rechange en impression 3D,
          à partir de photos, de dimensions, de la pièce cassée ou d&apos;un fichier 3D. Nos ateliers sont en Val-de-Marne (94),
          près de Paris, et à Vannes (56), dans le Morbihan ; nous expédions partout en France.
        </p>

        <h2 className="mt-12 text-2xl font-bold">Une pièce de quelques grammes ne devrait pas condamner un appareil</h2>
        <p className="mt-3 max-w-3xl text-muted-foreground">
          Souvent, la pièce cassée n&apos;est plus fabriquée, introuvable chez le fabricant, ou vendue uniquement avec un ensemble
          complet hors de prix. Résultat : un appareil, un meuble ou un jouet qui fonctionne encore finit à la poubelle pour un
          petit morceau de plastique. L&apos;impression 3D permet de refaire cette pièce à l&apos;unité, sur mesure.
        </p>

        <h2 className="mt-12 text-2xl font-bold">Quelles pièces pouvons-nous refaire ?</h2>
        <p className="mt-2 text-sm text-muted-foreground">Quelques exemples, à titre indicatif : chaque pièce est étudiée avant tout devis.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {POSSIBLE.map(([t, d]) => (
            <div key={t} className="rounded-lg border bg-background p-4">
              <p className="font-semibold">{t}</p>
              <p className="mt-1 text-sm text-muted-foreground">{d}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 rounded-lg border border-destructive/40 bg-background p-5">
          <h3 className="font-bold">Ce que nous refusons de fabriquer</h3>
          <p className="mt-1 text-sm text-muted-foreground">Par sécurité, nous ne refaisons aucune pièce dont la rupture pourrait blesser quelqu&apos;un :</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
            {REFUS.map((r) => <li key={r}>{r}</li>)}
          </ul>
        </div>

        <h2 className="mt-12 text-center text-2xl font-bold">Comment ça marche, en 4 étapes</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {ETAPES.map(([t, d], i) => (
            <div key={t} className="rounded-lg border bg-background p-4 text-center">
              <p className="mx-auto flex h-8 w-8 items-center justify-center rounded-full bg-primary font-bold text-primary-foreground">{i + 1}</p>
              <p className="mt-2 font-semibold">{t}</p>
              <p className="text-sm text-muted-foreground">{d}</p>
            </div>
          ))}
        </div>

        <h2 className="mt-12 text-2xl font-bold">Que nous envoyer pour un devis ?</h2>
        <ul className="mt-3 max-w-3xl list-disc space-y-1 pl-5 text-muted-foreground">
          {A_ENVOYER.map((a) => <li key={a}>{a}</li>)}
        </ul>

        <h2 className="mt-12 text-2xl font-bold">Réparer plutôt que jeter</h2>
        <p className="mt-3 max-w-3xl text-muted-foreground">
          Refaire une seule pièce, c&apos;est garder en service l&apos;objet entier au lieu d&apos;en racheter un neuf. La pièce est
          fabriquée à l&apos;unité, à la demande, sans stock, et imprimée en PLA d&apos;origine végétale. D&apos;autres matières sont
          possibles sur demande.
        </p>

        <h2 className="mt-12 text-2xl font-bold">Questions fréquentes</h2>
        <div className="mt-4 space-y-3">
          {FAQ_ITEMS.map(([q, r]) => (
            <details key={q} className="rounded-lg border bg-background p-4">
              <summary className="cursor-pointer font-semibold">{q}</summary>
              <p className="mt-2 text-sm text-muted-foreground">{r}</p>
            </details>
          ))}
        </div>

        <p className="mt-8 text-center text-sm text-muted-foreground">
          Besoin d&apos;un prototype, d&apos;une petite série ou d&apos;un objet sur mesure ? Voir notre page{" "}
          <Link href="/impression-3d-sur-mesure" className="underline hover:text-foreground">impression 3D sur mesure</Link>.
        </p>

        <div className="mt-10 rounded-2xl bg-primary p-8 text-center text-primary-foreground">
          <p className="text-2xl font-black">Décrivez-nous votre pièce cassée</p>
          <p className="mt-1 opacity-90">Joignez des photos avec une règle, les dimensions et la référence de l&apos;appareil, et indiquez si vous préférez l&apos;envoi ou le retrait à l&apos;atelier.</p>
          {emailOk ? (
            <>
              <a href={`mailto:${email}?subject=${sujet}`} className="mt-5 inline-block"><Button size="lg" variant="secondary" className="text-base">Demander un devis</Button></a>
              <p className="mt-3 text-sm opacity-90">{email}</p>
            </>
          ) : (
            <a href="/legal/mentions-legales" className="mt-5 inline-block"><Button size="lg" variant="secondary" className="text-base">Nous contacter</Button></a>
          )}
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}
