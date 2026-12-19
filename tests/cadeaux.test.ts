import { existsSync } from "node:fs";
import { expect, it } from "vitest";
import { CADEAUX, imageSouvenir, IMAGES_SOUVENIR, type CleSouvenir } from "@/lib/cadeaux";

it("pages cadeau : images présentes et décrites, textes sans marque de musique ni promesse", () => {
  for (const m of Object.keys(IMAGES_SOUVENIR) as CleSouvenir[]) { for (const v of ["dessus", "situation"] as const) expect(existsSync(`public${imageSouvenir(m, v)}`)).toBe(true); expect(IMAGES_SOUVENIR[m].alt.length).toBeGreaterThan(40); }
  for (const c of CADEAUX) {
    const t = JSON.stringify(c); expect(t).not.toMatch(/spotify|deezer|youtube|apple music|à vie|garanti/i); expect(t).not.toMatch(/sans abonnement|\d+\s*€/i);          // dits par la base seulement
    expect(c.titre.length).toBeLessThanOrEqual(52); expect(c.h1.length).toBeLessThanOrEqual(45); expect(c.description.length).toBeLessThanOrEqual(165); expect(existsSync(`src/app${c.autre[1]}/page.tsx`)).toBe(true);
  }
});
