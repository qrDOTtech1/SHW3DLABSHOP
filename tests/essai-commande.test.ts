import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { base, tables, vider } from "./fixtures/fausse-base";
import { faux, payer, remettre } from "./fixtures/faux-stripe";

vi.hoisted(() => { process.env.SESSION_SECRET ||= "secret-de-test"; process.env.STRIPE_SECRET_KEY = "sk_test_faux"; process.env.STRIPE_MODE = "direct"; process.env.NEXT_PUBLIC_APP_URL = "https://shw3d.pro"; process.env.CRON_SECRET = "cron"; });
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", async () => ({ db: (await import("./fixtures/fausse-base")).base }));
vi.mock("stripe", async () => ({ default: (await import("./fixtures/faux-stripe")).FauxStripe }));
let ip = 0; vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": `10.1.0.${ip}` }) }));
vi.mock("next/navigation", () => ({ redirect: (u: string) => { throw Object.assign(new Error("redirect"), { vers: u }); } }));
vi.mock("@/lib/nfc-render", async (o) => ({ ...(await o() as object), enqueueRender: async () => null }));
const emails: { type: string; to: string; html: string; bookingId?: string }[] = [];
vi.mock("@/lib/mailer", () => ({ sendEmail: async (a: { type: string; to: string; html: string; businessId?: string; bookingId?: string }) => { emails.push(a); await (base.emailLog as { create: (x: object) => Promise<unknown> }).create({ data: { type: a.type, recipient: a.to, status: "sent", businessId: a.businessId, bookingId: a.bookingId } }); } }));
// le reste du cron n'est pas l'objet de ces essais
vi.mock("@/lib/abonnement-stripe", () => ({ rappelsFinEssai: async () => 0, evenementAbonnement: async () => false })); vi.mock("@/lib/google-wallet", () => ({ resynchroniserWallet: async () => 0, blocWalletEmail: async () => "" }));
vi.mock("@/lib/collecte-serveur", () => ({ collecteCron: async () => 0, emailDuSite: async () => null })); vi.mock("@/lib/campagne", () => ({ campagneAuto: async () => 0 })); vi.mock("@/lib/demo-site/serveur", () => ({ demosCron: async () => 0 }));
vi.mock("@/lib/postal-serveur", () => ({ geocoderProspects: async () => ({ ok: 0 }) })); vi.mock("@/lib/courriels-serveur", () => ({ recupererEnAttente: async () => 0 })); vi.mock("@/lib/posts-google-serveur", () => ({ publierPostsDus: async () => 0 }));

import type Stripe from "stripe";
import { createPublicOrder } from "@/app/b/[slug]/actions";
import { reprendrePaiement } from "@/app/b/[slug]/confirmed/[bookingId]/actions";
import { POST } from "@/app/api/commande/route";
import { GET as cron } from "@/app/api/cron/reminders/route";
import { texteNonConfirme } from "@/lib/essai-commande";
import { defaultConfig } from "@/lib/nfc-catalog";
import { traiterEvenementPaiement } from "@/lib/stripe-webhook";

const B = "00000000-0000-4000-8000-0000000000b1", SERVICES = JSON.parse(readFileSync("tests/fixtures/produits-vente.json", "utf8")) as { id: string; code: string; priceCents: number }[], PRO = SERVICES.find((s) => s.code === "carte-nfc-pro")!, PORTE = SERVICES.find((s) => s.code === "porte-cle-nfc")!;
const CLE = "11111111-1111-4111-8111-111111111111", CLE2 = "22222222-2222-4222-8222-222222222222";
const SLUG = "shw-3dlab", H = 3600_000;
const corps = (x: Record<string, unknown> = {}) => { const { cfg, ...r } = x; return { service_id: PRO.id, quantity: 1, customer_name: "Marius Dupont", customer_email: "marius@exemple.fr", customer_phone: "06 12 34 56 78", delivery_method: "pickup", notes: "", promo_code: "", essai: CLE,
  config: { ...defaultConfig("carte", "mecanique"), nom: "Chez Marius", ligne2: "Cuisine", ligne3: "06 12 34 56 78", ...(cfg as object) }, ...r }; };
