import type { MetadataRoute } from "next";
import { SITE } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/dashboard", "/acces", "/portal", "/api", "/r/", "/cancel", "/b/*/portail", "/b/*/confirmed"] }],
    sitemap: `${SITE}/sitemap.xml`,
  };
}
