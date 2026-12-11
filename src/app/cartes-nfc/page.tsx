import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { METIERS } from "@/lib/metiers";

export const metadata: Metadata = {
  title: "Cartes de visite NFC par métier",
  description: "Cartes de visite NFC et QR pensées pour chaque métier : coiffeurs, garages, avocats, agents immobiliers, restaurants, artisans… Fabriquées en France.",
  alternates: { canonical: "/cartes-nfc" },
};

export default function Metiers() {
  return (
    <main className="min-h-screen">
      <header className="border-b"><div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link href="/"><Logo size={28} tagline /></Link>
        <Link href="/boutique" className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Créer ma carte</Link>
      </div></header>
      <section className="mx-auto max-w-6xl px-4 py-10">
        <h1 className="text-3xl font-black tracking-tight">Cartes de visite NFC par métier</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">Chaque modèle part d&apos;un design pensé pour votre activité. Vous changez ensuite le texte, la police, les couleurs et le logo.</p>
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
    </main>
  );
}
