import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";
import { db } from "@/lib/db";
import { CONTENUS } from "@/lib/demo-site/metiers";
import { GABARITS } from "@/lib/demo-site/rendu";
import { metaFiche, pointsFiche, schemasCartes, schemasFiche, type Fiche } from "@/lib/fiche";
import { altFichier, altVitrine, photosFiche } from "@/lib/images-produits";
import { mentionAbonnement } from "@/lib/mention-abonnement";
import { METIERS } from "@/lib/metiers";
import { objetOf, productImage, SUPPLEMENT_CARBONE } from "@/lib/nfc-catalog";
import { OFFRE_SITE, PRIX_SITE } from "@/lib/offre-site";
import { libellePalier, paliers } from "@/lib/prix";
import { ORGANISATION, SHOP_SLUG, SITE, SITE_WEB } from "@/lib/seo";
import { htmlFabrication } from "@/lib/vitrine/fabrication";
import { jsonPage, type DonneesCreer } from "@/lib/vitrine/produits-creer";
import { lienCreer, PRODUIT_DEFAUT, type PageServie, type PageVitrine } from "@/lib/vitrine/routes";

/**
 * Nouvelle vitrine : les pages validées (vitrine/pages, produites par vitrine/sources/construire.mjs) sont servies telles
 * quelles ; seuls les prix, la gamme et les liens sont écrits ici. La 3D est chargée et calculée par le navigateur.
 */
type Donnees = { images: Record<string, { 420: string; 480: string; large: string }>; metiers: Record<string, { modele: string; nom: string; image: string }>; produits: { c: string; n: string; i: string; d: string }[];
  galerie: Record<string, { nom: string; coul: string; choix?: string; grande: string; petite: string }[]>; sites: Record<string, { coul: string; vues: string[]; petite: string; avant: string }> };
/** Ce que la fiche produit affiche, lu en base par la route. */
export type Vue = { p: Fiche; ville?: string; places?: number | null };
/** Produits qui s'ouvrent dans le nouveau configurateur : leurs boutons y mènent tout droit. */
export type Allume = (code: string | null | undefined) => boolean;
const aucun: Allume = () => false;
const DOSSIER = path.join(process.cwd(), "vitrine", "pages");
const gabarits = new Map<string, string>();
export function lire(f: string) {
  let t = gabarits.get(f);
  if (!t) { t = readFileSync(path.join(DOSSIER, f), "utf8"); if (process.env.NODE_ENV === "production") gabarits.set(f, t); }
  return t;
}
const donnees = () => JSON.parse(lire("donnees.json")) as Donnees;

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export const euros = (cents: number) => (cents % 100 ? (cents / 100).toFixed(2).replace(".", ",") : String(cents / 100));

export const META: Record<PageVitrine, { titre: string; description: string; chemin: string; index?: false; robots?: string }> = {
  accueil: { chemin: "/", titre: "Carte de visite NFC et QR fabriquée en France — SHW3D",
    description: "Cartes de visite NFC et QR, porte-clés et présentoirs avis Google, fabriqués en France à votre nom. Abonnement facultatif." },
  boutique: { chemin: `/b/${SHOP_SLUG}`, titre: "Boutique : cartes NFC, QR, porte-clés et présentoirs — SHW3D",
    description: "Créez votre carte de visite NFC ou QR, votre porte-clé ou votre présentoir avis Google, avec ou sans abonnement : voyez les photos de votre objet avant de commander. Fabriqué en France." },
  "carte-nfc": { chemin: "/cartes-nfc", titre: "Carte NFC personnalisée, carte de visite en relief — SHW3D",
    description: "Carte NFC personnalisée à votre nom et à vos couleurs, imprimée en 3D avec un vrai relief. Carte de visite NFC ou QR code, par métier. Fabriquée en France." },
  pourquoi: { chemin: "/pourquoi-shw3d", titre: "Pourquoi SHW3D : carte NFC en relief contre carte PVC, et qui nous sommes — SHW3D",
    description: "Carte NFC en relief fabriquée en France contre carte PVC imprimée : matière, design, couleurs, fabrication, liens et page de contact comparés." },
  configurateur: { chemin: "/configurateur", titre: "Créer sa carte de visite NFC en ligne, avec aperçu 3D — SHW3D",
    description: "Écrivez votre nom, choisissez vos couleurs et votre métier : votre carte de visite NFC en relief se dessine sous vos yeux, en 3D. Fabriquée en France." },
  services: { chemin: "/services", titre: "Nos services : cartes NFC, réparation, impression 3D, appareils connectés et sites — SHW3D",
    description: "Cartes et objets NFC, réparation de pièces plastiques, impression 3D à la demande, appareils électroniques sur mesure et création de site. Conçu et fabriqué en France, à Vannes et dans le Val-de-Marne." },
  solution: { chemin: "/solution", titre: "Trouver ma solution : cadeau, réparation, carte NFC ou site — SHW3D",
    description: "Pour vous ou pour votre activité : deux questions pour trouver le bon objet, la bonne carte ou le bon service." },
  produit: { chemin: "/produits/presentoir-avis", titre: "Produit — SHW3D", description: "" },   // remplacés par ceux du produit
  "creation-site": { chemin: "/creation-site", titre: "Création de site pour artisans : votre métier en action — SHW3D",
    description: `Un site qui montre votre métier en action, fait pour les artisans et les petites entreprises. ${PRIX_SITE}.` },
  "exemples-sites": { chemin: "/exemples-sites", titre: "Dix exemples de sites pour les métiers — SHW3D", robots: "noindex, follow",
    description: "Des sites qui montrent le métier en action : serrurerie, plomberie, électricité, couverture, garage et plus." },
  ville: { chemin: "/ville", titre: "La ville SHW3D", description: "Une balade en 3D dans la ville SHW3D.", index: false },
};

