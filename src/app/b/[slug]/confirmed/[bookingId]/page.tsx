import type { Metadata } from "next";
import type { CSSProperties, ReactNode } from "react";
import { Bricolage_Grotesque } from "next/font/google";
import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { attendPaiement, essaiDe, etatSeance } from "@/lib/essai-commande";
import { cleSouvenir, couleurs, lignesImprimees, nfcConfigSchema, objetOf, productImage, SOUVENIRS, type NfcConfig } from "@/lib/nfc-catalog";
import { SHOP_SLUG } from "@/lib/seo";
import { paiementEnLigne } from "@/lib/stripe";
import { formatEuros } from "@/lib/utils";
import { allumes } from "@/lib/vitrine/etat";
import { cleEssai, COOKIE_ESSAI, lienCreer } from "@/lib/vitrine/routes";
import { reprendrePaiement } from "./actions";
import { Payer, Photo, Rangement, Theme } from "./vivant";
import s from "./confirmed.module.css";

const ecriture = Bricolage_Grotesque({ subsets: ["latin"], display: "swap" });
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Votre commande", robots: { index: false, follow: false }, referrer: "same-origin" };   // l'adresse de la commande est secrète ; « no-referrer » ferait refuser le formulaire (Origin: null)

type Vue = "payee" | "remise" | "apayer" | "verif" | "annulee";
const telephone = (t: string) => /^[+\d][\d .\-()]{7,}$/.test(t);
/** « ge…@exemple.fr » : assez pour repérer une faute de frappe, sans donner l'adresse à qui verrait la page. */
const masquer = (e: string) => e.replace(/^(.{1,2})[^@]*/, "$1…");
/** Premier lien lisible : « instagram.com/atelier ». */
const lisible = (u: string) => u.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "").slice(0, 60);

/** Ce qui est imprimé, avec les mots du client. */
function lignesSimples(c: NfcConfig, quantite: number): [string, string][] {
  const n = lignesImprimees(c), l: [string, string][] = [], textes = [c.nom, n >= 2 ? c.ligne2 : "", n >= 3 ? c.ligne3 : ""];
  if (c.objet === "souvenir") SOUVENIRS[cleSouvenir(c.modele)].champs.forEach((t, i) => textes[i] && l.push([t, textes[i]]));
  else {
    if (c.noms.length && quantite > 1) l.push([c.noms.length > 1 ? "Noms" : "Nom", [...c.noms, ...(quantite > c.noms.length ? [`${c.nom} sur ${quantite - c.noms.length > 1 ? `les ${quantite - c.noms.length} autres` : "la dernière"}`] : [])].join(", ")]);
    else l.push(["Nom", c.nom]);
    if (textes[1]) l.push([c.objet === "presentoir" ? "Phrase" : telephone(textes[1]) ? "Numéro" : "Métier", textes[1]]);
    if (textes[2]) l.push([telephone(textes[2]) ? "Numéro" : "Ligne du bas", textes[2]]);
  }
  if (c.logoId) l.push(["Logo", "Le vôtre, envoyé avec la commande"]);
  const { fond, accent } = couleurs(c);
  l.push([c.unicolore ? "Couleur" : "Couleurs", c.unicolore || fond.id === accent.id ? fond.nom : `${fond.nom} et ${accent.nom.toLowerCase()}`]);
  return l;
}

