import Link from "next/link";
import { Button } from "@/components/ui";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { FabriqueEnFrance } from "@/components/fabrique-en-france";

const MENU = [[`/b/${process.env.SHOP_SLUG?.trim() || "shw-3dlab"}`, "Gamme"], ["/presentoir-avis-google", "Présentoir avis"], ["/bi-tag", "Bi Tag"], ["/cartes-nfc", "Métiers"], ["/pourquoi-shw3d", "Pourquoi SHW3D"]] as const;

/** En-tête commun du site (accueil, pages Bi Tag, Pourquoi, Métiers). */
export function SiteHeader({ bandeau }: { bandeau?: string | null }) {
  return (
    <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4">
        <Link href="/"><Logo size={30} tagline /></Link>
        <nav className="flex items-center gap-4">
          {MENU.map(([href, l]) => (
            <Link key={href} href={href} className="hidden text-sm text-muted-foreground hover:text-foreground md:block">{l}</Link>
          ))}
          <Link href="/boutique/portail" className="hidden text-sm text-muted-foreground hover:text-foreground lg:block">Mes commandes</Link>
          <Link href={MENU[0][0]}><Button size="sm">Créer ma carte</Button></Link>
          <ThemeToggle />
        </nav>
      </div>
      <nav className="flex justify-center gap-4 border-t py-2 text-xs text-muted-foreground md:hidden">
        {MENU.map(([href, l]) => <Link key={href} href={href}>{l}</Link>)}
      </nav>
      {bandeau && <div className="bg-primary py-1.5 text-center text-xs font-semibold text-primary-foreground">{bandeau}</div>}
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 text-sm sm:grid-cols-3">
        <div>
          <Logo size={26} tagline />
          <p className="mt-2 text-xs text-muted-foreground"><FabriqueEnFrance /></p>
        </div>
        <div className="flex flex-col gap-1.5 text-muted-foreground">
          {MENU.map(([href, l]) => <Link key={href} href={href} className="hover:text-foreground">{l}</Link>)}
          <Link href="/guides" className="hover:text-foreground">Guides</Link>
          <Link href="/outils/lien-qr-code-avis-google" className="hover:text-foreground">QR code avis Google gratuit</Link>
          <Link href="/blog" className="hover:text-foreground">Blog</Link>
          <Link href="/impression-3d-sur-mesure" className="hover:text-foreground">Impression 3D sur mesure</Link>
          <Link href="/reparation-piece-3d" className="hover:text-foreground">Réparation 3D</Link>
          <Link href="/a-propos" className="hover:text-foreground">À propos</Link>
          <Link href="/boutique/portail" className="hover:text-foreground">Mes commandes</Link>
        </div>
        <div className="flex flex-col gap-1.5 text-muted-foreground">
          <Link href="/legal/cgv" className="hover:text-foreground">CGV</Link>
          <Link href="/legal/mentions-legales" className="hover:text-foreground">Mentions légales</Link>
          <Link href="/legal/confidentialite" className="hover:text-foreground">Confidentialité</Link>
        </div>
      </div>
    </footer>
  );
}
