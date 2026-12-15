import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { SiteFooter, SiteHeader } from "@/components/site";
import { Bandeau } from "@/components/confiance";
import { Button } from "@/components/ui";
import { FORMAT_CODE, MINIMUM, REMISE } from "@/lib/parrainage";
import { formatEuros } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "10 € offerts sur votre première carte", robots: { index: false } };

/** Lien de parrainage partage par un client : explique l'offre, montre qui recommande (prenom + nom de sa carte). */
export default async function PageParrainage({ params }: { params: Promise<{ code: string }> }) {
  const code = (await params).code.toUpperCase();
  const parrain = FORMAT_CODE.test(code) ? await db.customer.findFirst({ where: { codeParrain: code },
    select: { fullName: true, bookings: { orderBy: { createdAt: "desc" }, take: 1, select: { configJson: true } } } }).catch(() => null) : null;
  const carte = (parrain?.bookings[0]?.configJson as { _config?: { nom?: string } } | null)?._config?.nom;
  const qui = parrain ? [parrain.fullName.split(/\s+/)[0], carte && carte !== parrain.fullName ? carte : null].filter(Boolean).join(", ") : null;
  return (
    <main className="flex min-h-screen flex-col">
      <SiteHeader />
      <section className="mx-auto w-full max-w-2xl px-4 py-12 text-center">
        {qui ? (
          <>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">Recommandé par {qui}</p>
            <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">{formatEuros(REMISE)} offerts sur votre première carte</h1>
            <p className="mt-3 text-lg text-muted-foreground">
              Une carte de visite NFC en relief, fabriquée en France à votre nom. Le code <b className="text-foreground">{code}</b> est déjà
              saisi : la remise s&apos;applique dès {formatEuros(MINIMUM)} de commande.
            </p>
            <div className="flex justify-center"><Bandeau /></div>
            <Link href={`/boutique?parrain=${code}`} className="mt-8 inline-block"><Button size="lg" className="text-base">Créer ma carte avec ce code</Button></Link>
            <p className="mt-3 text-sm"><Link href="/demo" className="underline">Voir une carte de démonstration</Link></p>
          </>
        ) : (
          <>
            <h1 className="text-2xl font-bold">Ce code de parrainage n&apos;existe pas</h1>
            <p className="mt-2 text-muted-foreground">Vérifiez le lien reçu, ou découvrez nos cartes directement.</p>
            <Link href="/boutique" className="mt-6 inline-block"><Button>Voir la gamme</Button></Link>
          </>
        )}
      </section>
      <SiteFooter />
    </main>
  );
}