const commande = (x?: Record<string, unknown>) => createPublicOrder(SLUG, corps(x));
const T = (t: string) => (tables[t] ?? []) as Record<string, unknown>[], vivantes = () => T("booking").filter((b) => b.status !== "cancelled"), atelier = () => emails.filter((e) => e.type === "new_booking_pro");
const webhook = (id: string) => { const s = payer(id); return traiterEvenementPaiement({ type: "checkout.session.completed", data: { object: s } } as unknown as Stripe.Event); };
const passerCron = () => cron(new Request("https://shw3d.pro/api/cron/reminders", { headers: { authorization: "Bearer cron" } }));
const reprendre = (id: string) => reprendrePaiement(SLUG, id).then(() => "", (e) => e.vers as string);
const vieillir = (ms: number) => vi.setSystemTime(Date.now() + ms);

vi.useFakeTimers({ toFake: ["Date"] });
beforeEach(() => { vieillir(3 * H); ip++; emails.length = 0; remettre(); vi.spyOn(console, "error").mockImplementation(() => {});
  vider({ business: [{ id: B, slug: SLUG, name: "SHW3D", email: "atelier@exemple.fr", isActive: true }], service: SERVICES.map((s) => ({ ...s, businessId: B, isActive: true })), offer: [],
    promotion: [{ id: "p1", businessId: B, code: "UNEFOIS", discountType: "fixed", discountValue: 500, isActive: true, usageLimit: 1, startsAt: null, endsAt: null }],
    customer: [{ id: "lea", businessId: B, fullName: "Léa", email: "lea@exemple.fr", phone: null, codeParrain: "LEA-AB12" }] }); });

