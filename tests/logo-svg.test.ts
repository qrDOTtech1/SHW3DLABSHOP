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
});
