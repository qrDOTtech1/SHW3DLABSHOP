import type { Metadata } from "next";
import { Archivo, Bricolage_Grotesque, Inter } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";

const inter = Inter({ subsets: ["latin"], display: "swap" });
// polices de la vitrine, pour les pages publiques (globals.css, « .site-tete »)
const texte = Bricolage_Grotesque({ subsets: ["latin"], display: "swap", variable: "--police-texte", preload: false });
const affiche = Archivo({ subsets: ["latin"], display: "swap", axes: ["wdth"], variable: "--police-affiche", preload: false });

export const metadata: Metadata = {
  metadataBase: new URL((process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://shw3d.pro").replace(/\/$/, "")),
  title: { default: "Carte de visite NFC et QR fabriquée en France — SHW3D", template: "%s — SHW3D" },
  description:
    "Cartes de visite NFC et QR, porte-clés et présentoirs avis Google, fabriqués en France à votre nom. Votre client approche son téléphone : votre contact s'enregistre.",
  openGraph: { siteName: "SHW3D — Boutique officielle", locale: "fr_FR", type: "website", images: ["/nfc-photos/carte-mecanique-situation.jpg"] },
  twitter: { card: "summary_large_image" },
  icons: { icon: [{ url: "/brand/favicon.ico" }, { url: "/brand/shw-icone.svg", type: "image/svg+xml" }], apple: "/brand/apple-touch-icon.png" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <body className={`${inter.className} ${texte.variable} ${affiche.variable}`}>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