describe("une seule commande par dessin, tant qu'elle n'est pas payée", () => {
  it("revenir de Stripe et recliquer : même commande, même page de paiement, aucun nouvel email", async () => {
    const a = await commande(), b = await commande(), c = await commande();
    expect(a.checkoutUrl).toMatch(/cs_test_1$/); expect(b).toEqual(a); expect(c).toEqual(a);
    expect(T("booking")).toHaveLength(1); expect(faux.seances).toHaveLength(1); expect(T("shortLink")).toHaveLength(1); expect(atelier()).toHaveLength(1);
  });
  it("deux demandes simultanées (double clic, connexion retentée) : une seule commande", async () => {
    const r = await Promise.all(Array.from({ length: 6 }, () => commande()));
    expect(new Set(r.map((x) => x.checkoutUrl)).size).toBe(1); expect(T("booking")).toHaveLength(1); expect(faux.seances).toHaveLength(1); expect(atelier()).toHaveLength(1);
  });
  it("deux demandes simultanées différentes : une seule reste payable", async () => {
    await Promise.all([commande(), commande({ quantity: 2 }), commande({ quantity: 3 })]);
    expect(vivantes()).toHaveLength(1); expect(faux.seances.filter((s) => s.status === "open")).toHaveLength(1);
    expect(faux.seances.find((s) => s.status === "open")!.metadata.booking_id).toBe(vivantes()[0].id);
  });
  for (const [quoi, x] of Object.entries({ "le dessin": { cfg: { nom: "Marius & Fils" } }, "la quantité": { quantity: 3 }, "le client": { customer_email: "autre@exemple.fr" }, "le téléphone": { customer_phone: "" },
    "la livraison": { delivery_method: "ship", shipping_address: "1 rue des Lilas, 56000 Vannes, France" }, "le message": { notes: "Merci" }, "le code": { promo_code: "UNEFOIS" } }))
    it(`${quoi} change : l'ancienne page est fermée d'abord, l'ancienne commande annulée, une nouvelle créée`, async () => {
      const a = await commande(), b = await commande(x);
      expect(b.bookingId).not.toBe(a.bookingId); expect(faux.appels).toEqual(["create", "retrieve", "expire", "create"]); expect(faux.seances.map((s) => s.status)).toEqual(["expired", "open"]);
      expect(T("booking").map((k) => k.status)).toEqual(["cancelled", "pending"]); expect(T("payment").map((p) => p.status)).toEqual(["cancelled", "pending"]); expect(T("shortLink").map((l) => l.bookingId)).toEqual([b.bookingId]);
      expect(T("bookingStatusHistory").filter((k) => k.newStatus === "cancelled")).toHaveLength(1); expect(atelier()[1].html).toContain(`Remplace la commande ${a.bookingId!.slice(0, 8).toUpperCase()}`);
    });
  it("l'ancienne vient d'être payée (confirmation de Stripe en retard) : on n'y touche plus", async () => {
    const a = await commande(); payer("cs_test_1");
    expect(await commande()).toEqual({ bookingId: a.bookingId, paye: true }); expect(await commande({ quantity: 5 })).toEqual({ bookingId: a.bookingId, paye: true });
    expect(T("booking")).toHaveLength(1); expect(T("booking")[0].status).toBe("pending"); expect(faux.seances).toHaveLength(1);
  });
  it("payée pendant qu'on ferme sa page : on n'y touche plus", async () => {
    const a = await commande(); faux.avantExpirer = (s) => { payer(s.id); };
    expect(await commande({ quantity: 5 })).toEqual({ bookingId: a.bookingId, paye: true }); expect(vivantes()).toHaveLength(1); expect(faux.seances).toHaveLength(1);
  });
  it("payée : sa page de confirmation, jamais une deuxième ; une clé neuve permet de racheter la même carte", async () => {
    const a = await commande(); await webhook("cs_test_1"); expect(T("booking")[0]).toMatchObject({ depositPaid: true, status: "confirmed" });
    expect(await commande()).toEqual({ bookingId: a.bookingId, paye: true }); expect(await commande({ quantity: 9 })).toEqual({ bookingId: a.bookingId, paye: true }); expect(T("booking")).toHaveLength(1);
    expect((await commande({ essai: CLE2 })).checkoutUrl).toMatch(/cs_test_2$/); expect(vivantes()).toHaveLength(2);
  });
  it("page de paiement expirée : une nouvelle pour la même commande", async () => {
    const a = await commande(); faux.seances[0].status = "expired"; const b = await commande();
    expect(b.bookingId).toBe(a.bookingId); expect(b.checkoutUrl).toMatch(/cs_test_2$/); expect(T("booking")).toHaveLength(1); expect(T("payment").map((p) => p.status)).toEqual(["cancelled", "pending"]);
  });
  it("commande annulée entre-temps : une nouvelle", async () => { const a = await commande(); T("booking")[0].status = "cancelled"; expect((await commande()).bookingId).not.toBe(a.bookingId); });
  it("sans clé (ancien parcours), ou clé abîmée : une commande par envoi, comme avant", async () => {
    await commande({ essai: undefined }); await commande({ essai: undefined }); await commande({ essai: "n'importe quoi" }); expect(vivantes()).toHaveLength(3); expect(T("booking")[0].configJson).not.toHaveProperty("_essai");
  });
  it("cliquer dix fois ne bloque pas (la limite de 8 commandes par heure ne compte que les créations)", async () => { for (let i = 0; i < 12; i++) expect((await commande()).checkoutUrl).toBeTruthy(); expect(T("booking")).toHaveLength(1); });
  it("la clé est rangée sous « _essai », à côté du réglage du moteur", async () => { await commande(); expect((T("booking")[0].configJson as { _essai: object })._essai).toEqual({ cle: CLE, empreinte: expect.stringMatching(/^[0-9a-f]{64}$/) }); });
});

