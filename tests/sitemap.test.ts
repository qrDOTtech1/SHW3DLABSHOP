import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: { service: { findMany: vi.fn().mockResolvedValue([{ code: "carte-nfc-pro" }, { code: "carte-souvenir" }]) } } }));
vi.mock("@/lib/vitrine/etat", () => ({ pagesActives: vi.fn().mockResolvedValue(["services", "solution", "configurateur"]) }));
describe("plan du site", () => {
  it("contient les produits et les pages de la vitrine, et n'est jamais figé à la compilation", async () => {
    const m = await import("@/app/sitemap"), u = (await m.default()).map((x) => x.url);
    expect(m.dynamic).toBe("force-dynamic"); expect(new Set(u).size).toBe(u.length);
    for (const p of ["/produits/carte-nfc-pro", "/produits/carte-souvenir", "/services", "/solution", "/configurateur", "/creation-site", "/presentoir-avis-google", "/cartes-nfc", "/outils/lien-qr-code-avis-google", "/guides/demander-un-avis-google", "/cadeau-saint-valentin", "/cadeau-personnalise-chanson"]) expect(u).toContain(`https://shw3d.pro${p}`);
  });
});
