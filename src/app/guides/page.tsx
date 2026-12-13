import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site";
import { GUIDES } from "@/lib/guides";

export const metadata: Metadata = {
  title: "Guides : cartes de visite NFC, QR code et avis Google",
  description: "Nos guides pour bien choisir et bien utiliser votre carte de visite NFC ou QR code, et obtenir plus d'avis Google.",
  alternates: { canonical: "/guides" },
};

export default function Guides() {
  return (
    <main className="flex min-h-screen flex-col">
      <SiteHeader />
      <section className="mx-auto w-full max-w-3xl px-4 py-10">
        <h1 className="text-3xl font-black tracking-tight">Guides</h1>
        <div className="mt-6 space-y-3">
          {GUIDES.map((g) => (
            <Link key={g.slug} href={`/guides/${g.slug}`} className="block rounded-xl border p-5 hover:bg-accent">
              <p className="font-semibold">{g.titre}</p><p className="mt-1 text-sm text-muted-foreground">{g.description}</p>
            </Link>
          ))}
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}
