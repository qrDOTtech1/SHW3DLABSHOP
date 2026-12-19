import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import sharp from "sharp";
vi.mock("server-only", () => ({}));
import { svgVersPng } from "@/lib/logo-svg";

describe("logo SVG converti en PNG pour l'atelier", () => {
  it("net, transparent, aux bonnes proportions", async () => {
    const png = await svgVersPng(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 60"><rect width="40" height="60" fill="#c00"/><circle cx="75" cy="30" r="22" fill="#036"/></svg>'));
    const m = await sharp(png!).metadata();
    expect(m.format).toBe("png"); expect(Math.max(m.width!, m.height!)).toBeGreaterThanOrEqual(1500); expect(m.width! / m.height!).toBeCloseTo(100 / 60, 1);
    const { data, info } = await sharp(png!).raw().toBuffer({ resolveWithObject: true });
    const alpha = (x: number, y: number) => data[(Math.round(y * info.height) * info.width + Math.round(x * info.width)) * info.channels + 3];
    expect(alpha(0.2, 0.5)).toBe(255); expect(alpha(0.46, 0.5)).toBe(0); expect(alpha(0.75, 0.5)).toBe(255);
  });
  it("fichier cassé, vide ou déguisé : refusé", async () => {
    for (const t of ["<svg", "pas une image", '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"/>']) expect(await svgVersPng(Buffer.from(t)), t).toBeNull();
  });
  it("un SVG piégé ne lit aucun fichier du serveur et ne l'épuise pas", async () => {
    const base = "<svg xmlns='http://www.w3.org/2000/svg' xmlns:xlink='http://www.w3.org/1999/xlink' width='200' height='200'>";
    const secret = path.resolve("public/brand/apple-touch-icon.png").replace(/\\/g, "/");
    for (const h of [`file:///${secret}`, secret, "http://127.0.0.1:9/x.png"]) expect(await svgVersPng(Buffer.from(`${base}<image xlink:href='${h}' width='200' height='200'/></svg>`)), h).toBeNull();
    const dtd = `<?xml version="1.0"?><!DOCTYPE svg [<!ENTITY a "aaaaaaaaaa">${"bcdefghi".split("").map((c, i) => `<!ENTITY ${c} "${`&${"abcdefgh"[i]};`.repeat(10)}">`).join("")}]>${base}<text y="50">&i;</text></svg>`, t0 = Date.now();
    await svgVersPng(Buffer.from(dtd)); expect(Date.now() - t0).toBeLessThan(9000);
  }, 20_000);
});
