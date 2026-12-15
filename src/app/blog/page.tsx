import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site";
import { publies } from "@/lib/blog";

export const metadata: Metadata = {
  title: "Blog : cartes NFC, avis Google et clients fidèles",
  description: "Conseils concrets pour les artisans, commerçants et professions libérales : cartes NFC, QR code, avis Google.",
  alternates: { canonical: "/blog" },
};

export default function Blog() {
  const liste = publies();
  return (
    <main className="flex min-h-screen flex-col">
      <SiteHeader />
      <section className="mx-auto w-full max-w-3xl px-4 py-10">
        <h1 className="text-3xl font-black tracking-tight">Blog</h1>
        <div className="mt-6 space-y-3">
          {liste.length === 0 && <p className="text-muted-foreground">Les premiers articles arrivent bientôt.</p>}
          {liste.map((a) => (
            <Link key={a.slug} href={`/blog/${a.slug}`} className="block rounded-xl border p-5 hover:bg-accent">
              <p className="font-semibold">{a.titre}</p><p className="mt-1 text-sm text-muted-foreground">{a.description}</p>
            </Link>
          ))}
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}
