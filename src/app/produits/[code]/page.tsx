import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { SiteFooter, SiteHeader } from "@/components/site";
import { Bandeau } from "@/components/confiance";
import { Button } from "@/components/ui";
import { objetOf, productImage } from "@/lib/nfc-catalog";
import { jsonLd, livraison, RETOURS, SHOP_SLUG, SITE } from "@/lib/seo";
import { formatEuros } from "@/lib/utils";
import { VideoDemo } from "@/components/video-demo";

const walletActif = () => Boolean(process.env.GOOGLE_WALLET_ISSUER_ID?.trim() && process.env.GOOGLE_WALLET_SA_JSON?.trim());

export const dynamic = "force-dynamic";   // compteur de l'offre a jour

async function produit(code: string) {
  if (!/^[a-z0-9-]{2,40}$/.test(code)) return null;
  return db.service.findFirst({
    where: { code, isActive: true, business: { slug: SHOP_SLUG } },
    select: { id: true, code: true, name: true, description: true, priceCents: true, compareAtCents: true, category: true,
      imageUrl: true, withNfc: true, biTag: true, outil: true, sansAbonnement: true, contactMoisInclus: true,
      contactAbonnementCents: true, durationMinutes: true, logoClient: true, optionBraille: true, optionLed: true },
  }).catch(() => null);
}

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const p = await produit((await params).code);
  if (!p) return {};
  const desc = `${p.name} à ${formatEuros(p.priceCents)}${p.sansAbonnement ? ", sans abonnement" : ""} : ${p.description ?? ""}`.slice(0, 158);
  const img = productImage(p.category, p.imageUrl, p.code) ?? undefined;
  return { title: `${p.name} — ${formatEuros(p.priceCents)}`, description: desc, alternates: { canonical: `/produits/${p.code}` },
    ...(p.code?.startsWith("offre-") ? { robots: { index: false, follow: false } } : {}),
    openGraph: { title: p.name, description: desc, images: img ? [img] : [] } };
}

