import type { Metadata } from "next";
import { CarteContact } from "@/components/carte-contact";
import { DEMO } from "@/lib/demo";

export const metadata: Metadata = { title: "Démo : la carte de contact SHW3D", robots: { index: false } };

export default function Demo() {
  return (
    <main className="mx-auto min-h-screen max-w-md">
      <div className="bg-primary px-4 py-2 text-center text-xs font-semibold text-primary-foreground">
        Démo SHW3D · <a href="/boutique" className="underline">Créer la mienne</a>
      </div>
      <CarteContact p={DEMO} vcfHref="/demo/vcf" couvertureSrc="/nfc-photos/carte-coiffure-situation.jpg" />
    </main>
  );
}
