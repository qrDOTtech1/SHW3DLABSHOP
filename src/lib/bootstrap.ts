import bcrypt from "bcryptjs";
import { db } from "@/lib/db";

const JOUR = 1440;

/** Catalogue de base (code stable -> produit). Un produit manquant est créé ; un produit existant n'est JAMAIS
 *  modifié (prix, textes et activation se règlent ensuite dans le back-office). */
const CATALOGUE = [
  { code: "carte-nfc", name: "Carte de visite NFC", category: "nfc", withNfc: true, priceCents: 2900, compareAtCents: 3900,
    description: "Imprimée en 3D à ton nom, puce NFC intégrée : un contact du téléphone ouvre ton site, tes avis ou ton Instagram.",
    addons: [{ name: "Puce anti-métal (pose sur support métallique)", priceCents: 300 }] },
  { code: "carte-qr", name: "Carte de visite QR code", category: "nfc", withNfc: false, priceCents: 1500, compareAtCents: 1900,
    description: "La même carte imprimée en 3D, avec un QR code au dos au lieu de la puce : l'essentiel, à petit prix.", addons: [] },
  { code: "porte-cle-nfc", name: "Porte-clé NFC", category: "keychain", withNfc: true, priceCents: 1900, compareAtCents: 2500,
    description: "Toujours sur toi : ton lien d'un simple contact. 9 formes, ton nom, ton pictogramme, tes couleurs.", addons: [] },
  { code: "porte-cle-qr", name: "Porte-clé QR code", category: "keychain", withNfc: false, priceCents: 1200, compareAtCents: 1500,
    description: "Le porte-clé personnalisé avec QR code : parfait à offrir ou pour toute une équipe.", addons: [] },
  { code: "porte-cartes-nfc", name: "Porte-cartes de bureau NFC", category: "card_holder", withNfc: true, priceCents: 3400, compareAtCents: 4500,
    description: "Sur ton comptoir ou ton bureau : tes cartes à portée de main, et ton lien d'un geste grâce à la puce.", addons: [] },
] as const;

const OFFRES = [
  { label: "−10 % dès 3 exemplaires", kind: "quantite", minQuantity: 3, discountPercent: 10, sortOrder: 0 },
  { label: "−20 % dès 10 exemplaires", kind: "quantite", minQuantity: 10, discountPercent: 20, sortOrder: 1 },
  { label: "Porte-clé QR offert dès 49 €", kind: "cadeau", minTotalCents: 4900, giftLabel: "Porte-clé QR personnalisé offert", sortOrder: 2 },
] as const;

/** Crée les produits manquants du catalogue de base (et les offres par défaut si la boutique n'en a aucune). */
export async function ensureNfcPack(businessId: string) {
  let n = 0;
  for (const p of CATALOGUE) {
    const existe = await db.service.findFirst({ where: { businessId, code: p.code }, select: { id: true } });
    if (existe) continue;
    const s = await db.service.create({ data: {
      businessId, code: p.code, name: p.name, category: p.category, withNfc: p.withNfc, description: p.description,
      priceCents: p.priceCents, compareAtCents: p.compareAtCents, durationMinutes: 3 * JOUR,
      depositType: "fixed", depositValue: 0, rebookAfterDays: 90,
    } });
    if (p.addons.length) {
      await db.serviceAddon.createMany({ data: p.addons.map((a) => ({ businessId, serviceId: s.id, name: a.name, priceCents: a.priceCents })) });
    }
    n++;
  }
  if ((await db.offer.count({ where: { businessId } })) === 0) {
    await db.offer.createMany({ data: OFFRES.map((o) => ({ businessId, ...o })) });
  }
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
