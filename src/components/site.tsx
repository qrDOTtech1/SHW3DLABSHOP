import Link from "next/link";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { FabriqueEnFrance } from "@/components/fabrique-en-france";

/** Même menu que la vitrine (vitrine/sources/entete.html et pied.html). Liens simples (<a>) : la vitrine est servie hors de l'application. */
const BOUTIQUE = `/b/${process.env.SHOP_SLUG?.trim() || "shw-3dlab"}`;
const MENU = [[BOUTIQUE, "Boutique"], ["/solution", "Trouver ma solution"], ["/services", "Tous nos services"], ["/pourquoi-shw3d", "Pourquoi SHW3D"], ["/boutique/portail", "Mes commandes"]] as const;
const PIED = [[BOUTIQUE, "Boutique"], ["/cartes-nfc", "Carte de visite NFC"], ["/presentoir-avis-google", "Présentoir avis Google"], ["/bi-tag", "Carte Bi Tag"], ["/solution", "Trouver ma solution"], ["/services", "Tous nos services"],
  ["/reparation-piece-3d", "Réparation de pièce"], ["/impression-3d-sur-mesure", "Impression 3D sur mesure"], ["/creation-site", "Création de site"], ["/pourquoi-shw3d", "Pourquoi SHW3D"], ["/a-propos", "À propos"],
  ["/cadeau-personnalise-chanson", "Cadeau personnalisé"], ["/services#contact", "Nous écrire"], ["/guides", "Guides"], ["/outils/lien-qr-code-avis-google", "QR code avis Google gratuit"], ["/blog", "Blog"], ["/legal/cgv", "CGV"], ["/legal/mentions-legales", "Mentions légales"], ["/legal/confidentialite", "Confidentialité"]] as const;

/** En-tête commun des pages publiques. Sa présence donne à toute la page l'habillage de la vitrine (globals.css). */
export function SiteHeader({ bandeau }: { bandeau?: string | null }) {
  return (
    <header className="site-tete sticky top-0 z-30 border-b bg-background">
      <div className="flex min-h-[67px] items-center gap-3 px-[clamp(1.1rem,3.4vw,3rem)]">
        <a href="/" aria-label="SHW3D, accueil" className="mr-auto"><Logo size={30} /></a>
        <nav aria-label="Menu" className="hidden items-center gap-[clamp(.9rem,1.6vw,1.6rem)] min-[1181px]:flex">
          {MENU.map(([href, l]) => <a key={href} href={href} className="whitespace-nowrap py-2.5 font-medium decoration-2 underline-offset-[.35em] hover:underline">{l}</a>)}
        </nav>
        <ThemeToggle />
        <details className="site-menu relative min-[1181px]:hidden">
          <summary className="flex min-h-[44px] cursor-pointer list-none items-center rounded-full border border-foreground/35 px-[1.1rem] font-semibold">Menu</summary>
          <div className="absolute right-0 top-[3.3rem] min-w-[15rem] rounded-2xl border bg-background p-2 shadow-2xl">
            {[...MENU, ["/services#contact", "Nous écrire"] as const].map(([href, l]) => <a key={href} href={href} className="block rounded-xl px-4 py-3 font-semibold hover:bg-accent">{l}</a>)}
          </div>
        </details>
        <a href="/configurateur" className="site-bouton hidden sm:inline-flex">Créer ma carte</a>
      </div>
      {bandeau && <div className="bg-primary px-4 py-2 text-center font-semibold text-primary-foreground">{bandeau}</div>}
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-pied relative mt-auto">
      <div className="flex flex-wrap gap-x-7 gap-y-2.5 px-[clamp(1.1rem,3.4vw,3rem)] pb-9 pt-10">
        <p className="w-full font-semibold"><FabriqueEnFrance /> <span className="font-normal text-muted-foreground">à Vannes et dans le Val-de-Marne</span></p>
        {PIED.map(([href, l]) => href.startsWith("/legal") ? <Link key={href} href={href} className="underline underline-offset-4">{l}</Link> : <a key={href} href={href} className="underline underline-offset-4">{l}</a>)}
      </div>
    </footer>
  );
}
