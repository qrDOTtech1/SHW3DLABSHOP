import { beforeEach, describe, it, expect, vi } from "vitest";
import { aParis, blocagesGeneraux, classerErreur, composerEmail, configEnvoi, etatPage, jetonValide, lireReponse, prochainEmail, santeEnvois, vraieVisite } from "@/lib/demo-site/envoi";

const faux = vi.hoisted(() => ({
  demoSite: { findUnique: vi.fn(), updateMany: vi.fn(), findMany: vi.fn(), count: vi.fn() }, demoReglages: { upsert: vi.fn(), updateMany: vi.fn(), update: vi.fn() },
  demoEnvoi: { findMany: vi.fn() }, creerTransport: vi.fn(), retirer: vi.fn(), interet: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: faux }));
vi.mock("nodemailer", () => ({ default: { createTransport: faux.creerTransport } }));

const MARDI = new Date("2026-12-15T10:00:00Z"), J = 86_400_000;
const ENV = { DEMO_ENVOI: "1", PROSPECTION_SMTP_URL: "smtps://u:p@mail.exemple.fr:465", PROSPECTION_FROM: "Steven - SHW3D <steven@shw3d.pro>" };

describe("démos : garde-fous d'envoi", () => {
  it("coupé par défaut ; même canal que la prospection des cartes", () => {
    expect(configEnvoi({ RESEND_API_KEY: "x" }).manque).toEqual(["DEMO_ENVOI=1"]);
    expect(configEnvoi({ DEMO_ENVOI: "1" }).pret).toBe(false);
    expect(configEnvoi({ ...ENV, DEMO_ENVOI: "true" }).pret).toBe(false);
    expect(configEnvoi(ENV)).toMatchObject({ pret: true, canal: "boîte mail" });
    expect(configEnvoi({ DEMO_ENVOI: "1", RESEND_API_KEY: "x" })).toMatchObject({ pret: true, canal: "Resend" });
    expect(configEnvoi(ENV).limite).toBe(10); expect(configEnvoi({ ...ENV, DEMO_LIMITE_JOUR: "0" }).limite).toBe(0); expect(configEnvoi({ ...ENV, DEMO_LIMITE_JOUR: "abc" }).limite).toBe(10);
    expect(classerErreur({ statut: 422, message: "Resend 422 : Invalid `to` field" })).toBe("refus");
    expect(classerErreur({ statut: 429 })).toBe("panne"); expect(classerErreur({ statut: 403 })).toBe("panne"); expect(classerErreur({ statut: 500 })).toBe("incertain");
  });
  it("jours ouvrés, 9 h à 18 h à Paris, limite du jour, arrêt", () => {
    const b = (maintenant: Date, x = {}, env = {}) => blocagesGeneraux({ config: configEnvoi({ ...ENV, ...env }), maintenant, envoyesJour: 0, arrete: false, ...x }).length;
    expect(b(MARDI)).toBe(0); expect(b(new Date("2026-12-15T07:59:00Z"))).toBe(1); expect(b(new Date("2026-12-15T08:00:00Z"))).toBe(0); expect(b(new Date("2026-12-15T17:00:00Z"))).toBe(1);
    const samedi = new Date("2026-12-19T10:00:00Z"), dimanche = new Date("2026-12-20T10:00:00Z");
    expect(b(samedi)).toBe(1); expect(b(samedi, {}, { DEMO_SAMEDI: "1" })).toBe(0); expect(b(dimanche, {}, { DEMO_SAMEDI: "1" })).toBe(1);
    expect(b(MARDI, { envoyesJour: 10 })).toBe(1); expect(b(MARDI, { arrete: true })).toBe(1);
    expect(aParis(new Date("2026-07-14T22:30:00Z"))).toEqual({ jour: "2026-07-15", semaine: 3, heure: 0 });
  });
  it("une proposition validée, une seule relance après 5 jours sans réponse", () => {
    const d = { statut: "pret", email: "a@b.fr", valideLe: MARDI, envoyeLe: null, relanceLe: null, reponseLe: null, expireLe: new Date(+MARDI + 30 * J) };
    const o = { maintenant: MARDI, oppose: false };
    expect(prochainEmail(d, o)).toEqual({ type: "premier" });
    for (const [x, y] of [[{ statut: "trouve" }, {}], [{ valideLe: null }, {}], [{ envoyeLe: MARDI }, {}], [{}, { oppose: true }], [{}, { emailDejaVise: true }], [{ email: "" }, {}]] as const) expect(prochainEmail({ ...d, ...x }, { ...o, ...y })).toHaveProperty("non");
    const e = { ...d, statut: "vu", envoyeLe: new Date(+MARDI - 5 * J) };
    expect(prochainEmail(e, o)).toEqual({ type: "relance" });
    for (const x of [{ envoyeLe: new Date(+MARDI - 5 * J + 1) }, { relanceLe: MARDI }, { reponseLe: MARDI }, { expireLe: MARDI }, { statut: "interesse" }, { statut: "retire" }, { statut: "ecarte" }, { statut: "expire" }]) expect(prochainEmail({ ...e, ...x }, o)).toHaveProperty("non");
    expect(prochainEmail(e, { ...o, aRepondu: true })).toHaveProperty("non");
  });
  it("arrêt au-delà de 5 % sur les 100 derniers", () => {
    const s = (ko: number, n: number) => santeEnvois([...Array(ko).fill("rebond"), ...Array(n - ko).fill("ok")]).arreter;
    expect(s(5, 100)).toBe(false); expect(s(6, 100)).toBe(true); expect(s(1, 4)).toBe(false); expect(s(2, 20)).toBe(true); expect(s(0, 0)).toBe(false);
    expect(santeEnvois([...Array(100).fill("ok"), ...Array(50).fill("refus")]).arreter).toBe(false);
  });
  it("erreurs SMTP : refus, panne, ou issue inconnue jamais renvoyée", () => {
    expect(classerErreur({ code: "EENVELOPE", responseCode: 550, command: "RCPT TO" })).toBe("refus"); expect(classerErreur({ code: "EENVELOPE", responseCode: 451, command: "RCPT TO" })).toBe("panne");
    expect(classerErreur({ code: "EAUTH", responseCode: 535, command: "AUTH PLAIN" })).toBe("panne"); expect(classerErreur({ code: "EENVELOPE", responseCode: 553, command: "MAIL FROM" })).toBe("panne");
    expect(classerErreur({ code: "ETIMEDOUT", command: "CONN", message: "Timeout" })).toBe("incertain"); expect(classerErreur({ code: "ESOCKET", command: "CONN", message: "connect ECONNREFUSED" })).toBe("panne");
  });
});

