import { beforeEach, describe, expect, it, vi } from "vitest";
import { base, tables, vider } from "./fixtures/fausse-base";
import { defaultConfig } from "@/lib/nfc-catalog";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", async () => ({ db: (await import("./fixtures/fausse-base")).base }));
import { attenteRendu, enqueueRender } from "@/lib/nfc-render";
void base;

const il = (s: number) => new Date(Date.now() - s * 1000), cfg = (nom: string) => ({ ...defaultConfig("carte", "btp"), nom, lien: "https://shw3d.pro/r/exemple" });
const ordre = () => [...tables.nfcRender].filter((r) => r.status === "pending").sort((a, b) => Number(a.createdAt) - Number(b.createdAt)).map((r) => (r.params as { nom?: string })?.nom ?? r.hash);
describe("file des photos", () => {
  beforeEach(() => { process.env.SESSION_SECRET = "secret-de-test"; vider({ nfcRender: [] }); });
  it("le dernier dessin prend la place des brouillons du même visiteur, sans passer devant les autres", async () => {
    vider({ nfcRender: [{ hash: "avant", status: "pending", createdAt: il(90) }, { hash: "b1", status: "pending", createdAt: il(60) }, { hash: "autre", status: "pending", createdAt: il(50) }, { hash: "b2", status: "pending", createdAt: il(40) }] });
    await enqueueRender(cfg("Léa"), { remplace: ["b1", "b2", "inconnu"] });
    expect(ordre().slice(0, 3)).toEqual(["avant", "Léa", "autre"]); expect(ordre()).toHaveLength(5);
    await enqueueRender(cfg("Paul")); expect(ordre().at(-1)).toBe("Paul");
  });
  it("brouillon déjà en cours ou fini : rien ne bouge ; un dessin repris repasse devant", async () => {
    vider({ nfcRender: [{ hash: "b1", status: "working", createdAt: il(60) }, { hash: "autre", status: "pending", createdAt: il(50) }] });
    await enqueueRender(cfg("Léa"), { remplace: ["b1"] }); expect(ordre()).toEqual(["autre", "Léa"]);
    const lea = tables.nfcRender.find((r) => r.status === "pending" && r.hash !== "autre")!; await enqueueRender(cfg("Paul"), { remplace: [lea.hash as string] }); expect(ordre()).toEqual(["autre", "Paul", "Léa"]);
    const paul = tables.nfcRender.find((r) => (r.params as { nom?: string })?.nom === "Paul")!; await enqueueRender(cfg("Léa"), { remplace: [paul.hash as string] }); expect(ordre()).toEqual(["autre", "Léa", "Paul"]);
  });
  it("temps restant : durées mesurées, rien si l'atelier ne répond pas", async () => {
    const moi = { status: "pending", createdAt: il(5), claimedAt: null };
    vider({ nfcRender: [{ hash: "x", status: "pending", createdAt: il(9) }, { hash: "vieux", status: "done", claimedAt: il(4000), updatedAt: il(3980) }] }); expect(await attenteRendu(moi)).toBe(0);
    vider({ nfcRender: [{ hash: "x", status: "pending", createdAt: il(9) }, { hash: "f", status: "done", claimedAt: il(40), updatedAt: il(20) }, { hash: "w", status: "working", createdAt: il(30), claimedAt: il(5) }] });
    const s = await attenteRendu(moi); expect(s).toBeGreaterThan(50); expect(s).toBeLessThan(58);
    expect(await attenteRendu({ status: "working", createdAt: il(30), claimedAt: il(5) })).toBeLessThan(17);
  });
});
