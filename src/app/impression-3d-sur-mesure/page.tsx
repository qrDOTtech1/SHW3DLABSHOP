import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/site";
import Link from "next/link";
import { Button } from "@/components/ui";
import { jsonLd, SITE } from "@/lib/seo";
import { legal } from "@/lib/legal";

export const dynamic = "force-dynamic";   // l'email de contact vient des variables d'environnement (legal())

const DESCRIPTION = "Impression 3D sur mesure à Vannes (56) et dans le Val-de-Marne (94) : prototype, petite série, support ou objet unique, pour particuliers et professionnels.";

export const metadata: Metadata = {
  title: { absolute: "Impression 3D à Vannes et en Val-de-Marne | SHW3D" },
  description: DESCRIPTION,
  alternates: { canonical: "/impression-3d-sur-mesure" },
  openGraph: { title: "Impression 3D sur mesure, à Vannes et en Val-de-Marne", description: DESCRIPTION },
};

const CE_QUE = [
  ["Pièces de rechange", "Un clip cassé, un bouton perdu, une pièce introuvable : nous la refaisons à partir d'une photo, de cotes ou d'un fichier 3D."],
  ["Prototypes", "Pour tester une idée en main avant de lancer une fabrication."],
  ["Petites séries", "Quelques pièces identiques, fabriquées à la demande."],
  ["Objets sur mesure", "Supports, rangements, accessoires, cadeaux : à vos dimensions."],
] as const;

const ETAPES = [
  ["Envoyez votre demande", "Une photo avec les dimensions, ou un fichier 3D, par email."],
  ["Réponse honnête", "Nous vous disons franchement si c'est faisable, et à quel prix."],
  ["Impression et remise", "Nous imprimons la pièce, puis l'expédions ou vous la remettez à l'atelier."],
] as const;

export default function ImpressionSurMesure() {
  const email = legal().email;
  const emailOk = /^\S+@\S+\.\S+$/.test(email);
  const sujet = encodeURIComponent("Demande d'impression 3D sur mesure");
  const service = {
    "@context": "https://schema.org", "@type": "Service", name: "Impression 3D sur mesure",
    serviceType: "Impression 3D", description: DESCRIPTION, url: `${SITE}/impression-3d-sur-mesure`,
    provider: { "@id": `${SITE}/#organisation` }, areaServed: { "@type": "Country", name: "France" },
  };
  return (
    <main className="flex min-h-screen flex-col">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(service)} />
      <SiteHeader />
      <section className="mx-auto w-full max-w-6xl px-4 py-10">
        <h1 className="text-4xl font-black tracking-tight sm:text-5xl">Impression 3D sur mesure, à Vannes et en Val-de-Marne</h1>
        <p className="mt-4 max-w-3xl text-lg text-muted-foreground">
          Vous avez une idée, un croquis ou un fichier 3D ? Nous l&apos;imprimons à l&apos;unité ou en petite série, pour les
          particuliers comme pour les professionnels, dans nos deux ateliers : à Vannes (56) et dans le Val-de-Marne (94).
        </p>

        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {CE_QUE.map(([t, d]) => (
            <div key={t} className="rounded-lg border bg-background p-4">
              <p className="font-semibold">{t}</p>
              <p className="mt-1 text-sm text-muted-foreground">{d}</p>
            </div>
          ))}
        </div>

        <p className="mt-6 text-sm text-muted-foreground">
          Une pièce cassée à remplacer ? Voir notre page dédiée :{" "}
          <Link href="/reparation-piece-3d" className="font-semibold underline hover:text-foreground">réparation par impression 3D</Link>.
        </p>

        <h2 className="mt-12 text-xl font-bold">Deux ateliers, un envoi partout en France</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border bg-background p-5">
            <h3 className="font-semibold">Impression 3D à Vannes, dans le Morbihan</h3>
            <p className="mt-1 text-sm text-muted-foreground">L&apos;atelier de Hugo. Si vous êtes à Vannes ou autour du golfe, vous pouvez demander le retrait à l&apos;atelier plutôt que l&apos;envoi.</p>
          </div>
          <div className="rounded-lg border bg-background p-5">
            <h3 className="font-semibold">Impression 3D dans le Val-de-Marne, près de Paris</h3>
            <p className="mt-1 text-sm text-muted-foreground">L&apos;atelier de Steven, à l&apos;est de Paris. Si vous habitez ou travaillez à côté, le retrait à l&apos;atelier est possible aussi.</p>
          </div>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">Ailleurs en France, nous vous envoyons la pièce. Écrivez-nous toujours avant de vous déplacer.</p>

        <h2 className="mt-12 text-center text-xl font-bold">Comment ça marche</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {ETAPES.map(([t, d], i) => (
            <div key={t} className="rounded-lg border bg-background p-4 text-center">
              <p className="mx-auto flex h-8 w-8 items-center justify-center rounded-full bg-primary font-bold text-primary-foreground">{i + 1}</p>
              <p className="mt-2 font-semibold">{t}</p>
              <p className="text-sm text-muted-foreground">{d}</p>
            </div>
          ))}
        </div>

        <p className="mt-8 text-center text-sm text-muted-foreground">
          Nos objets sont imprimés en PLA d&apos;origine végétale. Pour une autre matière, précisez-le dans votre demande.
        </p>

        <div className="mt-10 rounded-2xl bg-primary p-8 text-center text-primary-foreground">
          <p className="text-2xl font-black">Décrivez-nous votre pièce</p>
          <p className="mt-1 opacity-90">Joignez une photo avec les dimensions, ou votre fichier 3D, et indiquez si vous préférez l&apos;envoi ou le retrait à l&apos;atelier.</p>
          {emailOk ? (
            <>
              <a href={`mailto:${email}?subject=${sujet}`} className="mt-5 inline-block"><Button size="lg" variant="secondary" className="text-base">Envoyer ma demande</Button></a>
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
