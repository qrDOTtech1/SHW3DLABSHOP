import bcrypt from "bcryptjs";
import { db } from "@/lib/db";

const JOUR = 1440;

/** Catalogue de base = la gamme SHW3D (code stable -> produit). Un produit manquant est créé ; un produit existant
 *  n'est JAMAIS modifié (prix, textes et activation se règlent ensuite dans le back-office). Prix en centimes. */
type Article = {
  code: string; name: string; category: "nfc" | "keychain" | "card_holder" | "presentoir" | "souvenir" | "pack"; withNfc: boolean; priceCents: number;
  compareAtCents?: number; description: string; priceTiers?: { min: number; unitCents: number; lot?: boolean }[];
  couleursMax?: number; surfaceImposee?: string; logoClient?: boolean; nomsMultiples?: boolean; sansAbonnement?: boolean;
  contactMoisInclus?: number; contactAbonnementCents?: number; biTag?: boolean; inactif?: boolean; outil?: string;
  packContents?: { objet: string; sansNfc?: boolean; quantite: number; surface?: string; libelle: string }[];
  addons?: { name: string; priceCents: number }[];
};
/** Proposition de prix du présentoir (centimes) : à confirmer par Steven avant activation. */
const PRIX_PRESENTOIR_PROPOSE = 2900;   // valide par Steven le 16/12/2026