export default async function PageProduit({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ ville?: string }> }) {
  const p = await produit((await params).code);
  if (!p) notFound();
  const ville = ((await searchParams).ville ?? "").trim().slice(0, 60);
  // offre de lancement : vrai compteur = commandes confirmees de l'offre livrees dans cette ville
  const places = p.code?.startsWith("offre-") && ville ? Math.max(0, 10 - await db.booking.count({ where: { serviceId: p.id,
    status: { in: ["confirmed", "completed"] }, shippingAddress: { contains: ville, mode: "insensitive" } } }).catch(() => 0)) : null;
  const img = productImage(p.category, p.imageUrl, p.code);
  const objet = objetOf(p.category);
  const jours = Math.max(1, Math.round(p.durationMinutes / 1440));
  const points = [
    p.biTag ? "Deux puces NFC : un lien par face (contact au recto, avis au verso)" : p.withNfc ? "Puce NFC intégrée et programmée : on approche le téléphone, on touche la notification" : "QR code imprimé : se scanne avec l'appareil photo",
    p.logoClient && "Votre logo en relief",
    p.category === "souvenir" ? "Quatre modèles au choix : notre chanson, mariage, naissance, voyage" : null,
    p.category === "souvenir" ? "Vos textes, la police et deux couleurs au choix (plus de 70 teintes)" : "Textes, police, couleurs et finitions au choix (plus de 70 teintes)",
    p.category === "souvenir" ? "Lien modifiable depuis votre espace client, sans abonnement" :
    p.category === "presentoir" ? "Votre lien personnalisé (avis Google, Instagram, prise de rendez-vous ou Wi-Fi), réglé à la commande : il fonctionne à vie, sans abonnement"
      : p.contactMoisInclus && p.contactMoisInclus >= 600 ? "Carte de contact numérique livrée avec l'objet, modifiable à vie"
      : p.contactMoisInclus ? `Carte de contact numérique livrée avec l'objet, modifiable ${p.contactMoisInclus} mois inclus${p.contactAbonnementCents ? `, puis ${formatEuros(p.contactAbonnementCents)}/mois sans engagement` : ""}` : "Carte de contact numérique livrée avec l'objet, réglée à la commande, sans abonnement",
    // Google Wallet : annoncé seulement quand il est réellement branché (variables posées par Steven sur Railway)
    p.category === "souvenir" && "Le contenu reste chez le service que vous choisissez : s'il y est supprimé, il ne s'ouvre plus",
    walletActif() && p.category !== "presentoir" && p.category !== "souvenir" && "Livrée avec sa version Google Wallet, prête à partager en deux gestes",
    p.optionBraille && "Nom en braille offert, sur demande",
    p.optionLed && "Option puce lumineuse",
    `Fabriqué en France à la commande, expédié sous ~${jours} jours`,
  ].filter(Boolean) as string[];
  const schema = {
    "@context": "https://schema.org", "@type": "Product", name: p.name, sku: p.code, description: p.description ?? p.name,
    brand: { "@type": "Brand", name: "SHW3D" }, countryOfOrigin: "FR", ...(img ? { image: [SITE + img] } : {}),
    offers: { "@type": "Offer", price: (p.priceCents / 100).toFixed(2), priceCurrency: "EUR", availability: "https://schema.org/InStock",
      url: `${SITE}/produits/${p.code}`, seller: { "@type": "Organization", name: "SHW3D" },
      hasMerchantReturnPolicy: RETOURS, shippingDetails: livraison(jours) },
  };
  const fil = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: "Accueil", item: SITE },
    { "@type": "ListItem", position: 2, name: "La gamme", item: `${SITE}/b/${SHOP_SLUG}` },
    { "@type": "ListItem", position: 3, name: p.name, item: `${SITE}/produits/${p.code}` } ] };
  return (
    <main className="flex min-h-screen flex-col">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(schema)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(fil)} />
      <SiteHeader />
      <section className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-10 lg:grid-cols-2">
        <div className="space-y-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {img && <img src={img} alt={p.name} className="w-full rounded-xl border bg-white" />}
          <VideoDemo />
        </div>
        <div>
          <nav className="text-xs text-muted-foreground"><Link href={`/b/${SHOP_SLUG}`} className="hover:underline">La gamme</Link> › {p.name}</nav>
          <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">{p.name}</h1>
          <p className="mt-3 flex items-baseline gap-3">
            <span className="text-3xl font-bold">{formatEuros(p.priceCents)}</span>
            {p.compareAtCents && p.compareAtCents > p.priceCents && <span className="text-muted-foreground line-through">{formatEuros(p.compareAtCents)}</span>}
            {p.sansAbonnement && <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-bold text-white">Sans abonnement</span>}
          </p>
          {p.description && <p className="mt-4 text-lg text-muted-foreground">{p.description}</p>}
          {places !== null && (
            <p className={`mt-3 inline-block rounded-full px-3 py-1 text-sm font-semibold ${places > 0 ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}>
              {places > 0 ? `Offre encore disponible à ${ville}` : `Offre complète à ${ville}`}
            </p>
          )}
          <ul className="mt-5 space-y-2 text-sm">
            {points.map((x) => <li key={x} className="flex gap-2"><span className="text-primary">✓</span>{x}</li>)}
          </ul>
          <div className="[&>div]:justify-start"><Bandeau /></div>
          <Link href={`/b/${SHOP_SLUG}?p=${p.id}&ouvrir=1`} className="mt-6 inline-block"><Button size="lg" className="text-base">
            {objet || p.category === "pack" ? "Personnaliser le mien" : "Commander"}</Button></Link>
          <p className="mt-2 text-xs text-muted-foreground">Vous voyez les photos de votre objet sous tous les angles avant de payer.</p>
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}