export default async function ConfirmedPage({ params, searchParams }: {
  params: Promise<{ slug: string; bookingId: string }>;
  searchParams: Promise<{ paid?: string; souci?: string; deja?: string }>;
}) {
  const { slug, bookingId } = await params;
  const { paid, souci, deja } = await searchParams;

  const business = await db.business.findFirst({ where: { slug }, select: { id: true, name: true, address: true, cancellationPolicy: true, stripeConnected: true, stripeAccountId: true } });
  if (!business) notFound();

  const booking = await db.booking.findFirst({
    where: { id: bookingId, businessId: business.id },
    include: { service: true, customer: true, bookingAddons: true, payments: { where: { stripeCheckoutSessionId: { not: null }, status: { in: ["pending", "succeeded"] } }, orderBy: { createdAt: "desc" } } },
  });
  if (!booking) notFound();

  const brut = booking.configJson as Record<string, unknown> | null, hash = typeof brut?._renderHash === "string" ? brut._renderHash : null;
  const [settings, rendu, dos, liens, emails, allume] = await Promise.all([
    db.businessSettings.findUnique({ where: { businessId: business.id }, select: { timezone: true, confirmationMessage: true } }),
    hash ? db.nfcRender.findUnique({ where: { hash }, select: { status: true, attempts: true } }) : null,
    hash ? db.nfcRender.count({ where: { hash, NOT: { photoDos: null } } }) : 0,
    db.shortLink.findMany({ where: { bookingId: booking.id }, orderBy: { createdAt: "asc" }, select: { mode: true, url: true } }),
    db.emailLog.findMany({ where: { bookingId: booking.id, type: { in: ["payment_confirmation", "booking_confirmation"] } }, select: { status: true } }),
    cookies().then(async (c) => allumes(c.get(COOKIE_ESSAI)?.value === await cleEssai().catch(() => null))).catch(() => () => false),
  ]);

  // paiement : la base d'abord ; si elle attend encore, Stripe le sait peut-être déjà (sa confirmation arrive parfois après le client)
  let vue: Vue = booking.status === "cancelled" ? "annulee" : booking.depositPaid ? "payee" : attendPaiement(booking) ? "apayer" : "remise";
  if (vue === "apayer" || (vue === "remise" && booking.depositAmountCents > 0)) {      // commencée par l'atelier sans paiement : le client a pu payer depuis
    try { for (const p of booking.payments) if ((await etatSeance(p.stripeCheckoutSessionId!, business)).etat === "payee") { vue = "payee"; break; } }
    catch { if (paid === "1") vue = "verif"; }
  }

  const analyse = nfcConfigSchema.safeParse(brut ? { ...brut, ...((brut._config as object) ?? {}) } : null), cfg = analyse.success ? analyse.data : null;
  const teinte = cfg ? couleurs(cfg).fond.hex : "#6d1f2c", boutique = `/b/${slug}`, code = booking.service.code;
  const dessin = slug === SHOP_SLUG && code && allume(code) ? lienCreer(code) : `${boutique}?p=${booking.serviceId}`, configurable = Boolean(objetOf(booking.service.category)) || booking.service.category === "pack";
  const prete = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: settings?.timezone ?? "Europe/Paris" }).format(booking.endsAt);
  const envoi = booking.deliveryMethod === "ship", fr = booking.shippingAddress?.match(/\b(\d{5})\s+([^,\n]+)/), ville = [booking.adresseCp ?? fr?.[1], booking.adresseVille ?? fr?.[2]].filter(Boolean).join(" ");
  const total = formatEuros(booking.totalPriceCents), email = booking.customer.email ? masquer(booking.customer.email) : "";
  // un email n'est annoncé que s'il est vraiment parti, ou s'il part dès que Stripe nous prévient
  const parti = emails.some((e) => !/^(failed|skipped)/.test(e.status)), vaPartir = vue === "payee" && !emails.length && Boolean(process.env.RESEND_API_KEY) && Date.now() - booking.createdAt.getTime() < 25 * 3600_000;
  const photo = !cfg ? productImage(booking.service.category, booking.service.imageUrl, code) : null, definitif = vue === "payee" || vue === "remise", cle = essaiDe(brut)?.cle;
  const faite = booking.status === "completed" || booking.status === "no_show";

  const lignes: [string, ReactNode][] = [
    ["Votre objet", booking.service.name], ...(cfg ? lignesSimples(cfg, booking.quantity) : booking.personalization ? [["Votre demande", booking.personalization] as [string, string]] : []),
    ...liens.slice(0, 2).map((l, i): [string, string] => [liens.length > 1 ? (i ? "Au dos, le téléphone ouvre" : "Devant, le téléphone ouvre") : "Le téléphone ouvre", l.mode === "carte" ? "Votre page de contact" : lisible(l.url)]),
    ["Quantité", String(booking.quantity)], ...(booking.bookingAddons.length ? [["En plus", booking.bookingAddons.map((a) => a.name).join(", ")] as [string, string]] : []),
    ...(booking.giftLabel ? [["Offert", booking.giftLabel] as [string, string]] : []),
    [envoi ? "Livraison" : "Retrait", envoi ? `${booking.customer.fullName}${ville ? `, ${ville}` : ", à l'adresse que vous avez donnée"}` : `À l'atelier${business.address ? `, ${business.address}` : ""}`],
    ...(booking.offerDiscountCents > 0 ? [[booking.offerLabel || "Remise", `− ${formatEuros(booking.offerDiscountCents)}`] as [string, string]] : []),
    ...(booking.discountCents > 0 ? [["Votre code", `− ${formatEuros(booking.discountCents)}`] as [string, string]] : []),
    ...(booking.avoirUtiliseCents > 0 ? [["Votre avoir", `− ${formatEuros(booking.avoirUtiliseCents)}`] as [string, string]] : []),
  ];
  const suite: [string, string][] = [
    ["Votre commande est enregistrée", "Vous n'avez rien d'autre à faire."],
    ["Nous la fabriquons en France", faite ? "C'est fait." : `Elle devrait être prête vers le ${prete}.`],
    envoi ? ["Nous vous l'envoyons", booking.trackingNumber ? `Numéro de suivi du colis : ${booking.trackingNumber}` : "Un email vous prévient quand elle part."] : ["Vous venez la chercher", "Un email vous prévient quand elle est prête."],
  ];

  return (
    <div className={`${s.page} ${ecriture.className}`} style={{ "--teinte": teinte } as CSSProperties}>
      {definitif && cle && <Rangement cle={cle} />}
      <header className={s.barre}>
        {/* eslint-disable @next/next/no-img-element */}
        <a className={s.logo} href="/" aria-label="SHW3D, accueil"><img className={s.nuit} src="/brand/shw3d-sombre.svg" alt="" width={118} height={21} /><img className={s.jour} src="/brand/shw3d.svg" alt="" width={118} height={21} /></a>
        <a href="/services#contact-carte">Besoin d&apos;aide&nbsp;? Écrivez-nous</a>
        <Theme />
      </header>
      <main className={s.corps}>
        <section className={s.scene} aria-label="Votre objet">
          {cfg && hash ? <Photo hash={hash} nom={cfg.nom} pret={rendu?.status === "done"} rate={!rendu || (rendu.status === "failed" && rendu.attempts >= 3)} dos={dos > 0} />
            : photo ? <div className={s.photo}><img src={photo} alt={booking.service.name} width={1200} height={900} /><p className={s.legende}>Photo du produit : votre texte n&apos;y figure pas.</p></div>
            : <div className={s.attente}><b>{booking.service.name}</b><span>Votre demande est bien enregistrée.</span></div>}
          {/* eslint-enable @next/next/no-img-element */}
        </section>
        <div className={s.texte}>
          {vue === "apayer" ? <>
            <h1>Votre commande n&apos;est pas encore payée</h1>
            <p className={s.chapo}>Rien n&apos;a été débité. Votre dessin est gardé. Il reste {total} à régler pour que nous commencions la fabrication.</p>
            {souci && <p className={s.souci} role="alert">Le paiement en ligne ne répond pas pour le moment. Rien n&apos;a été débité. Réessayez dans un instant, ou écrivez-nous.</p>}
            <div className={s.actions}>
              {paiementEnLigne(business) && booking.customer.email && <form action={reprendrePaiement.bind(null, slug, booking.id)}><Payer>Reprendre le paiement</Payer></form>}
              <a className={`${s.bt} ${s.vide}`} href={dessin}>{configurable ? "Revenir à mon dessin" : "Revenir au produit"}</a>
            </div>
            <p className={s.note}>Vous avez changé d&apos;avis ? Ne faites rien : sans paiement, cette commande s&apos;annule toute seule.</p>
          </> : vue === "annulee" ? <>
            <h1>Cette commande est annulée</h1>
            <p className={s.chapo}>{booking.depositPaid ? "Vous l'aviez payée ? Écrivez-nous : nous nous occupons du remboursement." : "Elle n'a pas été payée. Rien n'a été débité et il n'y a rien à régler."}</p>
            <div className={s.actions}><a className={s.bt} href={dessin}>{configurable ? "Revenir à mon dessin" : "Revenir au produit"}</a><a className={`${s.bt} ${s.vide}`} href="/services#contact-carte">Nous écrire</a></div>
          </> : vue === "verif" ? <>
            <h1>Nous vérifions votre paiement</h1>
            <p className={s.chapo}>Cela prend un instant. Ne payez pas une deuxième fois : rechargez cette page dans une minute.</p>
            <div className={s.actions}><a className={s.bt} href={`${boutique}/confirmed/${booking.id}?paid=1`}>Recharger la page</a></div>
          </> : <>
            <h1>{faite ? "Votre commande est prête" : deja ? "Cette commande est déjà en fabrication" : "Merci, votre commande est reçue"}</h1>
            {deja && <p className={s.chapo}>Elle ne peut plus être modifiée ici. Pour un changement, <a href="/services#contact-carte">écrivez-nous</a>. Pour un autre objet, faites une nouvelle commande.</p>}
            <p className={s.chapo}>{vue === "payee" ? `Votre paiement de ${formatEuros(booking.depositAmountCents || booking.totalPriceCents)} est bien reçu.` : booking.totalPriceCents > 0 ? `Vous réglerez ${total} à la remise de votre commande.` : "Il n'y a rien à payer."}</p>
            {email && (parti || vaPartir) && <p className={s.chapo}>{parti ? `Un email de confirmation a été envoyé à ${email}, avec un lien pour suivre votre commande.` : `Un email de confirmation arrive dans quelques minutes à ${email}.`} Rien reçu ? Regardez dans les courriers indésirables.</p>}
            {!parti && !vaPartir && <p className={s.chapo}>Gardez l&apos;adresse de cette page : elle vous montre votre commande.</p>}
          </>}
          {settings?.confirmationMessage && definitif && <p className={s.chapo}>{settings.confirmationMessage}</p>}

          {definitif && <><h2>La suite</h2><ol className={s.suite}>{suite.map(([t, d], i) => <li key={t}><i aria-hidden="true">{i + 1}</i><div><b>{t}</b><span>{d}</span></div></li>)}</ol></>}

          <h2>{vue === "annulee" ? "Ce qui avait été demandé" : "Votre commande"}</h2>
          <dl className={s.liste}>
            {lignes.map(([t, v], i) => <div key={i}><dt>{t}</dt><dd>{v}</dd></div>)}
            <div className={s.total}><dt>Total</dt><dd>{total}</dd></div>
          </dl>
          {definitif && <div className={s.actions}><Link className={`${s.bt} ${s.vide}`} href={`${boutique}/portail`}>Suivre mes commandes</Link>{configurable && <a className={`${s.bt} ${s.vide}`} href={dessin}>Commander encore ce dessin</a>}<a className={`${s.bt} ${s.vide}`} href={boutique}>Retour à la boutique</a></div>}
          <details className={s.fiche}>
            <summary>Fiche technique, pour l&apos;atelier</summary>
            <p>Commande {booking.id.slice(0, 8).toUpperCase()}, {business.name}.{booking.personalization && cfg ? ` ${booking.personalization}` : ""}</p>
            {booking.notes && <p>Votre message : {booking.notes}</p>}
          </details>
          {business.cancellationPolicy && definitif && <p className={s.note}>{business.cancellationPolicy}</p>}
        </div>
      </main>
      <footer className={s.pied}><a href="/legal/cgv">Conditions de vente</a><a href="/legal/confidentialite">Vos données</a><a href="/legal/mentions-legales">Mentions légales</a><a href={boutique}>Boutique</a></footer>
    </div>
  );
}
