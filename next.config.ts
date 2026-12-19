import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [{ protocol: "https", hostname: "**" }],
  },
  // pdfkit resolves its .afm font metrics relative to its own __dirname at
  // runtime. If webpack bundles it into .next/server/chunks, that path no
  // longer points at node_modules/pdfkit/js/data. Keep it external so it's
  // require()'d straight from node_modules instead.
  serverExternalPackages: ["pdfkit"],
  // nouvelle vitrine : moteur 3D, modèles, images et polices ont un nom unique par version, le navigateur les garde
  async headers() {
    return [{ source: "/vitrine/:fichier(.*\\.(?:js|webp|svg|woff2))", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] }];
  },
  // onglet Emails : pièces jointes jusqu'à 10 Mo envoyées par action serveur
  experimental: { serverActions: { bodySizeLimit: "12mb" } },
};

export default nextConfig;
