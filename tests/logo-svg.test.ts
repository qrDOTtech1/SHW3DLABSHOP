import http from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { pathToFileURL } from "node:url";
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
  const svg = (x: string, avant = "") => `${avant}<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="200" height="200">${x}</svg>`;
  it("morceau de logo rangé ailleurs, entités dangereuses, fichier énorme : refusés", async () => {
    for (const x of ['<image href="https://pirate.fr/x.png"/>', '<image xlink:href="file:///etc/passwd"/>', "<image href='//pirate.fr/x.png'/>", '<use href="autre.svg#a"/>', '<image href="data:image/svg+xml;base64,AA"/>'])
      expect(await svgVersPng(Buffer.from(svg(`<rect width="5" height="5"/>${x}`))), x).toBeNull();
    for (const d of ['<!ENTITY a SYSTEM "file:///etc/passwd">', '<!ENTITY a "aaaa"><!ENTITY b "&a;&a;&a;">', '<!ENTITY % p "x">', '<!ENTITY a PUBLIC "x" "http://pirate.fr">'])
      expect(svgSur(svg("<rect/>", `<!DOCTYPE svg [${d}]>`)), d).toBe(false);
    expect(await svgVersPng(Buffer.from(svg(`<!--${"x".repeat(SVG_MAX)}--><rect width="9" height="9"/>`)))).toBeNull();
  });
  it("le convertisseur ne contacte personne et ne lit aucun fichier, même sans notre filtre", async () => {
    let appels = 0; const s = http.createServer((_, r) => { appels++; r.end("x"); }); await new Promise<void>((ok) => s.listen(0, "127.0.0.1", ok));
    const u = `http://127.0.0.1:${(s.address() as AddressInfo).port}/a`, image = pathToFileURL(path.resolve("public/brand/apple-touch-icon.png")).href;
    for (const x of [`<image href="${u}"/>`, `<image href="${image}" width="200" height="200"/>`, `<use href="${u}#a"/>`, `<style>@import url(${u});@font-face{font-family:a;src:url(${u})}</style><text y="50" font-family="a">a</text>`, `<script>fetch("${u}")</script>`, `<rect width="9" height="9" onload="x()" fill="url(${u})"/>`]) {
      const p = await sharp(Buffer.from(svg(x))).ensureAlpha().png().toBuffer().catch(() => null); if (x.includes(image) && p) expect((await sharp(p).stats()).channels[3].max, x).toBe(0);
    }
    s.close(); expect(appels).toBe(0);
  }, 20_000);
  it("exports d'Illustrator et de Figma acceptés", async () => {
    const ai = svg('<switch><foreignObject requiredExtensions="&ns_ai;" width="1" height="1"/><g><circle cx="100" cy="100" r="60"/></g></switch>', '<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd" [<!ENTITY ns_ai "http://ns.adobe.com/AdobeIllustrator/10.0/">]>');
    const figma = svg("<style>@font-face{font-family:z;src:url(data:font/woff2;base64,AAAA)}</style><circle cx='100' cy='100' r='60'/>");
    for (const t of [ai, figma]) expect(await svgVersPng(Buffer.from(t)), t.slice(0, 80)).not.toBeNull();
  });
  it("les SVG courants des logiciels de dessin passent", async () => {
    const t = '<?xml version="1.0"?><!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd"><svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="200" height="80"><defs><linearGradient id="g"><stop stop-color="#c00"/></linearGradient><path id="p" d="M0 0h40v40H0z"/></defs><a xlink:href="https://exemple.fr"><use xlink:href="#p" fill="url(#g)"/></a><rect x="80" width="60" height="60" style="fill:url(\'#g\')"/></svg>';
    expect(svgSur(t)).toBe(true); expect(await svgVersPng(Buffer.from(t))).not.toBeNull();
  });
});
