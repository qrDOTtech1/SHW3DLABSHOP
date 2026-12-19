import type { MetadataRoute } from "next";
import { METIERS } from "@/lib/metiers";
import { METIERS_PRESENTOIR, URL_PRESENTOIR } from "@/lib/presentoir";
import { GUIDES } from "@/lib/guides";
import { CADEAUX, imageSouvenir } from "@/lib/cadeaux";
import { publies } from "@/lib/blog";
import { SHOP_SLUG, SITE } from "@/lib/seo";
import { db } from "@/lib/db";
import { pagesActives } from "@/lib/vitrine/etat";

// Calculé à chaque lecture : fabriqué à la compilation, sans base de données, il perdait les produits après chaque mise en ligne
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const maj = new Date();
  const produits = await db.service.findMany({ where: { isActive: true, code: { not: null }, business: { slug: SHOP_SLUG }, NOT: { code: { startsWith: "offre-" } } }, select: { code: true } }).catch(() => []);
  const neuves = (await pagesActives().catch(() => [])) as string[];
  return [
    ...(["services", "solution", "configurateur"] as const).filter((p) => neuves.includes(p)).map((p) => ({ url: `${SITE}/${p}`, lastModified: maj, changeFrequency: "monthly" as const, priority: 0.8 })),
    { url: `${SITE}/`, lastModified: maj, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE}/b/${SHOP_SLUG}`, lastModified: maj, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE}/bi-tag`, lastModified: maj, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE}/creation-site`, lastModified: maj, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE}/pourquoi-shw3d`, lastModified: maj, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE}/a-propos`, lastModified: maj, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE}/impression-3d-sur-mesure`, lastModified: maj, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE}/reparation-piece-3d`, lastModified: maj, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE}${URL_PRESENTOIR}`, lastModified: maj, changeFrequency: "weekly", priority: 0.9 },
    ...METIERS_PRESENTOIR.map((m) => ({ url: `${SITE}${URL_PRESENTOIR}/${m.slug}`, lastModified: maj, changeFrequency: "monthly" as const, priority: 0.8 })),
    ...CADEAUX.map((c) => ({ url: `${SITE}/${c.slug}`, lastModified: maj, changeFrequency: "monthly" as const, priority: 0.8, images: [imageSouvenir(c.photo, "situation"), ...c.modeles.map((m) => imageSouvenir(m))].map((x) => SITE + x) })),
    { url: `${SITE}/cartes-nfc`, lastModified: maj, changeFrequency: "monthly", priority: 0.8 },
    ...produits.map((p) => ({ url: `${SITE}/produits/${p.code}`, lastModified: maj, changeFrequency: "weekly" as const, priority: 0.8 })),
    { url: `${SITE}/blog`, lastModified: maj, changeFrequency: "weekly", priority: 0.6 },
    ...publies().map((a) => ({ url: `${SITE}/blog/${a.slug}`, lastModified: maj, changeFrequency: "monthly" as const, priority: 0.7 })),
    { url: `${SITE}/outils/lien-qr-code-avis-google`, lastModified: "2026-12-19", changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE}/guides`, lastModified: maj, changeFrequency: "monthly", priority: 0.6 },
    ...GUIDES.map((g) => ({ url: `${SITE}/guides/${g.slug}`, lastModified: g.maj, changeFrequency: "monthly" as const, priority: 0.7 })),
    ...METIERS.map((m) => ({ url: `${SITE}/cartes-nfc/${m.slug}`, lastModified: maj, changeFrequency: "monthly" as const, priority: 0.7 })),
    ...["mentions-legales", "cgv", "confidentialite"].map((p) => ({ url: `${SITE}/legal/${p}`, priority: 0.2 })),
  ];
}