describe("démos : textes", () => {
  const d = { jeton: "a".repeat(32), nom: "Toitures <Martin>", ville: "Le Mans", telephone: "0243000000", emailPage: "https://toitures-martin.fr/contact", expireLe: new Date("2027-01-14T10:00:00Z") };
  it("première proposition : toutes les mentions, rien d'inventé ni de critique", () => {
    const m = composerEmail(d, "premier");
    for (const x of ["Je m'appelle Steven, de SHW3D", "depuis 2016", "de ma propre initiative", "informations professionnelles publiques", "sans votre logo ni vos photos", d.emailPage, `/proposition/${d.jeton}`, "30 jours", "14 janvier 2027", `/proposition/${d.jeton}/supprimer`, "cartes de visite NFC imprimées en 3D"]) expect(m.texte).toContain(x);
    expect(m.entetes["List-Unsubscribe"]).toContain(`/${d.jeton}/supprimer>`); expect(m.entetes["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
    expect(m.html).not.toContain("<Martin>"); expect(m.html).toContain(`<a href="${d.emailPage}">`);
  });
  it("les deux messages : vous, ni point médian, ni tutoiement, ni jugement", () => {
    for (const t of ["premier", "relance"] as const) {
      const { texte, objet } = composerEmail(d, t);
      expect(texte + objet).not.toMatch(/·|undefined|null|\b(tu|toi|ton|tes)\b|moche|vieux|vieill|dépassé|obsolète|défaut|mauvais|https manquant/i);
      expect(texte).toContain("/supprimer"); expect(texte.length).toBeLessThan(1400);
    }
  });
});

describe("démos : page publique", () => {
  const ouvert = { statut: "envoye", envoyeLe: MARDI, expireLe: new Date(+MARDI + J) };
  it("visible, fermée ou inconnue", () => {
    expect(etatPage(ouvert, MARDI)).toBe("visible"); expect(etatPage({ ...ouvert, statut: "interesse" }, MARDI)).toBe("visible");
    for (const x of [{ statut: "retire" }, { statut: "expire" }, { statut: "ecarte" }, { expireLe: MARDI }]) expect(etatPage({ ...ouvert, ...x }, MARDI)).toBe("fermee");
    expect(etatPage({ ...ouvert, statut: "pret", envoyeLe: null }, MARDI)).toBe("inconnue"); expect(etatPage(null, MARDI)).toBe("inconnue");
    expect(jetonValide("a".repeat(32))).toBe(true); expect(jetonValide("apercu")).toBe(false); expect(jetonValide("a".repeat(31) + "%")).toBe(false);
  });
  const form = (o: Record<string, string>) => lireReponse(new Map(Object.entries(o)));
  it("formulaire : un refus l'emporte, le reste est borné", () => {
    expect(form({ reponse: "retirer" })).toEqual({ action: "retirer" }); expect(form({ "List-Unsubscribe": "One-Click", reponse: "interesse" })).toEqual({ action: "retirer" });
    expect(form({ reponse: "interesse", message: " ok ", rappel: "06" })).toEqual({ action: "interesse", message: "ok", rappel: "06" });
    expect(form({ reponse: "autre" }).action).toBe("invalide"); expect(form({}).action).toBe("invalide");
    const g = form({ reponse: "interesse", message: "x".repeat(9999) }); expect(g.action === "interesse" && g.message.length).toBe(2000);
  });
  const H = (o: Record<string, string>) => new Headers({ "user-agent": "Mozilla/5.0 (Windows NT 10.0) Chrome/130", "accept-language": "fr", ...o });
  it("vue : ni robot, ni analyseur de liens, ni HEAD, ni préchargement", () => {
    const v = (entetes: Headers, x = {}) => vraieVisite({ methode: "GET", entetes, envoyeLe: new Date(+MARDI - J), maintenant: MARDI, ...x });
    expect(v(H({}))).toBe(true); expect(v(H({}), { methode: "HEAD" })).toBe(false); expect(v(H({}), { envoyeLe: new Date(+MARDI - 5000) })).toBe(false);
    for (const ua of ["", "curl/8", "Mozilla/5.0 (compatible; Googlebot/2.1)", "Mozilla/5.0 Proofpoint", "Mozilla/5.0 HeadlessChrome"]) expect(v(H({ "user-agent": ua }))).toBe(false);
    expect(v(H({ "sec-purpose": "prefetch" }))).toBe(false); expect(v(new Headers({ "user-agent": "Mozilla/5.0 Chrome" }))).toBe(false);
  });
});

describe("démos : route et envoi, base simulée", () => {
  const jeton = "b".repeat(32), ctx = { params: Promise.resolve({ jeton }) }, url = `https://shw3d.pro/proposition/${jeton}`;
  const demo = { id: "1", businessId: "b", jeton, siren: "948528807", nom: "Toitures Martin", metier: "couvreur", ville: "Vannes", telephone: "", email: "a@b.fr", statut: "envoye", envoyeLe: new Date(Date.now() - J), expireLe: new Date(Date.now() + J), vuLe: null };
  const navigateur = { "user-agent": "Mozilla/5.0 Chrome/130", "accept-language": "fr" };
  beforeEach(() => { vi.clearAllMocks(); faux.demoSite.updateMany.mockResolvedValue({ count: 1 }); });

  it("GET : page privée, seule la date de vue est écrite", async () => {
    const { GET } = await import("@/app/proposition/[jeton]/route");
    faux.demoSite.findUnique.mockResolvedValue(demo);
    const r = await GET(new Request(url, { headers: navigateur }), ctx);
    expect(r.status).toBe(200); expect(r.headers.get("x-robots-tag")).toBe("noindex, nofollow"); expect(await r.text()).toContain("Toitures Martin");
    expect(faux.demoSite.updateMany.mock.calls).toEqual([[{ where: { id: "1", vuLe: null }, data: { vuLe: expect.any(Date) } }]]);
    faux.demoSite.updateMany.mockClear();
    await GET(new Request(url, { headers: { "user-agent": "curl/8" } }), ctx); expect(faux.demoSite.updateMany).not.toHaveBeenCalled();
    faux.demoSite.findUnique.mockResolvedValue({ ...demo, statut: "retire", nom: "" });
    const f = await GET(new Request(url, { headers: navigateur }), ctx); expect(f.status).toBe(410); expect(faux.demoSite.updateMany).not.toHaveBeenCalled();
    faux.demoSite.findUnique.mockResolvedValue(null); expect((await GET(new Request(url), ctx)).status).toBe(404);
    faux.demoSite.findUnique.mockClear(); expect((await GET(new Request(url), { params: Promise.resolve({ jeton: "court" }) })).status).toBe(404); expect(faux.demoSite.findUnique).not.toHaveBeenCalled();
  });
  it("POST inconnu : 400 sans écriture ; après expiration : 410", async () => {
    const { POST } = await import("@/app/proposition/[jeton]/route");
    const poster = (c: string) => POST(new Request(url, { method: "POST", body: new URLSearchParams(c) }), ctx);
    faux.demoSite.findUnique.mockResolvedValue(demo); expect((await poster("reponse=x")).status).toBe(400);
    faux.demoSite.findUnique.mockResolvedValue({ ...demo, expireLe: new Date(0) }); expect((await poster("reponse=interesse")).status).toBe(410);
    expect(faux.demoSite.updateMany).not.toHaveBeenCalled();
  });
  it("sans variables : aucun transport créé, aucune démo lue", async () => {
    const { envoyerDemos } = await import("@/lib/demo-site/serveur");
    for (const k of ["DEMO_ENVOI", "PROSPECTION_SMTP_URL", "PROSPECTION_FROM"]) vi.stubEnv(k, "");
    vi.stubEnv("RESEND_API_KEY", "x"); const reseau = vi.spyOn(globalThis, "fetch");
    faux.demoReglages.upsert.mockResolvedValue({ arretLe: null, repriseLe: null }); faux.demoEnvoi.findMany.mockResolvedValue([]);
    const r = await envoyerDemos("b", MARDI);
    expect(r.envoyes).toBe(0); expect(r.blocages.length).toBe(1); expect(faux.creerTransport).not.toHaveBeenCalled(); expect(faux.demoSite.findMany).not.toHaveBeenCalled(); expect(reseau).not.toHaveBeenCalled();
    vi.unstubAllEnvs(); reseau.mockRestore();
  });
  it("tout réglé : un envoi réservé avant l'expédition, puis refus d'adresse enregistré", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: MARDI });
    for (const [k, v] of Object.entries(ENV)) vi.stubEnv(k, v);
    const { envoyerDemos } = await import("@/lib/demo-site/serveur");
    const pret = { ...demo, statut: "pret", valideLe: MARDI, envoyeLe: null, relanceLe: null, reponseLe: null, emailPage: "https://x.fr" }, ordre: string[] = [];
    const sendMail = vi.fn(async () => { ordre.push("envoi"); throw Object.assign(new Error("550 inconnu"), { code: "EENVELOPE", responseCode: 550, command: "RCPT TO" }); });
    faux.creerTransport.mockReturnValue({ verify: vi.fn(), sendMail, close: vi.fn() });
    const ecriture = { create: vi.fn().mockResolvedValue({ id: "e" }), update: vi.fn() };
    Object.assign(faux.demoEnvoi, ecriture); Object.assign(faux, { prospect: { count: vi.fn().mockResolvedValue(0) }, customer: { count: vi.fn().mockResolvedValue(0) }, $transaction: vi.fn() });
    faux.demoSite.count.mockResolvedValue(0); faux.demoSite.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([pret]);
    faux.demoSite.updateMany.mockImplementation(async (a: { data: { statut: string } }) => { ordre.push(a.data.statut); return { count: 1 }; });
    expect((await envoyerDemos("b", MARDI)).envoyes).toBe(0);
    expect(ordre).toEqual(["envoye", "envoi", "ecarte"]); expect(ecriture.update).toHaveBeenCalledWith({ where: { id: "e" }, data: { resultat: "refus" } }); expect(sendMail).toHaveBeenCalledTimes(1);
    vi.unstubAllEnvs(); vi.useRealTimers();
  });
});