export type Produit = { id: string; code: string | null; name: string; description: string | null; category: string; priceCents: number; compareAtCents: number | null; imageUrl: string | null; biTag: boolean; outil: string | null; sansAbonnement: boolean; priceTiers: unknown; contactAbonnementCents: number | null; contactMoisInclus?: number | null; durationMinutes?: number };
export type Gamme = { produits: Produit[]; cadeauDes: number | null };

let memoire: { t: number; g: Gamme } | null = null;
/** Gamme en vente, gardée une minute ; base injoignable : la dernière connue. */
export async function gamme(): Promise<Gamme> {
  if (memoire && Date.now() - memoire.t < 60_000) return memoire.g;
  try {
    const [produits, offres] = await Promise.all([
      db.service.findMany({ where: { isActive: true, business: { slug: SHOP_SLUG } }, orderBy: { createdAt: "asc" },
        select: { id: true, code: true, name: true, description: true, category: true, priceCents: true, compareAtCents: true, imageUrl: true, biTag: true, outil: true, sansAbonnement: true, priceTiers: true, contactAbonnementCents: true, contactMoisInclus: true, durationMinutes: true } }),
      db.offer.findMany({ where: { isActive: true, kind: "cadeau", business: { slug: SHOP_SLUG } }, select: { giftLabel: true, minTotalCents: true, serviceId: true } }),
    ]);
    const c = offres.find((o) => !o.serviceId && o.minTotalCents && /porte.cl/i.test(o.giftLabel ?? ""));
    memoire = { t: Date.now(), g: { produits: produits.filter((p) => !p.code?.startsWith("offre-")), cadeauDes: c?.minTotalCents ?? null } };
  } catch (e) { if (!memoire) throw e; }
  return memoire!.g;
}

/** Espaces insécables avant € : ; ! ? et dans les guillemets, pour les textes venus de la base. */
const typo = (s: string) => esc(s).replace(/ ([€:!?»]|;(?=\s))/g, "\u00a0$1").replace(/« /g, "«\u00a0");

const NOMBRES = ["Zéro", "Un", "Deux", "Trois", "Quatre", "Cinq", "Six", "Sept", "Huit", "Neuf", "Dix", "Onze", "Douze", "Treize", "Quatorze", "Quinze", "Seize", "Dix-sept", "Dix-huit", "Dix-neuf", "Vingt"];
const PHARES = ["presentoir-avis", "carte-nfc-pro", "carte-souvenir", "pack-artisan"];
const boutique = `/b/${SHOP_SLUG}`;