describe("Stripe en panne", () => {
  it("à la création : la commande reste à payer, l'essai suivant ouvre sa page, un seul email à l'atelier", async () => {
    faux.panne = "create"; expect((await commande()).error).toMatch(/Rien n'a été débité.*Réessayez dans un instant/); expect(T("booking")[0]).toMatchObject({ status: "pending", depositAmountCents: 2500 });
    faux.panne = ""; expect((await commande()).checkoutUrl).toMatch(/cs_test_1$/); expect(T("booking")).toHaveLength(1); expect(atelier()).toHaveLength(1); expect(emails.some((e) => e.type === "booking_confirmation")).toBe(false);
  });
  for (const ou of ["retrieve", "expire"]) it(`au remplacement (${ou}) : rien n'est modifié`, async () => {
    const photo = () => JSON.parse(JSON.stringify(["booking", "payment", "shortLink", "bookingStatusHistory", "customer"].map(T)));
    await commande(); const avant = photo(); faux.panne = ou; expect((await commande({ quantity: 4 })).error).toMatch(/Réessayez/); expect(photo()).toEqual(avant); expect(faux.seances).toHaveLength(1);
  });
  it("ancien parcours : la commande passe en paiement à la remise, comme avant", async () => {
    faux.panne = "create"; expect(await commande({ essai: undefined })).toMatchObject({ bookingId: expect.any(String) }); expect(T("booking")[0].depositAmountCents).toBe(0); expect(emails.map((e) => e.type)).toEqual(["new_booking_pro", "booking_confirmation"]);
  });
});

describe("codes, parrainage et avoir rendus", () => {
  it("code à usage unique : toujours accepté au retour de Stripe, refusé à une autre personne, rendu si on s'en passe", async () => {
    const a = await commande({ promo_code: "UNEFOIS" }); expect(faux.seances[0].amount_total).toBe(2000); expect(await commande({ promo_code: "UNEFOIS" })).toEqual(a);
    const b = await commande({ promo_code: "UNEFOIS", quantity: 2 }); expect(b.checkoutUrl).toBeTruthy(); expect(T("promotionRedemption").map((r) => r.bookingId)).toEqual([b.bookingId]);
    expect((await commande({ promo_code: "UNEFOIS", essai: CLE2, customer_email: "autre@exemple.fr" })).error).toBe("Code promo invalide ou expiré.");
    await commande(); expect(T("promotionRedemption")).toHaveLength(0); expect((await commande({ promo_code: "UNEFOIS", essai: CLE2, customer_email: "autre@exemple.fr" })).checkoutUrl).toBeTruthy();
  });
  it("sans clé aussi : le client garde son code, mais ne peut pas le payer deux fois", async () => {
    await commande({ essai: undefined, promo_code: "UNEFOIS" }); expect((await commande({ essai: undefined, promo_code: "UNEFOIS" })).checkoutUrl).toBeTruthy();
    expect(faux.seances.map((s) => s.status)).toEqual(["expired", "open"]); expect(vivantes()).toHaveLength(1);
    await webhook("cs_test_2"); expect((await commande({ essai: undefined, promo_code: "UNEFOIS" })).error).toBe("Code promo invalide ou expiré.");
  });
  it("parrainage : un seul en attente, même si le parrain est à son maximum de l'année", async () => {
    tables.parrainage = Array.from({ length: 9 }, (_, i) => ({ id: `x${i}`, businessId: B, parrainId: "lea", bookingId: `b${i}`, statut: "valide", createdAt: new Date() }));
    await commande({ promo_code: "LEA-AB12" }); expect(faux.seances[0].amount_total).toBe(1500); const b = await commande({ promo_code: "LEA-AB12", quantity: 2 }); expect(b.checkoutUrl).toBeTruthy();
    expect(T("parrainage").filter((p) => p.statut === "en_attente").map((p) => p.bookingId)).toEqual([b.bookingId]); expect((await commande({ promo_code: "LEA-AB12", essai: CLE2, customer_email: "z@exemple.fr" })).error).toMatch(/maximal/);
  });
  it("avoir débité d'avance (commande entièrement couverte) : rendu puis redébité, jamais deux fois", async () => {
    tables.customer.push({ id: "m", businessId: B, fullName: "Marius", email: "marius@exemple.fr", avoirCents: 6000 }); const solde = () => T("customer").find((c) => c.id === "m")!.avoirCents;
    const a = await commande(); expect(a).toEqual({ bookingId: a.bookingId }); expect(solde()).toBe(3500); expect(await commande()).toEqual(a); expect(solde()).toBe(3500);
    const b = await commande({ quantity: 2 }); expect(b.checkoutUrl).toBeUndefined(); expect(solde()).toBe(1000); expect(vivantes().map((x) => x.id)).toEqual([b.bookingId]);
  });
});

describe("reprendre le paiement depuis la page de la commande", () => {
  it("page encore ouverte : la même ; expirée : une nouvelle pour la même commande ; payée : la confirmation", async () => {
    const { bookingId: id, checkoutUrl } = await commande(); expect(await reprendre(id!)).toBe(checkoutUrl);
    faux.seances[0].status = "expired"; expect(await reprendre(id!)).toMatch(/cs_test_2$/); expect(T("booking")).toHaveLength(1);
    payer("cs_test_2"); expect(await reprendre(id!)).toBe(`/b/${SLUG}/confirmed/${id}?paid=1`);
  });
  it("sans clé, Stripe en panne, commande inconnue ou annulée", async () => {
    const { bookingId: id, checkoutUrl } = await commande({ essai: undefined }); expect(await reprendre(id!)).toBe(checkoutUrl);
    faux.panne = "tout"; expect(await reprendre(id!)).toMatch(/\?paid=0&souci=1$/); faux.panne = ""; T("booking")[0].status = "cancelled"; expect(await reprendre(id!)).toBe(`/b/${SLUG}/confirmed/${id}`); expect(await reprendre("inconnue")).toBe(`/b/${SLUG}/confirmed/inconnue`);
  });
});

describe("relance du panier", () => {
  const relances = () => emails.filter((e) => e.type === "relance_panier");
  it("une seule par clé, vers la page de paiement ouverte", async () => {
    await commande(); vieillir(2 * H); await passerCron(); expect(relances()).toHaveLength(1); expect(relances()[0].html).toContain("cs_test_1"); await passerCron();
    await commande({ quantity: 2 }); vieillir(2 * H); await passerCron(); expect(relances()).toHaveLength(1);
  });
  it("jamais à qui a commandé ou payé depuis", async () => {
    await commande({ essai: undefined }); vieillir(60e3); await commande({ essai: undefined }); await webhook("cs_test_2"); vieillir(2 * H); await passerCron(); expect(relances()).toHaveLength(0);
  });
  it("jamais à qui a payé l'essai d'avant après avoir abandonné le suivant", async () => {
    await commande(); vieillir(60e3); await commande({ essai: CLE2 }); vieillir(60e3); await webhook("cs_test_1"); vieillir(2 * H); await passerCron(); expect(relances()).toHaveLength(0);
  });
  it("deux essais abandonnés par la même personne : seulement le dernier", async () => { await commande(); vieillir(60e3); const b = await commande({ essai: CLE2 }); vieillir(2 * H); await passerCron(); expect(relances().map((r) => r.bookingId)).toEqual([b.bookingId]); });
  it("payée chez Stripe mais confirmation en retard : pas de relance ; page fermée : la page de la commande", async () => {
    const a = await commande(); payer("cs_test_1"); vieillir(2 * H); await passerCron(); expect(relances()).toHaveLength(0);
    Object.assign(faux.seances[0], { status: "expired", payment_status: "unpaid" }); await passerCron(); expect(relances()[0].html).toContain(`/confirmed/${a.bookingId}?paid=0`);
  });
  it("annulation après 25 h : code rendu, mais jamais pendant un paiement repris", async () => {
    const { bookingId: id } = await commande({ promo_code: "UNEFOIS" }); vieillir(20 * H); faux.seances[0].status = "expired"; await reprendre(id!); vieillir(10 * H); await passerCron(); expect(T("booking")[0].status).toBe("pending");
    vieillir(16 * H); await passerCron(); expect(T("booking")[0].status).toBe("cancelled"); expect(T("promotionRedemption")).toHaveLength(0);
  });
});

describe("ce qui part à l'impression", () => {
  const cfgDe = () => T("booking").at(-1)!.configJson as { _config: { noms: string[] }; nom: string };
  it("un exemplaire : les noms d'équipe restés en mémoire ne s'impriment jamais", async () => {
    await commande({ cfg: { noms: ["Paul Durand"] } }); expect(cfgDe()._config.noms).toEqual([]); expect(cfgDe().nom).toBe("Chez Marius"); await commande({ quantity: 2, cfg: { noms: ["Paul", "Léa", "Zoé"] } }); expect(cfgDe()._config.noms).toEqual(["Paul", "Léa"]);
  });
  const poster = async (x: Record<string, unknown>) => { const r = await POST(new Request("http://shw3d.pro/api/commande", { method: "POST", body: JSON.stringify(corps(x)), headers: { host: "shw3d.pro", origin: "https://shw3d.pro", "content-type": "application/json", "x-real-ip": `10.2.0.${ip}` } })); return { s: r.status, ...(await r.json()) as { url?: string; erreur?: string; payee?: boolean } }; };
  it("numéro d'exemple ou texte jamais confirmé : refusé avec une phrase simple", async () => {
    for (const ligne3 of ["06 00 00 00 00", "04 78 00 00 00", "+33 6 00 00 00 00", "0000000000"]) expect(await poster({ cfg: { ligne3 } })).toEqual({ s: 400, erreur: "Écrivez votre numéro, ou laissez la ligne vide." });
    const ex = defaultConfig("carte", "mecanique"); expect((await poster({ cfg: { nom: ex.nom }, ecrits: ["ligne2", "ligne3"] })).erreur).toMatch(/Écrivez votre nom/); expect((await poster({ cfg: { ligne2: ex.ligne2 }, ecrits: ["nom", "ligne3"] })).erreur).toMatch(/est un exemple/);
    expect(T("booking")).toHaveLength(0); expect((await poster({ cfg: { nom: ex.nom }, ecrits: ["nom", "ligne2", "ligne3"] })).s).toBe(200);      // quelqu'un porte vraiment ce nom
  });
  it("vrais numéros et porte-clé (une seule ligne imprimée) acceptés", () => { for (const ligne3 of ["06 12 34 56 78", "01 40 20 00 00", "+33 7 00 12 00 00", "Ouvert 7j/7", ""]) expect(texteNonConfirme({ ...defaultConfig("carte"), ligne3 })).toBeNull(); expect(texteNonConfirme(defaultConfig("porte_cle", "mecanique"), ["nom"])).toBeNull(); expect(PORTE).toBeTruthy(); });
  it("déjà payée : la page de confirmation et « payee »", async () => { const a = await poster({}); expect(a.url).toMatch(/cs_test_1$/); await webhook("cs_test_1"); expect(await poster({ quantity: 3 })).toEqual({ s: 200, url: `/b/${SLUG}/confirmed/${vivantes()[0].id}?paid=1`, payee: true }); });
});

describe("connexion coupée pendant l'envoi (page)", () => {
  it("retentée une fois toute seule avec la clé, jamais sans ; l'ancien serveur ne reçoit pas deux commandes", async () => {
    const { commander } = await import(/* @vite-ignore */ `../${"vitrine/sources/creer/reseau.js"}`) as { commander: (c: object) => Promise<string> }; let envois = 0;
    const serveur = async (coupe: number, i: RequestInit) => { envois++; const r = await POST(new Request("http://shw3d.pro/api/commande", { method: "POST", body: i.body, headers: { host: "shw3d.pro", origin: "https://shw3d.pro", "content-type": "application/json", "x-real-ip": `10.3.0.${ip}` } })); if (envois <= coupe) throw new TypeError("Failed to fetch"); return r; };
    vi.stubGlobal("fetch", (_: string, i: RequestInit) => serveur(1, i)); expect(await commander(corps())).toMatch(/cs_test_1$/); expect(envois).toBe(2); expect(T("booking")).toHaveLength(1);
    envois = 0; await expect(commander(corps({ essai: undefined }))).rejects.toThrow(/Réessayez dans un instant\.$/); expect(envois).toBe(1);
    envois = 0; vi.stubGlobal("fetch", (_: string, i: RequestInit) => serveur(9, i)); await expect(commander(corps())).rejects.toThrow("votre commande ne partira pas deux fois"); expect(envois).toBe(2); vi.unstubAllGlobals();
  });
});
