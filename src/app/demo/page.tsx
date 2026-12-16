import type { Metadata } from "next";
import { headers } from "next/headers";
import QRCode from "qrcode";
import { appUrl } from "@/lib/stripe";
import { CarteContact } from "@/components/carte-contact";
import { DEMO } from "@/lib/demo";
import { VideoDemo } from "@/components/video-demo";
import { imagesCarte, langueVisiteur } from "@/lib/contact";

export const metadata: Metadata = { title: "Démo : la carte de contact SHW3D", robots: { index: false } };

export default async function Demo() {
  const pageUrl = appUrl("/demo");
  const qrSvg = await QRCode.toString(pageUrl, { type: "svg", margin: 0 }).catch(() => undefined);
  const langue = langueVisiteur((await headers()).get("accept-language"));
  return (
    <main className="mx-auto min-h-screen max-w-md">
      <h1 className="sr-only">Démonstration d'une carte de contact SHW3D</h1>
      <div className="bg-primary px-4 py-2 text-center text-xs font-semibold text-primary-foreground">
        Démo SHW3D · <a href="/boutique" className="underline">Créer la mienne</a>
      </div>
      <div className="p-3"><VideoDemo /></div>
      <CarteContact p={DEMO} vcfHref="/demo/vcf" couvertureSrc={imagesCarte("demo", DEMO).couvertureSrc}
        qrSvg={qrSvg} pageUrl={pageUrl} langue={langue} />
    </main>
  );
}
