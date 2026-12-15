import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site";
import { Comparatif } from "@/components/difference";
import { Confiance } from "@/components/confiance";
import { Button } from "@/components/ui";
import { APropos } from "@/components/a-propos";

export const metadata: Metadata = {
  title: "Pourquoi SHW3D : carte NFC en relief contre carte PVC, et qui nous sommes",
  description: "Carte NFC en relief fabriquée en France contre carte PVC imprimée : matière, design, couleurs, fabrication, liens et page de contact comparés.",
  alternates: { canonical: "/pourquoi-shw3d" },
};

export default function Pourquoi() {
  return (
    <main className="flex min-h-screen flex-col">
      <SiteHeader />
      <section className="mx-auto w-full max-w-6xl px-4 py-10">
        <Comparatif />
        <APropos />
        <Confiance />
        <div className="mt-10 rounded-2xl bg-primary p-8 text-center text-primary-foreground">
          <p className="text-2xl font-black">Voyez la vôtre avant de commander</p>
          <p className="mt-1 opacity-90">Les photos de votre carte, sous tous les angles, en deux minutes.</p>
          <Link href="/boutique" className="mt-5 inline-block"><Button size="lg" variant="secondary" className="text-base">Créer ma carte</Button></Link>
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}
