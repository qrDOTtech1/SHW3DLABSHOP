import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { altVitrine, CODES_IMAGES, imagesProduit, photosFiche, photosVisibles } from "@/lib/images-produits";
import { fluxGoogle } from "@/lib/flux-google";

describe("images des produits", () => {
  const tous = CODES_IMAGES.flatMap((c) => imagesProduit(c));
  it("chaque produit en vente a 4 images ou plus, en trois formats, la taille annoncée et 1200 px au moins", async () => {
    const gamme = Object.keys(JSON.parse(readFileSync("vitrine/pages/donnees.json", "utf8")).galerie).filter((c) => !c.startsWith("offre-"));
    for (const c of gamme) expect(imagesProduit(c).length, c).toBeGreaterThanOrEqual(4);
    for (const x of tous) { expect(existsSync(`public${x.src}`), x.src).toBe(true); const m = await sharp(`public${x.src}`).metadata(); expect([m.width, m.height], x.src).toEqual([x.l, x.h]); expect(m.width).toBeGreaterThanOrEqual(1200); }
    for (const c of CODES_IMAGES) expect(new Set(imagesProduit(c).map((x) => (x.l / x.h).toFixed(2))).size, c).toBe(3);
  }, 30_000);
  it("textes alternatifs : décrivent l'objet, jamais le logo Google ni une photo de client", () => {
    for (const x of tous) { expect(x.alt.length, x.src).toBeGreaterThan(30); expect(x.alt.length, x.alt).toBeLessThan(150); expect(x.alt).not.toMatch(/logo google|photo|client/i); }
    for (const f of readdirSync("vitrine/sources/photos").map((f) => f.replace(".webp", "")).filter((f) => !["apex", "homedeck", "piece", "bulle", "coeur"].includes(f))) expect(altVitrine(f), f).not.toBe("");
  });
  it("aucun fichier oublié, section visible sur la fiche", () => {
    expect(new Set(readdirSync("public/photos-produits"))).toEqual(new Set(tous.map((x) => x.src.split("/").pop())));
    for (const c of CODES_IMAGES) { const n = photosVisibles(c).length; expect(n, c).toBeGreaterThanOrEqual(1); expect(photosFiche(c).match(/<img /g)).toHaveLength(n); }
    expect(photosFiche("inconnu")).toBe("");
  });
  it("flux Google : image principale et images en plus", () => {
    const [une, ...autres] = imagesProduit("presentoir-avis").map((x) => x.src), x = fluxGoogle([{ code: "presentoir-avis", name: "P", description: null, priceCents: 2900, image: une, autres }], "https://shw3d.pro");
    expect(x).toContain(`<g:image_link>https://shw3d.pro${une}</g:image_link>`); expect(x.match(/<g:additional_image_link>/g)).toHaveLength(autres.length);
  });
});
