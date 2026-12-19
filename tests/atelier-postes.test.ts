import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
const f = vi.hoisted(() => ({ atelierPoste: { findUnique: vi.fn(), updateMany: vi.fn().mockResolvedValue({}), deleteMany: vi.fn(), create: vi.fn() } }));
vi.mock("server-only", () => ({})); vi.mock("@/lib/db", () => ({ db: f }));
const req = (a?: string) => new Request("https://x.fr", { headers: a ? { authorization: a } : {} }), J = "jeton-de-poste-suffisamment-long";
describe("postes 3DLAB reliés", () => {
  beforeEach(() => { f.atelierPoste.findUnique.mockReset(); vi.stubEnv("ATELIER_API_KEY", "cle-de-service-assez-longue"); });
  it("refuse sans jeton, jeton inconnu ou pas encore autorisé ; accepte un poste autorisé et la clé de service", async () => {
    const { posteAutorise } = await import("@/lib/nfc-render");
    expect(await posteAutorise(req())).toBe(false); expect(await posteAutorise(req("Bearer court"))).toBe(false);
    f.atelierPoste.findUnique.mockResolvedValue(null); expect(await posteAutorise(req(`Bearer ${J}`))).toBe(false);
    f.atelierPoste.findUnique.mockResolvedValue({ id: "p", autoriseLe: null, vuLe: null }); expect(await posteAutorise(req(`Bearer ${J}`))).toBe(false);
    f.atelierPoste.findUnique.mockResolvedValue({ id: "p", autoriseLe: new Date(), vuLe: null }); expect(await posteAutorise(req(`Bearer ${J}`))).toBe(true);
    expect(f.atelierPoste.findUnique).toHaveBeenLastCalledWith({ where: { empreinte: createHash("sha256").update(J).digest("hex") } });
    expect(await posteAutorise(req("Bearer cle-de-service-assez-longue"))).toBe(true);
    vi.stubEnv("ATELIER_API_KEY", ""); f.atelierPoste.findUnique.mockResolvedValue(null); expect(await posteAutorise(req("Bearer cle-de-service-assez-longue"))).toBe(false);
  });
  it("une demande ne reçoit qu'un code, jamais un accès", async () => {
    const { POST } = await import("@/app/api/atelier/appairage/route"), envoi = (b: unknown) => POST(new Request("https://x.fr", { method: "POST", body: JSON.stringify(b) }));
    expect((await envoi({ empreinte: "x" })).status).toBe(400);
    const r = await (await envoi({ nom: "Atelier <b>Hugo</b>", empreinte: "a".repeat(64) })).json(); expect(r.code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    expect(f.atelierPoste.create.mock.calls[0][0].data).toMatchObject({ nom: "Atelier bHugob" }); expect(f.atelierPoste.create.mock.calls[0][0].data.autoriseLe).toBeUndefined();
  });
  it("chaque route de l'atelier attend bien la vérification", () => {
    const lire = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((x) => x.isDirectory() ? lire(`${d}/${x.name}`) : x.name === "route.ts" ? [`${d}/${x.name}`] : []);
    for (const p of [...lire("src/app/api/atelier"), ...lire("src/app/api/nfc/worker")]) { const t = readFileSync(p, "utf8"); expect(t, p).toContain("await posteAutorise(request)"); }
  });
});
