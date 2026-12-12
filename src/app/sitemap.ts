import type { MetadataRoute } from "next";
import { METIERS } from "@/lib/metiers";
import { SHOP_SLUG, SITE } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  const maj = new Date();
  return [
    { url: `${SITE}/`, lastModified: maj, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE}/b/${SHOP_SLUG}`, lastModified: maj, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE}/bi-tag`, lastModified: maj, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE}/pourquoi-shw3d`, lastModified: maj, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE}/cartes-nfc`, lastModified: maj, changeFrequency: "monthly", priority: 0.8 },
    ...METIERS.map((m) => ({ url: `${SITE}/cartes-nfc/${m.slug}`, lastModified: maj, changeFrequency: "monthly" as const, priority: 0.7 })),
    ...["mentions-legales", "cgv", "confidentialite"].map((p) => ({ url: `${SITE}/legal/${p}`, priority: 0.2 })),
  ];
}
