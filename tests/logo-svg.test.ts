import { describe, expect, it, vi } from "vitest";
import sharp from "sharp";
vi.mock("server-only", () => ({}));
import { SVG_MAX, svgSur, svgVersPng } from "@/lib/logo-svg";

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
  it("aucune adresse extérieure, rien d'exécutable, pas de bombe ni de fichier énorme", async () => {
    const svg = (x: string, avant = "") => `${avant}<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 10 10"><rect width="5" height="5"/>${x}</svg>`;
    for (const x of ['<image href="https://pirate.fr/x.png"/>', '<image xlink:href="file:///etc/passwd"/>', "<image href='//pirate.fr/x.png'/>", '<use href="autre.svg#a"/>', '<image href="data:image/svg+xml;base64,AA"/>',
      "<script>1</script>", '<rect onload="x()"/>', "<foreignObject/>", "<style>@import 'x.css';</style>", '<rect fill="url(https://pirate.fr/x)"/>', "<style>rect{fill:url(x.svg#a)}</style>"]) {
      expect(svgSur(svg(x)), x).toBe(false); expect(await svgVersPng(Buffer.from(svg(x))), x).toBeNull();
    }
    expect(svgSur(svg("&a;", '<!DOCTYPE svg [<!ENTITY a "aaaa">]>'))).toBe(false);
    expect(await svgVersPng(Buffer.from(svg(`<!--${"x".repeat(SVG_MAX)}-->`)))).toBeNull();
  });
  it("les SVG courants des logiciels de dessin passent", async () => {
    const t = '<?xml version="1.0"?><!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd"><svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="200" height="80"><defs><linearGradient id="g"><stop stop-color="#c00"/></linearGradient><path id="p" d="M0 0h40v40H0z"/></defs><a xlink:href="https://exemple.fr"><use xlink:href="#p" fill="url(#g)"/></a><rect x="80" width="60" height="60" style="fill:url(\'#g\')"/></svg>';
    expect(svgSur(t)).toBe(true); expect(await svgVersPng(Buffer.from(t))).not.toBeNull();
  });
});
