import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site";
import { APropos } from "@/components/a-propos";
import { Comparatif } from "@/components/difference";
import { Button } from "@/components/ui";

export const metadata: Metadata = {
  title: "À propos de SHW3D : deux ateliers d'impression 3D en France",
  description: "SHW3D, une jeune entreprise avec deux ateliers, dans le Val-de-Marne et à Vannes : cartes de visite NFC imprimées en 3D, présentoirs d'avis et impression 3D sur mesure.",
  alternates: { canonical: "/a-propos" },
};

export default function PageAPropos() {
  return (
    <main className="flex min-h-screen flex-col">
      <SiteHeader />
      <div className="mx-auto w-full max-w-6xl px-4 py-10">
        <APropos titre="h1" photos />
        <div className="mt-16"><Comparatif titre="h2" /></div>
        <div className="mt-10 rounded-2xl bg-primary p-8 text-center text-primary-foreground">
          <p className="text-2xl font-black">Voyez la vôtre avant de commander</p>
          <p className="mt-1 opacity-90">Les photos de votre carte, sous tous les angles, en deux minutes.</p>
          <Link href="/boutique" className="mt-5 inline-block"><Button size="lg" variant="secondary" className="text-base">Créer ma carte</Button></Link>
        </div>
      </div>
      <SiteFooter />
    </main>
  );
}