const CATALOGUE: Article[] = [
  { code: "carte-qr", name: "Carte QR", category: "nfc", withNfc: false, priceCents: 900, surfaceImposee: "lisse", sansAbonnement: true,
    priceTiers: [{ min: 10, unitCents: 490, lot: true }, { min: 25, unitCents: 396, lot: true }],
    description: "Pour démarrer, sans NFC : un modèle métier, 1 ou 2 couleurs, votre nom, votre métier, votre téléphone et un QR vers votre site, Instagram ou Google. Carte plate qui glisse dans un portefeuille." },
  { code: "carte-nfc-essentiel", name: "Carte NFC Essentiel", category: "nfc", withNfc: true, priceCents: 1500, couleursMax: 1, sansAbonnement: true,
    description: "Carte une couleur avec puce NFC intégrée et programmée : on approche le téléphone, on touche la notification et on arrive sur votre lien. QR de secours au dos." },
  { code: "carte-nfc-pro", contactMoisInclus: 3, contactAbonnementCents: 290, name: "Carte NFC Pro", category: "nfc", withNfc: true, priceCents: 2500, logoClient: true, nomsMultiples: true,
    priceTiers: [{ min: 4, unitCents: 1900 }],
    description: "Notre carte phare : 2 couleurs, modèle métier personnalisé, VOTRE logo, NFC + QR. Nous vous envoyons la photo avant l'impression, une retouche offerte. Équipe : 19 € la carte dès 4, un nom par carte." },
  { code: "porte-cle-nfc", contactMoisInclus: 3, contactAbonnementCents: 290, name: "Porte-clé NFC", category: "keychain", withNfc: true, priceCents: 1500,
    description: "Le même design en porte-clé (9 formes), puce NFC, nom gravé. Toujours sur vous." },
  { code: "carte-bi-tag", biTag: true, contactMoisInclus: 3, contactAbonnementCents: 290, logoClient: true,
    name: "Carte Bi Tag", category: "nfc", withNfc: true, priceCents: 2900,
    description: "Deux puces, deux liens : un côté pour enregistrer votre contact, l'autre pour laisser un avis. Une seule carte, deux gestes." },
  { code: "porte-cle-bi-tag", biTag: true, contactMoisInclus: 3, contactAbonnementCents: 290,
    name: "Porte-clé Bi Tag", category: "keychain", withNfc: true, priceCents: 2200,
    description: "Le porte-clé à deux faces : « Mon contact » d'un côté, « Laissez un avis » de l'autre." },
  { code: "carte-aimantee", outil: "aimant", contactMoisInclus: 3, contactAbonnementCents: 290,
    name: "Carte NFC aimantée", category: "nfc", withNfc: true, priceCents: 2500,
    description: "Quatre aimants intégrés : elle se colle sur le frigo de votre client. Le jour où il a besoin de vous, elle est là." },
  { code: "carte-regle", outil: "regle", contactMoisInclus: 3, contactAbonnementCents: 290,
    name: "Carte NFC règle", category: "nfc", withNfc: true, priceCents: 1900,
    description: "Une règle de 7 cm graduée sur le bord : une carte qu'on garde parce qu'elle sert." },
  { code: "carte-peigne", outil: "peigne", contactMoisInclus: 3, contactAbonnementCents: 290,
    name: "Carte NFC peigne", category: "nfc", withNfc: true, priceCents: 1900,
    description: "Un vrai peigne sur le bord du bas : la carte des barbiers." },
  { code: "carte-jauge", outil: "jauge", contactMoisInclus: 3, contactAbonnementCents: 290,
    name: "Carte NFC jauge", category: "nfc", withNfc: true, priceCents: 1900,
    description: "Une jauge de perçage de 3 à 10 mm numérotée : la carte des artisans et des mécaniciens." },
  { code: "carte-pied", outil: "pied", contactMoisInclus: 3, contactAbonnementCents: 290,
    name: "Carte NFC pied à coulisse", category: "nfc", withNfc: true, priceCents: 2500,
    description: "Un vrai pied à coulisse de 0 à 45 mm au dixième, imprimé en place avec son curseur. La carte qu'on sort de la poche à l'atelier." },
  { code: "carte-denudeur", outil: "denudeur", contactMoisInclus: 3, contactAbonnementCents: 290,
    name: "Carte NFC dénudeur", category: "nfc", withNfc: true, priceCents: 2500,
    description: "Pour les électriciens : quatre calibres de 1,5 à 6 mm² et une lame de cutter noyée, accessible seulement dans les trous." },
  // le VRAI présentoir avis : plaque debout + socle, puce NFC noyée, QR de secours, étoiles en relief.
  // Prix valide par Steven le 16/12/2026 : 29 €.
  { code: "presentoir-avis", name: "Présentoir avis Google NFC", category: "presentoir", withNfc: true, priceCents: PRIX_PRESENTOIR_PROPOSE,
    sansAbonnement: true, logoClient: true,
    description: "Une plaque debout pour votre comptoir : vos clients approchent leur téléphone, touchent la notification (ou scannent le QR) et arrivent sur votre page d'avis Google. Nom de votre établissement, étoiles en relief, votre logo ; aussi en version Instagram, prise de rendez-vous ou Wi-Fi. Fabriqué en France, sans abonnement." },
  // carte souvenir (particuliers) : 19 €, prix de Steven du 19/12/2026. Créée inactive, activée après contrôle complet.
  // contactMoisInclus 1200 : le lien ouvert au scan reste modifiable dans l'espace client, sans abonnement.
  { code: "carte-souvenir", name: "Carte souvenir", category: "souvenir", withNfc: true, priceCents: 1900, sansAbonnement: true,
    contactMoisInclus: 1200, inactif: true,
    description: "Un cadeau à garder : on approche son téléphone, on touche la notification et votre souvenir s'ouvre. Une chanson, une vidéo, un album photo ou un message, avec le lien de votre choix. Quatre modèles : notre chanson, mariage, naissance, voyage. QR code au dos." },
  { code: "support-cartes-nfc", contactMoisInclus: 3, contactAbonnementCents: 290, name: "Support de cartes NFC", category: "card_holder", withNfc: true, priceCents: 2900,
    description: "Pour le bureau ou le comptoir : vos cartes de visite à portée de main, et une tablette NFC où le client pose son téléphone pour ouvrir votre lien." },
  { code: "pack-lancement", contactMoisInclus: 3, contactAbonnementCents: 290, name: "Pack Lancement", category: "pack", withNfc: true, priceCents: 3900, compareAtCents: 7400, logoClient: true,
    packContents: [{ objet: "carte", quantite: 1, libelle: "1 carte NFC Pro" },
      { objet: "carte", sansNfc: true, quantite: 10, surface: "lisse", libelle: "10 cartes QR assorties" }],
    description: "L'entrée idéale : vous gardez la carte NFC sur vous et vous distribuez les cartes QR, au même design." },
  { code: "pack-artisan", contactMoisInclus: 6, contactAbonnementCents: 290, name: "Pack Artisan ★", category: "pack", withNfc: true, priceCents: 6900, compareAtCents: 11800, logoClient: true,
    packContents: [{ objet: "carte", quantite: 1, libelle: "1 carte NFC Pro" }, { objet: "porte_cle", quantite: 1, libelle: "1 porte-clé NFC" },
      { objet: "support", quantite: 1, libelle: "1 support de cartes NFC" },
      { objet: "carte", sansNfc: true, quantite: 10, surface: "lisse", libelle: "10 cartes QR" }],
    description: "Le meilleur « effet waouh » : carte, porte-clé et support de cartes assortis, plus 10 cartes QR à distribuer." },
  // offre de lancement (10 premiers clients d'une ville, par metier) : hors gamme publique, on y arrive par le lien direct
  // /produits/offre-lancement-artisan que Steven envoie apres un porte-a-porte ; contactMoisInclus 1200 = a vie
  { code: "offre-lancement-artisan", contactMoisInclus: 1200, name: "Pack Artisan · offre de lancement", category: "pack",
    withNfc: true, priceCents: 4900, compareAtCents: 6900, logoClient: true,
    packContents: [{ objet: "carte", quantite: 1, libelle: "1 carte NFC Pro" }, { objet: "porte_cle", quantite: 1, libelle: "1 porte-clé NFC" },
      { objet: "support", quantite: 1, libelle: "1 support de cartes NFC" },
      { objet: "carte", sansNfc: true, quantite: 10, surface: "lisse", libelle: "10 cartes QR" }],
    description: "Réservée à nos premiers clients : le Pack Artisan complet à 49 € au lieu de 69 €, et la modification de votre carte de contact offerte." },
];