function famille(p: Produit) {
  const f = p.category === "pack" ? "packs" : p.category === "keychain" ? "porte-cles" : p.category === "card_holder" || p.category === "presentoir" ? "presentoirs" : p.outil ? "cartes cartes-outils" : p.category === "souvenir" ? "souvenirs" : "cartes";
  return f + (p.biTag ? " bi-tag" : "");
}
const personnalisable = (p: { category: string }) => Boolean(objetOf(p.category)) || p.category === "pack";
/** Photo de la vitrine pour un produit, si elle existe. */
export const photoVitrine = (code: string) => { const d = donnees(), t = d.produits.find((x) => x.c === code); return t && d.images[t.i]?.[420]; };
function tuile(p: Produit, d: Donnees, taille: 420 | 480, titre: "h2" | "h3", catalogue = false, allume = aucun) {
  const t = d.produits.find((x) => x.c === p.code), img = t ? d.images[t.i][taille] : p.category === "souvenir" ? d.images.souvenir[taille] : productImage(p.category, p.imageUrl, p.code), avant = p.compareAtCents && p.compareAtCents > p.priceCents ? `<s>${euros(p.compareAtCents)}\u00a0€</s> ` : "";
  const lien = p.code === "carte-nfc-pro" ? "/configurateur" : p.code ? `/produits/${encodeURIComponent(p.code)}` : `${boutique}?p=${p.id}&ouvrir=1`;
  return `<li${catalogue ? ` data-c="${famille(p)}" data-p="${p.priceCents}"` : ""}><a href="${lien}"><div class="tuile">${img ? `<img loading="lazy" alt="${esc((t && altVitrine(t.i)) || p.name)}" src="${esc(img)}">` : ""}</div><${titre}>${esc(p.name)}</${titre}><b>${avant}${euros(p.priceCents)}\u00a0€</b><p>${esc(t?.d ?? p.description ?? "")}</p>${catalogue && mentionAbonnement(p) ? `<span class="sans">${typo(mentionAbonnement(p)!.texte)}</span>` : ""}</a>${catalogue && allume(p.code) ? `<a class="creer" href="${esc(lienCreer(p.code!))}" aria-label="${esc(`${personnalisable(p) ? "Personnaliser" : "Commander"} : ${p.name}`)}">${personnalisable(p) ? "Personnaliser" : "Commander"}</a>` : ""}</li>`;
}

/** Tous les prix cités dans les pages. Un produit retiré de la vente garde son prix de catalogue : la page ne casse jamais. */
export function tarifs(g: Gamme): Record<string, number> {
  const base: Record<string, number> = { "presentoir-avis": 2900, "carte-nfc-pro": 2500, "carte-bi-tag": 2900, "pack-artisan": 6900, "carte-nfc-essentiel": 1500, "porte-cle-nfc": 1500, "support-cartes-nfc": 2900, "carte-qr": 900, "carte-peigne": 1900 };
  for (const p of g.produits) if (p.code) base[p.code] = p.priceCents;
  const pro = g.produits.find((p) => p.code === "carte-nfc-pro"), prix = g.produits.map((p) => p.priceCents);
  return { ...base, groupe: paliers(pro?.priceTiers)[0]?.unitCents ?? base["carte-nfc-pro"], abo: pro?.contactAbonnementCents ?? 290, souvenir: g.produits.find((p) => p.category === "souvenir")?.priceCents ?? 1900, cadeau: g.cadeauDes ?? 0,
    min: prix.length ? Math.min(...prix) : 900, max: prix.length ? Math.max(...prix) : 6900, site: OFFRE_SITE.creation * 100, "site-mois": OFFRE_SITE.mois * 100 };
}

function tete(page: PageServie, faq: [string, string][], vue?: Vue, creer?: DonneesCreer) {
  const f = vue && metaFiche(vue.p), m: { titre: string; description: string; chemin: string; index?: false; robots?: string } = page === "creer" ? metaCreer(creer!) : f ? { ...f, titre: `${f.titre} — SHW3D`, robots: f.cachee ? "noindex, nofollow" : undefined } : META[page];
  const robots = m.robots ?? (m.index === false ? "noindex" : ""), url = SITE + m.chemin, image = SITE + (f?.image ?? "/nfc-photos/carte-mecanique-situation.jpg"), ld = (x: object) => `<script type="application/ld+json">${JSON.stringify(x).replace(/</g, "\\u003c")}</script>`;
  const t = esc(m.titre), d = esc(m.description);
  return `<title>${t}</title><meta name="description" content="${d}"><link rel="canonical" href="${esc(url)}">${robots ? `<meta name="robots" content="${robots}">` : ""}<meta name="theme-color" content="#14110f">`
    + `<meta property="og:title" content="${vue ? esc(vue.p.name) : t}"><meta property="og:description" content="${d}"><meta property="og:url" content="${esc(url)}"><meta property="og:site_name" content="SHW3D — Boutique officielle"><meta property="og:locale" content="fr_FR"><meta property="og:type" content="website"><meta property="og:image" content="${image}"><meta name="twitter:card" content="summary_large_image">`
    + '<link rel="icon" href="/brand/favicon.ico"><link rel="icon" href="/brand/shw-icone.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/brand/apple-touch-icon.png">'
    + (page === "accueil" ? ld(ORGANISATION) + ld(SITE_WEB) : "") + (vue ? schemasFiche(vue.p).map(ld).join("") : "")
    + (page === "creation-site" ? ld({ "@context": "https://schema.org", "@type": "Service", name: "Création de site pour artisans et petites entreprises", serviceType: "Création de site internet", description: m.description, url, provider: { "@id": `${SITE}/#organisation` }, areaServed: { "@type": "Country", name: "France" } }) : "")
    + (faq.length ? ld({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(([q, r]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: r } })) }) : "");
}

