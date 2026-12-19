import "server-only";
import { GUIDES, type Bloc, type Guide } from "@/lib/guides";
import { mentionAbonnement } from "@/lib/mention-abonnement";
import { SHOP_SLUG, SITE } from "@/lib/seo";
import { esc, euros, gamme, lire, MESURE, tarifs, type Gamme } from "@/lib/vitrine/rendu";

/** Pages de lecture (guides, outil) dans l'habillage de la nouvelle vitrine : vitrine/sources/texte.html et outil-avis.html. */
export const URL_OUTIL = "/outils/lien-qr-code-avis-google";
export const OUTIL = { titre: "Lien et QR code d'avis Google, gratuit — SHW3D", nom: "Créer le lien et le QR code de vos avis Google",
  description: "Collez le lien de votre fiche Google et téléchargez votre QR code d'avis, en PNG ou SVG. Gratuit, sans compte, rien n'est enregistré." };

const fine = (s: string) => esc(s.replace(/ ([€:!?»;])/g, "\u00a0$1").replace(/« /g, "«\u00a0"));
/** Texte d'un guide : [mot](/adresse) devient un lien, tout le reste est échappé. */
export const texte = (s: string) => fine(s).replace(/\[([^\][]+)\]\((\/[a-z0-9/-]*)\)/g, '<a href="$2">$1</a>');
const bloc = (b: Bloc) => typeof b === "string" ? `<p>${texte(b)}</p>`
  : "puces" in b ? `<ul class="puces">${b.puces.map((x) => `<li>${texte(x)}</li>`).join("")}</ul>`
  : "etapes" in b ? `<ol class="puces">${b.etapes.map((x) => `<li>${texte(x)}</li>`).join("")}</ol>`
  : `<div class="exemple"><b>${fine(b.exemple)}</b><p>${texte(b.texte)}</p></div>`;

const ld = (x: object) => `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", ...x }).replace(/</g, "\\u003c")}</script>`;
const fil = (nom: string, chemin: string) => ld({ "@type": "BreadcrumbList", itemListElement: [["Accueil", "/"], ["Guides", "/guides"], ...(chemin === "/guides" ? [] : [[nom, chemin]])].map(([name, u], i) => ({ "@type": "ListItem", position: i + 1, name, item: SITE + u })) });
const questions = (faq: [string, string][]) => ld({ "@type": "FAQPage", mainEntity: faq.map(([q, r]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: r } })) });

function page(gabarit: "texte" | "outil-avis", m: { titre: string; description: string; chemin: string; type: "article" | "website" }, donnees: string, corps: string, g: Gamme) {
  const t = esc(m.titre), d = esc(m.description), u = SITE + m.chemin, p = tarifs(g), presentoir = g.produits.find((x) => x.code === "presentoir-avis");
  const tete = `<title>${t}</title><meta name="description" content="${d}"><link rel="canonical" href="${u}"><meta name="theme-color" content="#14110f"><meta property="og:title" content="${t}"><meta property="og:description" content="${d}"><meta property="og:url" content="${u}"><meta property="og:site_name" content="SHW3D — Boutique officielle"><meta property="og:locale" content="fr_FR"><meta property="og:type" content="${m.type}"><meta property="og:image" content="${SITE}/nfc-photos/carte-mecanique-situation.jpg"><meta name="twitter:card" content="summary_large_image">`
    + '<link rel="icon" href="/brand/favicon.ico"><link rel="icon" href="/brand/shw-icone.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/brand/apple-touch-icon.png">' + donnees;
  return lire(`${gabarit}.html`).replace("[[tete]]", () => tete).replace("[[corps]]", () => corps)
    .replace("[[sans_abonnement]]", presentoir && mentionAbonnement(presentoir)?.sans ? ", sans abonnement" : "")
    .replace(/\[\[boutique\]\]/g, `/b/${SHOP_SLUG}`).replace("[[mesure]]", () => MESURE)
    .replace(/\[\[p:([a-z-]+)\]\]/g, (_, k: string) => { if (p[k] === undefined) throw new Error(`prix inconnu dans un guide : ${k}`); return euros(p[k]); });
}