/** Descriptions d'origine d'avant le 19/12 (« s'ouvre directement ») : le téléphone affiche d'abord une notification à
 *  toucher. Remplacées si l'admin ne les a pas retouchées. */
const DESCRIPTIONS_SANS_NOTIFICATION: Record<string, string | string[]> = {
  "offre-lancement-artisan": ["Réservée à nos premiers clients : le Pack Artisan complet à 49 € au lieu de 69 €, et la modification de votre carte de contact offerte à vie.",
    "Réservée à nos premiers clients : le Pack Artisan complet à 49 € au lieu de 69 €, et la modification de votre carte de contact offerte, sans abonnement."],
  "presentoir-avis": "Une plaque debout pour votre comptoir : vos clients approchent leur téléphone (ou scannent le QR) et tombent directement sur votre page d'avis Google. Nom de votre établissement, étoiles en relief, votre logo ; aussi en version Instagram, prise de rendez-vous ou Wi-Fi. Fabriqué en France, sans abonnement.",
  "carte-nfc-essentiel": "Carte une couleur avec puce NFC intégrée et programmée : le téléphone ouvre votre lien d'un geste. QR de secours au dos.",
};

const OFFRES = [
  { label: "Porte-clé NFC offert dès 99 €", kind: "cadeau", minTotalCents: 9900, giftLabel: "Porte-clé NFC personnalisé offert", sortOrder: 0 },
];

