import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";

const inter = Inter({ subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: "SHW3D — Boutique officielle",
  description:
    "Boutique en ligne : cartes NFC, porte-clés, marque-pages et pièces imprimées en 3D sur mesure. Fabriqué en France.",
  icons: { icon: [{ url: "/brand/favicon.ico" }, { url: "/brand/shw-icone.svg", type: "image/svg+xml" }], apple: "/brand/apple-touch-icon.png" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <body className={inter.className}>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
