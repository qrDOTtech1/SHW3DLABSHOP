import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/site";
import { CONTENUS } from "@/lib/demo-site/metiers";
import { GABARITS } from "@/lib/demo-site/rendu";

export const metadata: Metadata = {
  title: "Dix exemples de sites pour les métiers",
  description: "Des sites qui montrent le métier en action : serrurerie, plomberie, électricité, couverture, garage et plus.",
  robots: { index: false, follow: true },
};

export default function ExemplesSites() {
  return (
    <main className="flex min-h-screen flex-col">
      <SiteHeader />
      <section className="mx-auto w-full max-w-6xl px-4 py-12">
        <h1 className="max-w-3xl text-4xl font-black sm:text-5xl">Un site qui montre le métier en action</h1>
        <p className="mt-4 max-w-2xl text-lg text-muted-foreground">Dix métiers, dix scènes à faire défiler. Les entreprises sont inventées, les gestes sont vrais. <a href="/creation-site" className="underline">Voir l&apos;offre et le prix</a></p>
        <ul className="mt-10 border-t">
          {Object.entries(CONTENUS).map(([cle, { nom }]) => (
            <li key={cle} className="border-b">
              {/* Page autonome, servie hors de l'application : lien classique */}
              <a href={`/exemples-sites/${cle}`} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-5 hover:text-primary">
                <span className="text-2xl font-black sm:text-3xl">{nom}</span>
                <span className="text-muted-foreground">{GABARITS[cle].titre.replace(/&nbsp;/g, " ")}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
      <SiteFooter />
    </main>
  );
}