/** Descriptions d'origine (au tutoiement), remplacées par la version au vouvoiement si l'admin ne les a pas retouchées. */
const DESCRIPTIONS_TUTOIEMENT: Record<string, string> = {
  "carte-qr": "Pour démarrer, sans NFC : un modèle métier, 1 ou 2 couleurs, ton nom, ton métier, ton téléphone et un QR vers ton site, Instagram ou Google. Carte plate qui glisse dans un portefeuille.",
  "carte-nfc-essentiel": "Carte une couleur avec puce NFC intégrée et programmée : le téléphone ouvre ton lien d'un geste. QR de secours au dos.",
  "carte-nfc-pro": "Notre carte phare : 2 couleurs, modèle métier personnalisé, TON logo, NFC + QR. On t'envoie la photo avant l'impression, une retouche offerte. Équipe : 19 € la carte dès 4, un nom par carte.",
  "porte-cle-nfc": "Le même design en porte-clé (9 formes), puce NFC, nom gravé. Toujours sur toi.",
  "presentoir-avis": "Pour le comptoir : tes cartes à portée de main, et ton client pose son téléphone pour tomber sur ta page d'avis Google (ou Instagram, ou ta prise de rendez-vous).",
  "pack-lancement": "L'entrée idéale : tu gardes la carte NFC sur toi et tu distribues les cartes QR, au même design.",
};

/** Valeurs créées par défaut par la version précédente de la boutique : si elles sont restées telles quelles, elles
 *  sont alignées sur la gamme (produits retirés désactivés, produits repris mis à jour). Rien de ce que l'admin a
 *  créé ou modifié n'est touché : on ne compare qu'aux valeurs d'origine exactes. */
async function alignerVersionPrecedente(businessId: string) {
  for (const [code, textes] of [...Object.entries(DESCRIPTIONS_TUTOIEMENT), ...Object.entries(DESCRIPTIONS_SANS_NOTIFICATION)]) {
    const a = CATALOGUE.find((x) => x.code === code);
    if (a) await db.service.updateMany({ where: { businessId, code, description: { in: [textes].flat() } }, data: { description: a.description } });
  }
  const retires = [
    { code: "carte-nfc", name: "Carte de visite NFC" }, { code: "porte-cle-qr", name: "Porte-clé QR code" },
    { code: "porte-cartes-nfc", name: "Porte-cartes de bureau NFC" },
  ];
  for (const r of retires) await db.service.updateMany({ where: { businessId, ...r, isActive: true }, data: { isActive: false } });
  const repris: { code: string; ancien: { name: string; priceCents: number } }[] = [
    { code: "carte-qr", ancien: { name: "Carte de visite QR code", priceCents: 1500 } },
    { code: "porte-cle-nfc", ancien: { name: "Porte-clé NFC", priceCents: 1900 } },
  ];
  for (const r of repris) {
    const a = CATALOGUE.find((x) => x.code === r.code)!;
    await db.service.updateMany({ where: { businessId, code: r.code, ...r.ancien }, data: {
      name: a.name, priceCents: a.priceCents, compareAtCents: a.compareAtCents ?? null, description: a.description,
      withNfc: a.withNfc, priceTiers: a.priceTiers ?? undefined, couleursMax: a.couleursMax ?? 2, surfaceImposee: a.surfaceImposee ?? null,
      logoClient: Boolean(a.logoClient), nomsMultiples: Boolean(a.nomsMultiples),
    } });
  }
  await db.offer.updateMany({
    where: { businessId, isActive: true, label: { in: ["−10 % dès 3 exemplaires", "−20 % dès 10 exemplaires", "Porte-clé QR offert dès 49 €"] } },
    data: { isActive: false },
  });
  // « Sans abonnement » (colonne ajoutée après coup) : posée sur les produits de la gamme concernés, s'ils ont gardé
  // leur description d'origine (donc jamais retouchés dans le back-office)
  for (const a of CATALOGUE.filter((x) => x.contactMoisInclus)) {   // tarif de la carte de contact (colonnes ajoutées après coup)
    await db.service.updateMany({ where: { businessId, code: a.code, description: a.description, contactMoisInclus: null },
      data: { contactMoisInclus: a.contactMoisInclus, contactAbonnementCents: a.contactAbonnementCents ?? null } });
  }
  for (const a of CATALOGUE.filter((x) => x.sansAbonnement)) {
    await db.service.updateMany({ where: { businessId, code: a.code, description: a.description, sansAbonnement: false }, data: { sansAbonnement: true } });
  }
  await db.business.updateMany({
    where: { id: businessId, description: { startsWith: "Boutique officielle SHW 3DLAB" } },
    data: { description: "Cartes NFC et QR, porte-clés et présentoirs imprimés en 3D à la commande." },
  });
}

