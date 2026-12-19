import { supplementCouleurs } from "@/lib/nfc-couleurs";
import { existsSync, readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.hoisted(() => { process.env.SESSION_SECRET ||= "secret-de-test"; delete process.env.STRIPE_SECRET_KEY; });
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": ipTest() }) }));
vi.mock("@/lib/mailer", () => ({ sendEmail: async () => {} }));
vi.mock("@/lib/nfc-render", async (o) => ({ ...(await o() as object), enqueueRender: async () => null }));
vi.mock("@/lib/auth", () => ({ requireBusiness: async () => ({ profile: { full_name: "Test" }, user: { email: "t@exemple.fr" } }) }));
let ip = 0; const ipTest = () => `10.0.0.${ip}`;

type Ligne = Record<string, unknown> & { id: string; code: string; name: string; category: string; priceCents: number };
const SERVICES = JSON.parse(readFileSync("tests/fixtures/produits-vente.json", "utf8")) as (Ligne & ServiceVendu)[];
const OFFRES = [{ id: "o1", label: "Porte-clé NFC offert dès 99 €", kind: "cadeau", serviceId: null, minQuantity: null, minTotalCents: 9900, discountPercent: null, giftLabel: "Porte-clé NFC personnalisé offert" },
  { id: "o2", label: "Dix pour cent dès 5", kind: "quantite", serviceId: null, minQuantity: 5, minTotalCents: null, discountPercent: 10, giftLabel: null }];
const ecrit: { pages: string[]; commande?: Record<string, unknown>; liens: unknown[] } = { pages: [], liens: [] };
vi.mock("@/lib/db", () => {
  const cree = async () => ({ id: "client1" });
  const tx = { $executeRaw: async () => 1, booking: { create: async ({ data }: { data: Record<string, unknown> }) => { ecrit.commande = data; return { id: "commande1", publicCancelToken: "t" }; } }, bookingStatusHistory: { create: cree }, bookingAddon: { createMany: cree } };
  return { db: { business: { findFirst: async () => ({ id: "b1", name: "SHW3D", slug: "shw-3dlab", email: "a@exemple.fr", cancellationPolicy: "Satisfait ou refait", stripeConnected: false, stripeAccountId: "acct_SECRET" }) },
    service: { findFirst: async ({ where }: { where: { id?: string; code?: string } }) => SERVICES.find((s) => s.id === where.id || s.code === where.code) ?? null, findMany: async () => SERVICES },
    offer: { findMany: async () => OFFRES }, upload: { findUnique: async () => ({ id: "x" }) }, customer: { findFirst: async () => null, create: cree }, event: { create: cree },
    shortLink: { create: async ({ data }: { data: { code: string } }) => { ecrit.liens.push({ ...data, code: "" }); }, update: cree },
    vitrineReglages: { findUnique: async () => ({ pages: ecrit.pages }), upsert: async ({ update }: { update: { pages: string[] } }) => { ecrit.pages = update.pages; } },
    booking: { findFirst: async () => null, findMany: async () => [] },
    $transaction: async (f: (t: unknown) => unknown) => f(tx) } };
});
import { createPublicOrder } from "@/app/b/[slug]/actions";
import { POST } from "@/app/api/commande/route";
import { basculer } from "@/app/dashboard/vitrine/actions";
import { configPour, objetProduit } from "@/lib/commande-config";
import { applyModele, applyVariante, MODELES, modelesDe, supplement, toEngineSettings, type NfcConfig } from "@/lib/nfc-catalog";
import { applyOffers } from "@/lib/offers";
import { paliers, prixUnitaire } from "@/lib/prix";
import { allumes } from "@/lib/vitrine/etat";
import { composerCreer, enProduit, jsonPage, type ServiceVendu } from "@/lib/vitrine/produits-creer";
import { ecrire, META, type Gamme } from "@/lib/vitrine/rendu";
import { creerPour, type EtatVitrine } from "@/lib/vitrine/routes";

const G: Gamme = { cadeauDes: 9900, produits: SERVICES.filter((s) => !s.code.startsWith("offre-")) as unknown as Gamme["produits"] };
const boutique = { stripe: true, politique: null, offres: OFFRES }, donnees = (s: ServiceVendu, allume: (c: string) => boolean = () => true) => composerCreer(s, SERVICES, boutique, allume);
const requete = (corps: unknown, h: Record<string, string> = {}) => new Request("http://shw3d.pro/api/commande", { method: "POST", body: typeof corps === "string" ? corps : JSON.stringify(corps),
  headers: { host: "shw3d.pro", origin: "https://shw3d.pro", "content-type": "application/json", "sec-fetch-site": "same-origin", "x-real-ip": ipTest(), ...h } });
/** Ce qui est enregistré, sans ce qui change à chaque commande (heure, code du lien court, clé d'essai du nouveau parcours). */
const commande = () => JSON.parse(JSON.stringify({ ...ecrit.commande, startsAt: 0, endsAt: 0, liens: ecrit.liens }).replace(/\/r\/[A-Za-z0-9]+/g, "/r/x").replace(/"_renderHash":"\w+"/g, '"_renderHash":""').replace(/"_essai":\{[^}]*\},?/g, "").replace(/"modifiableJusquau":"[^"]+"/g, '"modifiableJusquau":1'));
vi.useFakeTimers({ toFake: ["Date"] });            // deux heures entre deux essais : la limite de la boutique (60 commandes par heure) ne gêne pas les tests
beforeEach(() => { vi.setSystemTime(Date.now() + 2 * 3600_000); ip++; ecrit.commande = undefined; ecrit.liens = []; ecrit.pages = []; });

const LIEN = "https://g.page/r/chez-marius/review";
/** Les mêmes choix, faits dans l'ancien écran (NfcConfigurator puis submit d'order-wizard). */
function ancien(s: ServiceVendu, qte: number) {
  const P = enProduit(s), o = objetProduit(P)!, modele = P.outil ? `outil_${P.outil}` : modelesDe(o)[2 % modelesDe(o).length][0];
  let c: NfcConfig = configPour(P, null)!; if (modele !== c.modele) c = applyModele(c, modele);
  if (o === "presentoir") c = applyVariante(c, "rdv");
  c = { ...c, nom: "Chez Marius", ...(o === "presentoir" ? {} : { ligne2: "Cuisine", ligne3: "06 12 34 56 78" }), fond: "noir", accent: "or-soie", police: "bebas", ...(o === "presentoir" || o === "souvenir" ? { lien: LIEN } : {}),
    ...(P.bi_tag ? { lienVerso: LIEN } : {}), ...(P.option_grattoir ? { grattoir: true } : {}), ...(P.option_braille ? { braille: true } : {}), ...(P.noms_multiples ? { noms: ["Léa", "Paul"].slice(0, qte) } : {}) };
  return { modele, cfg: c, corps: { service_id: P.id, quantity: qte, addon_ids: [] as string[], customer_name: "Marius Dupont", customer_email: "marius@exemple.fr", customer_phone: "06 12 34 56 78", personalization: "", config: c, delivery_method: "ship",
    shipping_address: "1 rue des Lilas, 56000 Vannes, France", adresse: { mode: "manuel", rue: "1 rue des Lilas", complement: "", cp: "56000", ville: "Vannes", pays: "France", lat: null, lon: null }, notes: "", promo_code: "" } };
}

describe("même commande dans l'ancien et le nouveau parcours", () => {
  // l'état de la page (sans DOM) : présent dès que la page « creer » est écrite
  const module = "vitrine/sources/creer/etat.js", page = existsSync(module);
  for (const s of SERVICES) for (const qte of [1, 12]) it.skipIf(!page)(`${s.code} × ${qte}`, async () => {
    const { creerEtat } = await import(/* @vite-ignore */ `../${module}`), a = ancien(s, qte), objet = a.cfg.objet;
    const E = creerEtat({ donnees: donnees(s), params: new URLSearchParams(), stock: null, stockSession: null });
    if (E.cfg.modele !== a.modele) E.modele(a.modele);
    if (objet === "presentoir") E.variante("rdv");
    E.ecrire("nom", "Chez Marius"); if (objet !== "presentoir") { E.ecrire("ligne2", "Cuisine"); E.ecrire("ligne3", "06 12 34 56 78"); }
    E.teintes("noir", "or-soie"); E.modifier("police", (c: NfcConfig) => { c.police = "bebas"; E.choisi.police = true; }); E.mettre("picto", a.cfg.picto); E.mettre("forme", a.cfg.forme);
    if (a.cfg.grattoir) E.mettre("grattoir", true); if (a.cfg.braille) E.mettre("braille", true);
    if (a.cfg.contact.mode === "lien") E.scan({ lien: LIEN }); if (a.cfg.biTag) E.scan({ lienVerso: LIEN }); if (a.cfg.noms.length) E.scan({ noms: ["Léa", "Paul"] });
    E.changer({ qte }); Object.assign(E.client, { nom: "Marius Dupont", email: "marius@exemple.fr", tel: "06 12 34 56 78" }); Object.assign(E.adresse, { manuel: true, m: { rue: "1 rue des Lilas", cp: "56000", ville: "Vannes", pays: "France" } });

    const r1 = await createPublicOrder("shw-3dlab", a.corps); expect(r1).toEqual({ bookingId: "commande1" }); const avant = commande(); ecrit.liens = []; ecrit.commande = undefined;
    const r2 = await POST(requete(E.commande())); expect(await r2.json()).toEqual({ url: "/b/shw-3dlab/confirmed/commande1" }); const apres = commande();
    expect(apres).toEqual(avant);
    expect(toEngineSettings({ ...E.config(), lien: "" })).toEqual(toEngineSettings({ ...a.cfg, noms: qte > 1 ? a.cfg.noms.slice(0, qte) : [], lien: "" }));
    const p = enProduit(s), u = prixUnitaire(p.price_cents, paliers(p.price_tiers), qte) + supplement(a.cfg), off = applyOffers(OFFRES, p.id, qte, u * qte, u);       // calcul affiché par l'ancien écran
    expect(E.prix()).toMatchObject({ unit: u, supp: supplement(a.cfg), total: u * qte - off.discountCents }); expect(E.prix().off.gifts).toEqual(off.gifts); expect(avant.totalPriceCents).toBe(E.prix().total);
  });
  it("configuration de départ : celle d'avant l'extraction", () => {
    for (const s of SERVICES) { const p = enProduit(s), c = configPour(p, null)!; expect(c.sansNfc, s.code).toBe(!p.with_nfc); expect(c.unicolore).toBe(p.couleurs_max <= 1); expect(c.modele).toBe(p.outil ? `outil_${p.outil}` : c.objet === "souvenir" ? "souvenir_chanson" : "mecanique"); expect(c.modele in MODELES).toBe(true);
      const pro = configPour(p, { ...configPour(enProduit(SERVICES.find((x) => x.code === "carte-nfc-pro")!), null, "tech")!, nom: "Léa", logoId: "7b0e2f52-3c1c-4c62-9f5c-0d6b1a6d2c11" })!;   // on change de produit : le dessin suit
      if (c.objet === "carte" && !p.outil) expect(pro).toMatchObject({ modele: "tech", nom: "Léa", logoId: p.logo_client ? "7b0e2f52-3c1c-4c62-9f5c-0d6b1a6d2c11" : undefined }); }
  });
});

describe("POST /api/commande", () => {
  const bon = () => ancien(SERVICES.find((s) => s.code === "carte-nfc-pro")!, 1).corps;
  const refus = async (r: Request) => { const x = await POST(r); return [x.status, ((await x.json()) as { erreur: string }).erreur] as const; };
  it("refuse une autre origine, une origine absente ou un autre format", async () => {
    for (const h of [{ origin: "https://pirate.fr" }, { origin: "null" }, { "sec-fetch-site": "cross-site" }, { "sec-fetch-site": "same-site" }, { origin: "" }, { origin: "https://shw3d.pro.pirate.fr" }] as Record<string, string>[]) expect((await refus(requete(bon(), h)))[0], JSON.stringify(h)).toBe(403);
    expect((await refus(requete(bon(), { "content-type": "text/plain" })))[0]).toBe(415); expect(ecrit.commande).toBeUndefined();
    expect((await POST(requete(bon(), { host: "interne:8080", "x-forwarded-host": "shw3d.pro" }))).status).toBe(200);       // derrière le serveur de Railway
  });
  it("taille, JSON et champs : une phrase simple en français", async () => {
    expect((await refus(requete({ ...bon(), notes: "x".repeat(70_000) })))[0]).toBe(413); for (const x of ["{", "[]", "null", '"a"']) expect((await refus(requete(x)))[0]).toBe(400);
    const b = bon();
    for (const [x, m] of [[{ customer_name: "" }, /nom/], [{ customer_name: undefined }, /nom/], [{ customer_email: "lea@" }, /email/], [{ quantity: 0 }, /entre 1 et 500/], [{ quantity: 900 }, /entre 1 et 500/], [{ notes: "x".repeat(1001) }, /message/], [{ service_id: "x" }, /produit/],
      [{ delivery_method: "pigeon" }, /livraison/], [{ config: { ...b.config, nom: "x".repeat(41) } }, /trop long/], [{ config: { ...b.config, police: "arial" } }, /Police inconnue/], [{ config: { ...b.config, contact: { mode: "carte", profil: { email: "x" } } } }, /fiche contact/], [{ adresse: undefined, shipping_address: "" }, /adresse de livraison/]] as const) {
      const [st, e] = await refus(requete({ ...b, ...x })); expect(st, JSON.stringify(x).slice(0, 80)).toBe(400); expect(e).toMatch(m); expect(e).not.toMatch(/must|invalid\b|required|expected|characters|\u0000|undefined/i);
    }
  });
  it("le prix envoyé par le navigateur ne compte pas, la limite par adresse reste", async () => {
    await POST(requete({ ...bon(), total: 1, price_cents: 1, unit: 1 })); expect(ecrit.commande!.totalPriceCents).toBe(3000);       // 25 € + or soie 3 € + bord gratte-givre 2 €
    for (let i = 0; i < 7; i++) expect((await POST(requete(bon()))).status).toBe(200);
    expect(await refus(requete(bon()))).toEqual([429, "Trop de commandes en peu de temps. Réessayez plus tard."]);
  });
});

describe("interrupteur par produit", () => {
  const b = "shw-3dlab", q = (s = "") => new URLSearchParams(s), id = (c: string) => SERVICES.find((s) => s.code === c)!.id;
  const E = (...l: string[]): EtatVitrine => ({ pages: l.map((x) => `creer:${x}`), produits: Object.fromEntries(SERVICES.map((s) => [s.id, s.code])), pret: true });
  const aller = (chemin: string, s: string, e: EtatVitrine, essai = false) => creerPour(chemin, q(s), b, e, essai);
  it("/configurateur : allumé, éteint, inconnu, essai", () => {
    expect(aller("/configurateur", "", E("carte-nfc-pro"))).toEqual({ code: "carte-nfc-pro" }); expect(aller("/configurateur/", "produit=carte-qr&m=tech", E("carte-qr"))).toEqual({ code: "carte-qr" });
    for (const x of ["produit=carte-qr", "produit=inconnu", "produit=__proto__", "produit=", "objet=porte_cle"]) expect(aller("/configurateur", x, E("carte-nfc-pro")), x).toBeNull();
    expect(aller("/configurateur", "produit=carte-regle", E(), true)).toEqual({ code: "carte-regle" }); expect(aller("/configurateur", "produit=inconnu", E(), true)).toBeNull();
    expect(aller("/configurateur", "", { ...E("carte-nfc-pro"), pret: false }, true)).toBeNull();                        // page pas construite : personne n'y va
  });
  it("les anciens liens mènent au nouveau, avec tout ce qu'ils portaient", () => {
    const tout = E(...SERVICES.map((s) => s.code));
    for (const s of SERVICES) for (const x of [`p=${s.id}`, `p=${s.id}&ouvrir=1`, `p=${s.code}`]) expect(aller(`/b/${b}`, x, tout)).toEqual({ vers: `/configurateur?produit=${s.code}` });
    expect(aller(`/b/${b}`, `p=${id("presentoir-avis")}&ouvrir=1&m=coiffure&v=rdv&parrain=LEA-1234&name=L%C3%A9a+M&email=a%40b.fr&phone=06&utm_source=x`, tout)).toEqual({ vers: "/configurateur?produit=presentoir-avis&m=coiffure&v=rdv&parrain=LEA-1234&name=L%C3%A9a+M&email=a%40b.fr&phone=06&utm_source=x" });
    expect(aller("/boutique", "p=presentoir-avis&m=restaurant", tout)).toEqual({ vers: "/configurateur?produit=presentoir-avis&m=restaurant" });       // présentoir avis Google
    expect(aller("/boutique", "m=avocat", tout)).toEqual({ vers: "/configurateur?produit=carte-nfc-pro&m=avocat" });                                   // cartes-nfc/[metier]
    expect(aller(`/b/${b}`, "depuis=carte", tout)).toEqual({ vers: "/configurateur?produit=carte-nfc-pro" });
    expect(aller("/boutique", "parrain=LEA-1234", tout)).toEqual({ vers: "/configurateur?produit=carte-nfc-pro&parrain=LEA-1234" });
  });
  it("éteint, inconnu ou autre boutique : rien ne change", () => {
    for (const [c, x] of [[`/b/${b}`, `p=${id("carte-qr")}`], [`/b/${b}`, "p=inconnu"], [`/b/${b}`, ""], ["/boutique", ""], [`/b/${b}`, "utm_source=x"], [`/b/${b}`, "name=a"], ["/b/autre", `p=${id("carte-nfc-pro")}`], [`/b/${b}/confirmed/1`, `p=${id("carte-nfc-pro")}`]]) expect(aller(c, x, E("carte-nfc-pro")), c + x).toBeNull();
  });
  it("admin : un par un, tous, aucun, et les pages gardent leur réglage", async () => {
    const clic = async (page: string) => { const f = new FormData(); f.set("page", page); await basculer(f); return ecrit.pages; };
    ecrit.pages = ["accueil"]; expect(await clic("creer:carte-qr")).toEqual(["accueil", "creer:carte-qr"]); expect(await clic("boutique")).toEqual(["accueil", "boutique", "creer:carte-qr"]);
    expect(await clic("creer:carte-qr")).toEqual(["accueil", "boutique"]); expect((await clic("creer:tous")).filter((x) => x.startsWith("creer:"))).toHaveLength(SERVICES.length);
    expect((await clic("tout")).filter((x) => x.startsWith("creer:"))).toHaveLength(SERVICES.length); expect((await clic("creer:aucun")).some((x) => x.startsWith("creer:"))).toBe(false);
    await clic("creer:carte-qr"); expect(await clic("rien")).toEqual([]); expect(await clic("creer:<b>")).toEqual([]); expect(await clic("n'importe")).toEqual([]);
  });
  it("frein d'urgence : rien n'est allumé", async () => {
    ecrit.pages = ["creer:carte-qr"]; const pret = existsSync("vitrine/pages/creer.html"); expect((await allumes())("carte-qr")).toBe(pret); expect((await allumes())("carte-nfc-pro")).toBe(false); expect((await allumes(true))("carte-nfc-pro")).toBe(pret);
    vi.stubEnv("VITRINE", "ancienne"); expect((await allumes(true))("carte-qr")).toBe(false); vi.unstubAllEnvs();
  });
  it("fiche et boutique : le bouton mène au nouveau configurateur quand le produit est allumé", () => {
    for (const s of SERVICES) {
      const p = s as unknown as Parameters<typeof ecrire>[2] extends infer V | undefined ? V extends { p: infer F } ? F : never : never, on = ecrire("produit", G, { p }, { allume: () => true }), off = ecrire("produit", G, { p });
      expect(on.match(new RegExp(`href="/configurateur\\?produit=${s.code}&amp;ouvrir=1"`, "g")), s.code).toHaveLength(3); expect(on).not.toContain("/b/shw-3dlab?p="); expect(off.match(/\/b\/shw-3dlab\?p=/g)).toHaveLength(3); expect(off).not.toContain("produit=");
    }
    const un = ecrire("boutique", G, undefined, { allume: (c) => c === "carte-regle" }); expect(un.match(/class="creer"/g)).toHaveLength(1); expect(un).toContain('href="/configurateur?produit=carte-regle"'); expect(un).toContain('href="/produits/carte-regle"');
    expect(ecrire("boutique", G)).not.toContain('class="creer"');
  });
});

describe("données écrites dans la page", () => {
  it("liste blanche : ni champ interne, ni secret", () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_SECRET");
    for (const s of SERVICES) {
      const d = donnees({ ...s, name: 'A</script><script>alert(1)//', secret: "SECRET" } as ServiceVendu, (c) => c === "carte-qr"), t = jsonPage(d);
      expect(t).not.toContain("<"); expect(t).not.toMatch(/SECRET|businessId|business|deposit|stripeAccount|rebook|isActive|createdAt/i); expect(JSON.parse(t)).toEqual(JSON.parse(JSON.stringify(d)));
      expect(Object.keys(d).sort()).toEqual(["famille", "mention", "offres", "politique", "produit", "slug", "stripe"]);
      expect(d.famille).toHaveLength(17 - (s.code.startsWith("offre-") ? 0 : 1)); expect(d.famille.some((f) => f.code === s.code || f.code.startsWith("offre-"))).toBe(false); expect(d.famille.filter((f) => f.pret).map((f) => f.code)).toEqual(s.code === "carte-qr" ? [] : ["carte-qr"]);
    }
    vi.unstubAllEnvs();
  });
  it("un produit à abonnement ne dit jamais « sans abonnement », rien ne dit « à vie »", () => {
    expect(SERVICES).toHaveLength(18); expect(SERVICES.filter((s) => s.contactAbonnementCents)).toHaveLength(13);
    for (const s of SERVICES) { const d = donnees({ ...s, sansAbonnement: true }), t = JSON.stringify(d); if (s.contactAbonnementCents) { expect(d.mention?.sans, s.code).toBe(false); expect(d.mention!.texte).toMatch(/2,90/); expect(JSON.stringify(d.mention)).not.toMatch(/sans abonnement/i); } expect(t).not.toMatch(/à vie\b/i); }
  });
  it.skipIf(!existsSync("vitrine/pages/creer.html"))("page construite : complète, et identique pour Google", () => {
    for (const s of SERVICES) {
      const h = ecrire("creer", G, undefined, { allume: () => true, creer: donnees(s) }); expect(h, s.code).not.toMatch(/\[\[\/?[a-z]+(:[a-z-]+(\+\d+)?)?\]\]|\{\{/); expect(h.match(/<h1[\s>]/g)).toHaveLength(1); expect(h).not.toMatch(/à vie\b/i); if (s.contactAbonnementCents) expect(h).not.toMatch(/sans abonnement/i);
      expect(JSON.parse(/<script type="application\/json" id="donnees">([^]*?)<\/script>/.exec(h)![1]).produit.id).toBe(s.id); expect(h).not.toMatch(/type="checkbox"[^>]*cgv/i);
      for (const [, f] of h.matchAll(/[" ](\/vitrine\/[^" ?#]+\.[a-z0-9]+)(?=[" ])/g)) expect(existsSync(`public${f}`), f).toBe(true);
      if (s.code === "carte-nfc-pro") { const av = ecrire("configurateur", G); for (const r of [/<title>[^<]*<\/title>/, /<meta name="description"[^>]*>/, /<link rel="canonical"[^>]*>/]) expect(r.exec(h)![0]).toBe(r.exec(av)![0]); expect(/<h1[^>]*>([^<]*)/.exec(h)![1]).toBe(/<h1[^>]*>([^<]*)/.exec(av)![1]); expect(h).toContain(META.configurateur.titre.replace(/&/g, "&amp;")); expect(h).not.toContain("noindex"); }
      else expect(h).toContain(`<link rel="canonical" href="https://shw3d.pro/produits/${s.code}">`);
    }
  });
  it("« Personnaliser » ouvre toujours au prix affiché sur la fiche", () => {
    const src = readFileSync("vitrine/sources/creer/catalogue.js", "utf8"), bloc = src.slice(src.indexOf('"presentoir-avis": { avis'));
    const trios = [...bloc.matchAll(/\[\s*"[a-z_]+",\s*"([a-z-]+)",\s*"([a-z-]+)"\s*\]/g)]; expect(trios.length).toBeGreaterThan(20);
    for (const [tout, f, a] of trios) expect(supplementCouleurs(f, a), tout).toBe(0);
  });
});

describe("cartes-outils : styles proposés", () => {
  it("le style « commerce » cache le nom sous sa bande sur le dénudeur, la jauge et le pied : il n'y est pas proposé, et un ancien brouillon revient au style d'origine", async () => {
    const { creerEtat, CLE } = await import(/* @vite-ignore */ `../vitrine/sources/creer/etat.js`) as unknown as { creerEtat: (x: object) => { stylePossible: (k: string | null) => boolean; modeleOutil: string | null }; CLE: string };
    for (const s of SERVICES.filter((x) => x.outil)) {
      const E = creerEtat({ donnees: donnees(s), params: new URLSearchParams(), stock: null, stockSession: null }), bloque = ["denudeur", "jauge", "pied"].includes(s.outil!);
      expect(E.stylePossible("commerce"), s.code).toBe(!bloque); expect(E.stylePossible("avocat")).toBe(true); expect(E.stylePossible(E.modeleOutil)).toBe(true); void CLE;
    }
  });
});