/** /configurateur garde pour Google son titre, sa description et son adresse ; un autre produit renvoie Google à sa fiche. */
function metaCreer({ produit: p }: DonneesCreer) {
  if (p.code === PRODUIT_DEFAUT) return META.configurateur;
  return { titre: `${personnalisable(p) ? "Personnaliser" : "Commander"} : ${p.name} — SHW3D`, description: p.description?.slice(0, 158) || META.configurateur.description, chemin: `/produits/${p.code}`, robots: p.code?.startsWith("offre-") ? "noindex, nofollow" : undefined };
}

// vue de page anonyme, même mesure que le reste du site (/api/t)
export const MESURE = `<script>(function(){try{var q=new URLSearchParams(location.search),s=q.get("src")||"",r=document.referrer?new URL(document.referrer):null,i=!!r&&r.host===location.host,g=/^[A-Za-z0-9-]{1,30}$/.test(s)?s.toLowerCase():"";try{if(g)sessionStorage.setItem("shw-src",g);else g=sessionStorage.getItem("shw-src")||""}catch(e){}var d=JSON.stringify({type:"vue",path:location.pathname,source:i?null:g||q.get("utm_source")||(r?r.host:"direct"),appareil:matchMedia("(max-width: 768px)").matches?"mobile":"ordinateur",nouvelle:!i});navigator.sendBeacon("/api/t",new Blob([d],{type:"application/json"}))}catch(e){}})()</script>`;       // même règle que src/lib/source-visite.ts (tests/source-visite.test.ts le vérifie)

/** Parties variables d'une fiche produit. */
function blocsFiche({ p, ville, places }: Vue, g: Gamme, d: Donnees, tries: Produit[], allume: Allume): Record<string, () => string> {
  const vues = d.galerie[p.code ?? ""] ?? [], photo = productImage(p.category, p.imageUrl, p.code), nom = typo(p.name), palier = paliers(p.priceTiers)[0], prix = `${euros(p.priceCents)}\u00a0€`;
  const alt = (v: { nom: string; grande: string }) => esc(altFichier(v.grande) || p.name + (v.nom ? `, ${v.nom.toLowerCase()}` : "")), voisins = [...tries.filter((x) => x.category === p.category), ...tries.filter((x) => x.category !== p.category && PHARES.includes(x.code ?? "")), ...tries].filter((x) => x.id !== p.id);
  return {
    fiche_nom: () => nom, fiche_prix: () => prix, fiche_action: () => (!personnalisable(p) ? "Commander" : /^(nfc|qr|card|souvenir|carte)$/.test(p.category) || p.code?.startsWith("carte-") ? "Créer la mienne" : "Créer le mien"),
    fiche_lien: () => (allume(p.code) ? esc(lienCreer(p.code!, { ouvrir: "1" })) : `${boutique}?p=${encodeURIComponent(p.id)}&amp;ouvrir=1`),   // « ouvrir=1 » : repère du script de la galerie (produit.html)
    fiche_tarif: () => `<b>${prix}</b>${p.compareAtCents && p.compareAtCents > p.priceCents ? `<s>${euros(p.compareAtCents)}\u00a0€</s>` : ""}${mentionAbonnement(p)?.sans ? `<span class="sans">${mentionAbonnement(p)!.texte}</span>` : ""}${palier ? `<span>${typo(libellePalier(palier).replace(/,00(?=\s*€)/g, "").replace(/\s+€/g, " €"))}</span>` : ""}`,
    fiche_abo: () => { const m = mentionAbonnement(p); return m && !m.sans ? `<p class="abo">${typo(`${m.texte}. ${m.precision}`)}</p>` : ""; },
    fiche_texte: () => (p.description ? `<p class="texte">${typo(p.description)}</p>` : ""),
    fiche_places: () => (places == null || !ville ? "" : `<p class="places${places > 0 ? "" : " non"}">${places > 0 ? "Offre encore disponible" : "Offre complète"} à ${esc(ville)}</p>`),
    fiche_points: () => pointsFiche(p, false).map((x) => `<li>${typo(x)}</li>`).join(""),
    fiche_photos: () => photosFiche(p.code),
    fiche_second: () => (p.code === "carte-nfc-pro" && !allume(p.code) ? '<a class="bt vide" href="/configurateur">La dessiner en 3D</a>' : ""),
    fiche_voisins: () => [...new Set(voisins)].slice(0, 4).map((x) => tuile(x, d, 420, "h3")).join("\n"),
    fiche_scene: () => (vues.length ? `<div class="scene" style="--c:${vues[0].coul}"><div class="plateau"><img id="vue" fetchpriority="high" alt="${alt(vues[0])}" src="${vues[0].grande}"></div>${vues.length > 1 ? `<div class="vues" role="group" aria-label="Autres vues">${vues.map((v, i) => `<button type="button" aria-pressed="${!i}" data-g="${v.grande}" data-c="${v.coul}" data-a="${alt(v)}"${v.choix ? ` data-m="${v.choix}"` : ""}><img alt="" src="${v.petite}">${esc(v.nom)}</button>`).join("")}</div>` : ""}</div>`
      : `<div class="scene"><div class="plateau">${photo ? `<img id="vue" class="photo" alt="${nom}" src="${esc(photo)}">` : ""}</div></div>`),
  };
}