/** Crée les produits manquants du catalogue de base (et les offres par défaut si la boutique n'en a aucune). */
/** L'ancien « Présentoir NFC « Avis Google » » était un SUPPORT DE CARTES : il prend son vrai nom et le code
 *  support-cartes-nfc (prix, photos, commandes gardés), AVANT la création du vrai présentoir sous presentoir-avis.
 *  Les packs créés avec l'ancien libellé (« 1 présentoir ») disent ce qu'ils contiennent vraiment. */
async function renommerAncienSupport(businessId: string) {
  const ancien = await db.service.findFirst({ where: { businessId, code: "presentoir-avis", category: "card_holder" }, select: { id: true, name: true, description: true } });
  if (ancien && !(await db.service.findFirst({ where: { businessId, code: "support-cartes-nfc" }, select: { id: true } }))) {
    const neuf = CATALOGUE.find((x) => x.code === "support-cartes-nfc")!;
    await db.service.update({ where: { id: ancien.id }, data: {
      code: "support-cartes-nfc", name: neuf.name,
      ...(ancien.description === DESCRIPTION_ANCIEN_SUPPORT || ancien.description === DESCRIPTIONS_TUTOIEMENT["presentoir-avis"] ? { description: neuf.description } : {}),
    } });
  }
  const packs = await db.service.findMany({ where: { businessId, category: "pack" }, select: { id: true, packContents: true, description: true } });
  for (const p of packs) {
    const lignes = p.packContents as { objet: string; libelle?: string }[] | null;
    if (!Array.isArray(lignes) || !lignes.some((l) => l.objet === "support" && l.libelle === "1 présentoir « Avis Google »")) continue;
    await db.service.update({ where: { id: p.id }, data: {
      packContents: lignes.map((l) => l.objet === "support" && l.libelle === "1 présentoir « Avis Google »" ? { ...l, libelle: "1 support de cartes NFC" } : l),
      ...(p.description === "Le meilleur « effet waouh » : carte, porte-clé et présentoir assortis, plus 10 cartes QR à distribuer."
        ? { description: "Le meilleur « effet waouh » : carte, porte-clé et support de cartes assortis, plus 10 cartes QR à distribuer." } : {}),
    } });
  }
}
const DESCRIPTION_ANCIEN_SUPPORT = "Pour le comptoir : vos cartes à portée de main, et votre client pose son téléphone pour tomber sur votre page d'avis Google (ou Instagram, ou votre prise de rendez-vous).";

export async function ensureNfcPack(businessId: string) {
  await renommerAncienSupport(businessId);
  let n = 0;
  for (const p of CATALOGUE) {
    const existe = await db.service.findFirst({ where: { businessId, code: p.code }, select: { id: true } });
    if (existe) continue;
    const s = await db.service.create({ data: {
      businessId, code: p.code, name: p.name, category: p.category, withNfc: p.withNfc, description: p.description,
      priceCents: p.priceCents, compareAtCents: p.compareAtCents ?? null, durationMinutes: 3 * JOUR,
      depositType: "fixed", depositValue: 0, rebookAfterDays: 90,
      priceTiers: p.priceTiers ?? undefined, couleursMax: p.couleursMax ?? 2, surfaceImposee: p.surfaceImposee ?? null,
      logoClient: Boolean(p.logoClient), nomsMultiples: Boolean(p.nomsMultiples), packContents: p.packContents ?? undefined,
      sansAbonnement: Boolean(p.sansAbonnement),
      contactMoisInclus: p.contactMoisInclus ?? null, contactAbonnementCents: p.contactAbonnementCents ?? null,
      biTag: Boolean(p.biTag), outil: p.outil ?? null, isActive: !p.inactif,
      optionBraille: p.category === "nfc" || p.category === "keychain",
      optionLed: (p.category === "nfc" || p.category === "keychain") && p.withNfc && !p.biTag,
      optionGrattoir: p.category === "nfc",       // inactif : à activer dans l'admin une fois validé en vrai
    } });
    if (p.addons?.length) {
      await db.serviceAddon.createMany({ data: p.addons.map((a) => ({ businessId, serviceId: s.id, name: a.name, priceCents: a.priceCents })) });
    }
    n++;
  }
  for (const o of OFFRES) {                              // offres par défaut : chacune créée une seule fois
    if (!(await db.offer.findFirst({ where: { businessId, label: o.label }, select: { id: true } }))) {
      await db.offer.create({ data: { businessId, ...o } });
    }
  }
  await alignerVersionPrecedente(businessId);
  return n > 0;
}

