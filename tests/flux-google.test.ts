import { describe, it, expect } from "vitest";
import { fluxGoogle } from "@/lib/flux-google";

describe("flux Google Merchant", () => {
  const xml = fluxGoogle([
    { code: "presentoir-avis", name: "Présentoir avis Google NFC", description: "Pour le comptoir & la caisse", priceCents: 2900, image: "/nfc-photos/p.jpg" },
    { code: "pack-artisan", name: "Pack Artisan", description: null, priceCents: 6900, compareAtCents: 11800, image: "https://cdn.x/p.jpg" },
    { code: "sans-image", name: "X", description: null, priceCents: 900, image: null },
  ], "https://shw3d.pro");
  it("XML valide avec prix, lien et image absolus", () => {
    expect(xml.startsWith('<?xml version="1.0"')).toBe(true);
    expect(xml).toContain("<g:price>29.00 EUR</g:price>");
    expect(xml).toContain("<g:link>https://shw3d.pro/produits/presentoir-avis</g:link>");
    expect(xml).toContain("<g:image_link>https://shw3d.pro/nfc-photos/p.jpg</g:image_link>");
    expect(xml).toContain("Pour le comptoir &amp; la caisse");
  });
  it("prix réel sans prix barré, produits sans image exclus", () => {
    expect(xml).toContain("<g:price>69.00 EUR</g:price>");
    expect(xml).not.toContain("sale_price");
    expect(xml).not.toContain("sans-image");
  });
});
