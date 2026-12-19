import { afterEach, describe, expect, it, vi } from "vitest";
import { sourceVisite } from "@/lib/source-visite";
vi.mock("server-only", () => ({})); vi.mock("@/lib/db", () => ({ db: {} }));
import { MESURE } from "@/lib/vitrine/rendu";

type Cas = [string, string, string | null, string | null, boolean];        // adresse, référent, déjà retenu, source attendue sur une page vue, nouvelle visite
const CAS: Cas[] = [
  ["?src=colle-01", "", null, "colle-01", true], ["?src=TikTok", "https://www.tiktok.com/", null, "tiktok", true], ["?src=a&utm_source=b", "", null, "a", true], ["?utm_source=b", "https://google.com/", null, "b", true],
  ["?src=<script>", "", null, "direct", true], ["?src=" + "a".repeat(31), "https://google.com/x", null, "google.com", true], ["", "https://google.com/x", null, "google.com", true], ["", "", null, "direct", true],
  ["", "https://shw3d.pro/boutique", "colle-01", null, false], ["", "", "colle-01", "colle-01", true],
];
function navigateur(search: string, referrer: string, retenu: string | null) {
  const memoire = new Map<string, string>(retenu ? [["shw-src", retenu]] : []), envois: Promise<string>[] = [];
  vi.stubGlobal("location", { search, host: "shw3d.pro", pathname: "/" }); vi.stubGlobal("document", { referrer }); vi.stubGlobal("matchMedia", () => ({ matches: true }));
  vi.stubGlobal("sessionStorage", { getItem: (k: string) => memoire.get(k) ?? null, setItem: (k: string, v: string) => memoire.set(k, v) }); vi.stubGlobal("navigator", { sendBeacon: (_u: string, b: Blob) => envois.push(b.text()) });
  return { memoire, envois };
}
describe("source de la visite", () => {
  afterEach(() => vi.unstubAllGlobals());
  it.each(CAS)("%s depuis « %s » (retenu : %s) → %s", async (search, ref, retenu, source, nouvelle) => {
    const { envois } = navigateur(search, ref, retenu); expect(sourceVisite("vue")).toEqual({ source, nouvelle });
    const b = navigateur(search, ref, retenu); new Function(MESURE.replace(/<\/?script>/g, ""))(); expect(b.envois).toHaveLength(1); expect(JSON.parse(await b.envois[0])).toMatchObject({ type: "vue", source, nouvelle }); void envois;
  });
  it("la commande porte la source de l'autocollant, même plusieurs pages plus loin", () => {
    navigateur("", "https://shw3d.pro/produits/carte-nfc-pro", "colle-01"); expect(sourceVisite("commande_debut").source).toBe("colle-01");
  });
});