/**
 * Amorçage de la boutique au démarrage (idempotent) : l'atelier SHW existe d'office, avec son pack NFC, et le
 * compte admin vient des variables d'environnement (ADMIN_EMAIL / ADMIN_PASSWORD) — aucune inscription publique.
 *
 * Variables : ADMIN_EMAIL, ADMIN_PASSWORD (min. 8 car.), SHOP_NAME (défaut « SHW3D »), SHOP_SLUG
 * (défaut « shw-3dlab »), SHOP_EMAIL (défaut ADMIN_EMAIL).
 */
export async function bootstrapShop() {
  const adminEmail = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD ?? "";
  const name = process.env.SHOP_NAME?.trim() || "SHW3D";
  const slug = process.env.SHOP_SLUG?.trim() || "shw-3dlab";
  const shopEmail = (process.env.SHOP_EMAIL ?? adminEmail).trim().toLowerCase();

  // 1. L'atelier (créé une fois ; jamais écrasé ensuite : les réglages du dashboard font foi)
  let business = await db.business.findUnique({ where: { slug } });
  if (!business) {
    if (!shopEmail) {
      console.warn("[bootstrap] ADMIN_EMAIL (ou SHOP_EMAIL) manquant : atelier non créé.");
      return;
    }
    business = await db.business.create({
      data: {
        name, slug, email: shopEmail, businessType: "studio",
        description: "Boutique officielle SHW 3DLAB : cartes NFC, porte-clés et pièces imprimées en 3D, fabriqués sur commande dans nos ateliers.",
        cancellationPolicy: "Annulation possible tant que la fabrication n'a pas commencé.",
      },
    });
    await db.businessSettings.create({ data: { businessId: business.id } });
    console.log(`[bootstrap] atelier « ${name} » créé (/b/${slug})`);
  }

  // 2. Le pack NFC configurable (seulement si l'atelier n'a encore aucun produit NFC)
  if (await ensureNfcPack(business.id)) console.log("[bootstrap] catalogue de base complété");

  // 3. Le compte admin : la variable d'environnement est la source de vérité du mot de passe
  if (!adminEmail || adminPassword.length < 8) {
    if (adminEmail || adminPassword) console.warn("[bootstrap] ADMIN_EMAIL / ADMIN_PASSWORD (8+ car.) incomplets : compte admin ignoré.");
    return;
  }
  let profile = await db.profile.findUnique({ where: { email: adminEmail } });
  if (!profile) {
    profile = await db.profile.create({
      data: {
        email: adminEmail, passwordHash: await bcrypt.hash(adminPassword, 10),
        fullName: "Administrateur", platformRole: "platform_admin",
      },
    });
    console.log("[bootstrap] compte admin créé");
  } else {
    const data: { passwordHash?: string; platformRole?: string } = {};
    if (!(await bcrypt.compare(adminPassword, profile.passwordHash))) data.passwordHash = await bcrypt.hash(adminPassword, 10);
    if (profile.platformRole !== "platform_admin") data.platformRole = "platform_admin";
    if (Object.keys(data).length > 0) {
      await db.profile.update({ where: { id: profile.id }, data });
      console.log("[bootstrap] compte admin mis à jour");
    }
  }
  await db.businessMember.upsert({
    where: { businessId_userId: { businessId: business.id, userId: profile.id } },
    create: { businessId: business.id, userId: profile.id, role: "owner" },
    update: {},
  });
}
