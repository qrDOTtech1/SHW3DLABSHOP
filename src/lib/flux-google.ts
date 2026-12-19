/** Flux Google Merchant : fonctions pures (testées). Livraison offerte en France, produits neufs fabriqués à la commande. */
export type ProduitFlux = { code: string | null; name: string; description: string | null; priceCents: number; compareAtCents?: number | null; image: string | null; autres?: string[] };

const echap = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
const prix = (c: number) => `${(c / 100).toFixed(2)} EUR`;
const absolu = (u: string, site: string) => (/^https?:\/\//.test(u) ? u : `${site}${u.startsWith("/") ? "" : "/"}${u}`);

export function fluxGoogle(produits: ProduitFlux[], site: string): string {
  const items = produits.filter((p) => p.code && p.priceCents > 0 && p.image).map((p) => {
    const desc = (p.description?.trim() || p.name).slice(0, 4900);
    return [
      "<item>",
      `<g:id>${echap(p.code!)}</g:id>`,
      `<g:title>${echap(`${p.name} - SHW3D`.slice(0, 150))}</g:title>`,
      `<g:description>${echap(desc)}</g:description>`,
      `<g:link>${echap(`${site}/produits/${p.code}`)}</g:link>`,
      `<g:image_link>${echap(absolu(p.image!, site))}</g:image_link>`,
      ...(p.autres ?? []).slice(0, 10).map((x) => `<g:additional_image_link>${echap(absolu(x, site))}</g:additional_image_link>`),
      "<g:availability>in_stock</g:availability>",
      // Prix réel uniquement : le prix barré des packs est la valeur des articles séparés, pas un ancien prix (règles Google).
      `<g:price>${prix(p.priceCents)}</g:price>`,
      "<g:brand>SHW3D</g:brand>",
      "<g:condition>new</g:condition>",
      "<g:identifier_exists>no</g:identifier_exists>",
      "<g:shipping><g:country>FR</g:country><g:service>Livraison offerte</g:service><g:price>0.00 EUR</g:price></g:shipping>",
      "</item>",
    ].join("");
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>SHW3D</title><link>${echap(site)}</link><description>Cartes de visite NFC et QR, présentoirs d'avis et objets imprimés en 3D, fabriqués en France.</description>${items.join("")}</channel></rss>\n`;
}
