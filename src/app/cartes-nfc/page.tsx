import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site";
import { METIERS } from "@/lib/metiers";

export const metadata: Metadata = {
  title: "Carte de visite originale en relief, NFC ou QR",
  description: "Une carte de visite originale, imprimée en 3D avec un vrai relief, à votre nom et à vos couleurs. Puce NFC ou QR code, modèles par métier. Fabriquée en France.",
  alternates: { canonical: "/cartes-nfc" },
};

export default function Metiers() {
  return (
    <main className="flex min-h-screen flex-col">
      <SiteHeader />
      <section className="mx-auto max-w-6xl px-4 py-10">
        <h1 className="text-3xl font-black tracking-tight">Une carte de visite originale, en vrai relief</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">Chaque modèle part d&apos;un design pensé pour votre activité. Vous changez ensuite le texte, la police, les couleurs et le logo.</p>
        <p className="mt-3 text-sm">Pour le comptoir : <Link href="/presentoir-avis-google" className="font-medium text-primary hover:underline">le présentoir avis Google NFC →</Link></p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {METIERS.map((m) => (
            <Link key={m.slug} href={`/cartes-nfc/${m.slug}`} className="overflow-hidden rounded-lg border transition hover:shadow-md">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/nfc-photos/carte-${m.modele}-trois_quarts.jpg`} alt={m.titre} loading="lazy" className="aspect-[4/3] w-full bg-white object-cover" />
              <p className="p-3 font-semibold">{m.nom}</p>
            </Link>
          ))}
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}