export function ecrire(page: PageServie, g: Gamme, vue?: Vue, { allume = aucun, creer }: { allume?: Allume; creer?: DonneesCreer } = {}): string {
  if (page === "produit" && !vue) throw new Error("fiche produit sans produit");
  if (page === "creer" && !creer) throw new Error("configurateur sans produit");
  const d = donnees(), p = tarifs(g), rang = (x: Produit) => { if (x.code === "carte-souvenir") return 1.5; /* le cadeau se voit tout de suite : il était dernier sur dix-sept, introuvable (19/12) */ const i = d.produits.findIndex((y) => y.c === x.code); return i < 0 ? 999 : i; };
  const tries = [...g.produits].sort((a, b) => rang(a) - rang(b)), phares = [...PHARES.map((c) => tries.find((x) => x.code === c)).filter((x): x is Produit => Boolean(x)), ...tries.filter((x) => !PHARES.includes(x.code ?? ""))].slice(0, 4);
  const metier = (modele: string) => METIERS.find((m) => m.modele === modele), chemin = (m: { modele: string }) => `/cartes-nfc/${metier(m.modele)?.slug ?? ""}`, ms = Object.entries(d.metiers);
  const souvenir = g.produits.find((x) => x.category === "souvenir"), pro = g.produits.find((x) => x.code === "carte-nfc-pro"), palier = paliers(pro?.priceTiers)[0];
  const sites = Object.entries(CONTENUS).filter(([k]) => d.sites[k]).sort(([a], [b]) => Object.keys(d.sites).indexOf(a) - Object.keys(d.sites).indexOf(b)), s1 = sites[0];
  const blocs: Record<string, () => string> = {
    ...(vue ? blocsFiche(vue, g, d, tries, allume) : {}),
    ...(creer ? { json_creer: () => jsonPage(creer), creer_fabrication: () => htmlFabrication(creer.produit), creer_nom: () => typo(creer.produit.name), creer_prix: () => `${euros(creer.produit.price_cents)}\u00a0€`, creer_fiche: () => `/produits/${encodeURIComponent(creer.produit.code ?? "")}` } : {}),
    sites_cadre: () => `<a class="cadre" id="cadre" href="/exemples-sites/${s1[0]}"><span class="nav"><i></i><i></i><i></i><span id="adr">Exemple : ${esc(s1[1].nom)}</span></span><span class="ecran" style="display:block"><img class="la" alt="" fetchpriority="high" src="${d.sites[s1[0]].vues[0]}"></span><em>Ouvrir cet exemple</em></a>`,
    sites_boutons: () => sites.map(([k, m], i) => `<button type="button" aria-pressed="${!i}" data-m="${k}" data-c="${d.sites[k].coul}" data-v="${d.sites[k].vues.join(" ")}">${esc(m.nom)}</button>`).join(""),
    sites_liste: () => sites.map(([k, m]) => `<li><a href="/exemples-sites/${k}" style="--c:${d.sites[k].coul}"><div class="vue"><img loading="lazy" alt="" src="${d.sites[k].avant}"><img loading="lazy" alt="" src="${d.sites[k].petite}"></div><div class="leg"><h2>${esc(m.nom)}</h2><p>${GABARITS[k].titre}</p></div></a></li>`).join("\n"),
    boutique: () => boutique, mesure: () => MESURE, nb: () => NOMBRES[tries.length] ?? String(tries.length),
    catalogue: () => tries.map((x) => tuile(x, d, 420, "h2", true, allume)).join("\n"), phares: () => phares.map((x) => tuile(x, d, 480, "h3")).join("\n"),
    liens_metiers: () => ms.map(([, m]) => `<a href="${chemin(m)}">${esc(m.nom)}</a>`).join(" "),
    metiers: () => ms.map(([, m]) => `<li><a href="${chemin(m)}"><div class="tuile"><img loading="lazy" alt="${esc(altVitrine(`metier-${m.modele}`))}" src="${m.image}"></div>${esc(m.nom)}</a></li>`).join("\n"),
    boutons_metiers: () => ms.map(([k, m]) => `<button type="button" data-v="pro-${k}"><div class="tuile"><img alt="" src="${m.image}"></div>${esc(m.nom)}</button>`).join(""),
    json_metiers: () => JSON.stringify(Object.fromEntries(ms.map(([k, m]) => [k, [m.nom.toLowerCase(), m.modele]]))),
    tarif: () => JSON.stringify({ base: p["carte-nfc-pro"] / 100, groupe: p.groupe / 100, des: palier?.min ?? 99999, cadeau: g.cadeauDes ? g.cadeauDes / 100 : 0, carbone: SUPPLEMENT_CARBONE / 100 }),
  };
  let h = lire(`${page}.html`);
  h = g.cadeauDes ? h.replace(/\[\[\/?cadeau\]\]/g, "") : h.replace(/\[\[cadeau\]\][^]*?\[\[\/cadeau\]\]/g, "");
  h = souvenir ? h.replace(/\[\[\/?souvenir\]\]/g, "").replace(/\[\[lien-souvenir\]\]/g, souvenir.code ? `/produits/${encodeURIComponent(souvenir.code)}` : `${boutique}?p=${souvenir.id}&ouvrir=1`)
    : h.replace(/\[\[souvenir\]\][^]*?\[\[\/souvenir\]\]/g, "").replace(/\[\[lien-souvenir\]\]/g, "/services#contact");   // carte souvenir : visible seulement si elle est en vente
  h = h.replace(/\[\[p:([a-z-]+)(?:\+(\d+))?\]\]/g, (_, k: string, plus?: string) => { if (p[k] === undefined) throw new Error(`prix inconnu dans la vitrine : ${k}`); return euros(p[k] + Number(plus ?? 0) * 100); });
  h = h.replace(/\[\[([a-z_]+)\]\]/g, (tout, k: string) => (k in blocs ? blocs[k]() : tout));
  const texte = (x: string) => x.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
  const faq = [...h.matchAll(/<details(?: class="q")?(?: open)?><summary>([^<]*)<\/summary><p>([^]*?)<\/p><\/details>/g)].map((m): [string, string] => [texte(m[1]), texte(m[2])]);
  return h.replace("[[tete]]", () => tete(page, faq, vue, creer) + (page === "carte-nfc" ? schemasCartes(g.produits).map((x) => `<script type="application/ld+json">${JSON.stringify(x).replace(/</g, "\\u003c")}</script>`).join("") : ""));
}
export async function rendre(page: PageServie, vue?: Vue, plus?: { allume?: Allume; creer?: DonneesCreer }) { return ecrire(page, await gamme(), vue, plus); }
/** Produit inconnu ou retiré : la boutique, avec un mot d'explication. */
export async function introuvable() {
  return ecrire("boutique", await gamme()).replace(/<title>[^<]*<\/title>/, "<title>Produit introuvable — SHW3D</title>").replace(/<link rel="canonical"[^>]*>/, '<meta name="robots" content="noindex">')
    .replace(/(<h1 class="affiche">)[^<]*(<\/h1><p>)/, "$1Ce produit n'est plus là$2Il a été retiré ou l'adresse a changé. Voici ce que nous fabriquons aujourd'hui. ");
}