export function pageGuide(g: Guide, gamme: Gamme) {
  const chemin = `/guides/${g.slug}`, h1 = g.h1 ?? g.titre, date = new Date(`${g.maj}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });
  const article = ld({ "@type": "Article", headline: h1, description: g.description, datePublished: g.publie, dateModified: g.maj, inLanguage: "fr-FR", image: `${SITE}/nfc-photos/carte-mecanique-situation.jpg`,
    author: { "@type": "Organization", name: "SHW3D", url: SITE }, publisher: { "@type": "Organization", "@id": `${SITE}/#organisation`, name: "SHW3D", logo: { "@type": "ImageObject", url: `${SITE}/brand/icone-192.png` } }, mainEntityOfPage: SITE + chemin });
  const corps = `<article class="lire"><nav class="fil" aria-label="Fil d'Ariane"><a href="/guides">Guides</a> › Mis à jour le ${date}</nav><h1>${fine(h1)}</h1><p class="intro">${texte(g.intro)}</p>`
    + g.sections.map((s) => `<section><h2>${fine(s.h)}</h2>${s.p.map(bloc).join("")}</section>`).join("")
    + `<section><h2>Questions fréquentes</h2>${g.faq.map(([q, r]) => `<details><summary>${fine(q)}</summary><p>${fine(r)}</p></details>`).join("")}</section>`
    + `<div class="suitevers"><h2 style="margin:0">${fine(g.cta.titre)}</h2><p>${texte(g.cta.texte)}</p><a class="bt" href="${g.cta.href}">${fine(g.cta.bouton)}</a></div>`
    + (g.sources ? `<div class="sources"><b>Sources</b><ul>${g.sources.map(([n, u]) => `<li><a href="${esc(u)}" rel="noopener">${fine(n)}</a></li>`).join("")}</ul></div>` : "")
    + `<div class="sources"><b>À lire aussi</b><ul>${GUIDES.filter((x) => x.slug !== g.slug).map((x) => `<li><a href="/guides/${x.slug}">${fine(x.titre)}</a></li>`).join("")}</ul></div></article>`;
  return page("texte", { titre: `${g.titre} — SHW3D`, description: g.description, chemin, type: "article" }, article + questions(g.faq) + fil(h1, chemin), corps, gamme);
}

export function pageGuides(gamme: Gamme) {
  const tuile = (u: string, t: string, d: string) => `<li><a href="${u}"><h2>${fine(t)}</h2><p>${fine(d)}</p></a></li>`;
  const corps = `<div class="lire large"><h1>Guides : avis Google et cartes de visite</h1><p class="intro">Des réponses simples, des phrases à reprendre et un outil gratuit.</p><ul class="liste">${tuile(URL_OUTIL, OUTIL.nom, OUTIL.description)}${GUIDES.map((g) => tuile(`/guides/${g.slug}`, g.titre, g.description)).join("")}</ul></div>`;
  return page("texte", { titre: "Guides : avis Google et cartes de visite — SHW3D", description: "Demander un avis Google, répondre à un avis négatif, remplir sa carte de visite, choisir entre NFC et QR code : nos guides et un outil gratuit.", chemin: "/guides", type: "website" }, fil("Guides", "/guides"), corps, gamme);
}

export function pageOutil(gamme: Gamme) {
  const entites = (x: string) => x.replace(/<[^>]+>/g, "").replace(/&nbsp;|\u00a0/g, " ").replace(/&amp;/g, "&").trim();
  const faq = [...lire("outil-avis.html").matchAll(/<details><summary>([^<]*)<\/summary><p>([^]*?)<\/p><\/details>/g)].map((m): [string, string] => [entites(m[1]), entites(m[2])]);
  const app = ld({ "@type": "WebApplication", name: OUTIL.nom, description: OUTIL.description, url: SITE + URL_OUTIL, applicationCategory: "BusinessApplication", operatingSystem: "Tous, dans le navigateur", browserRequirements: "JavaScript", inLanguage: "fr-FR", isAccessibleForFree: true,
    offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" }, provider: { "@type": "Organization", "@id": `${SITE}/#organisation`, name: "SHW3D" } });
  return page("outil-avis", { titre: OUTIL.titre, description: OUTIL.description, chemin: URL_OUTIL, type: "website" }, app + questions(faq) + fil(OUTIL.nom, URL_OUTIL), "", gamme);
}

/** Base injoignable : les prix de catalogue, pour qu'un guide reste toujours lisible. */
export const gammeSure = () => gamme().catch((): Gamme => ({ produits: [], cadeauDes: null }));
export const enHtml = (h: string, status = 200) => new Response(h, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-cache" } });
