import { existsSync, readFileSync, readdirSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: {} }));
import { couleurParId, supplementCouleurs } from "@/lib/nfc-couleurs";
import { legibilite, MODELES, nfcConfigSchema, PICTOS, POLICES, VARIANTES } from "@/lib/nfc-catalog";
import { mentionAbonnement } from "@/lib/mention-abonnement";
import { carteVersCommande, COULEUR, MODELE, PICTO, POLICE } from "@/lib/vitrine/carte";
import { adresseReseau, demandeSchema, lireCorps, net, robot, typeFichier } from "@/lib/vitrine/demande";
import { pointsFiche, schemasFiche, type Fiche } from "@/lib/fiche";
import { ecrire as ecrirePage, META, type Gamme, type Produit, type Vue } from "@/lib/vitrine/rendu";
import { codeProduit, PAGES_VITRINE, pagePour, type PageVitrine } from "@/lib/vitrine/routes";

const P = (code: string, priceCents: number, x: Partial<Produit> = {}): Produit => ({ id: code, code, name: code, description: null, category: "nfc", priceCents, compareAtCents: null, imageUrl: null, biTag: false, outil: null, sansAbonnement: false, priceTiers: null, contactAbonnementCents: null, ...x });
const G: Gamme = { cadeauDes: 9900, produits: [P("carte-nfc-pro", 2650, { priceTiers: [{ min: 4, unitCents: 1900 }], contactAbonnementCents: 290 }), P("carte-qr", 900), P("pack-artisan", 6900, { category: "pack", compareAtCents: 11800 }), P("nouveau", 1234, { name: "Produit <b>neuf</b>", description: "Ajouté dans l'admin" })] };

const F = (x: Partial<Fiche> = {}): Fiche => ({ id: "id1", code: "presentoir-avis", name: "Présentoir avis Google NFC", description: "Une plaque : \"avis\" <b>Google</b>.", priceCents: 2900, compareAtCents: null, category: "presentoir", imageUrl: null, withNfc: true, biTag: false, outil: null, sansAbonnement: true, contactMoisInclus: null, priceTiers: null, contactAbonnementCents: null, durationMinutes: 4320, logoClient: true, optionBraille: false, optionLed: false, ...x });
const ecrire = (p: PageVitrine, g: Gamme, vue?: Vue) => ecrirePage(p, g, p === "produit" ? vue ?? { p: F() } : undefined);

describe("fiches produit et création de site", () => {
  it("la fiche affiche le produit, son prix et un bouton d'achat toujours visible", () => {
    const h = ecrire("produit", G, { p: F({ compareAtCents: 3900 }) });
    expect(h).toContain('<h1 class="affiche">Présentoir avis Google NFC</h1>'); expect(h).toContain("<s>39\u00a0€</s>"); expect(h).toContain("&lt;b&gt;Google&lt;/b&gt;");
    expect(h.match(/\/b\/shw-3dlab\?p=id1&amp;ouvrir=1/g)).toHaveLength(3);          // en-tête, fiche, bas d'écran sur téléphone
    expect(h).not.toContain('type="checkbox"'); for (const x of pointsFiche(F())) expect(h.replace(/&#39;/g, "'").replace(/\u00a0/g, " ")).toContain(x);
  });
  it("les données pour Google sont celles du produit", () => {
    const l = [...ecrire("produit", G).matchAll(/<script type="application\/ld\+json">([^]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
    expect(l).toEqual(JSON.parse(JSON.stringify(schemasFiche(F())))); expect(l[0].offers.price).toBe("29.00");
  });
  it("photos : décrites, sous « Comment ça marche », rien pour un produit sans image préparée", () => {
    const h = ecrire("produit", G), i = h.indexOf('id="photos"'); expect(i).toBeGreaterThan(h.indexOf("Comment ça marche")); expect(i).toBeLessThan(h.indexOf("À voir aussi"));
    expect(h).toMatch(/id="vue"[^>]*alt="Présentoir avis Google en relief/); expect(ecrire("produit", G, { p: F({ code: "nouveau" }) })).not.toContain('id="photos"');
    const c = ecrire("carte-nfc", { ...G, produits: G.produits.map((p) => ({ ...p, durationMinutes: 4320 })) }), l = [...c.matchAll(/<script type="application\/ld\+json">([^]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
    expect(l.map((x) => x["@type"])).toEqual(["FAQPage", "Product", "ItemList"]); expect(l[1].offers.price).toBe("26.50"); expect(c.match(/<img [^>]*alt=""/g)).toBeNull();
  });
  it("l'offre envoyée à la main reste cachée de Google et affiche son compteur", () => {
    const p = F({ code: "offre-lancement-artisan", category: "pack" });
    expect(ecrire("produit", G, { p, ville: "Vannes <i>", places: 3 })).toMatch(/noindex, nofollow[^]*Offre encore disponible à Vannes &lt;i&gt;/);
    expect(ecrire("produit", G, { p, ville: "Vannes", places: 0 })).toContain("Offre complète à Vannes"); expect(ecrire("produit", G, { p, ville: "", places: null })).not.toContain("Offre complète");
  });
  it("un produit ajouté dans l'admin a une fiche complète, sans photo préparée", () => {
    const h = ecrire("produit", G, { p: F({ code: "nouveau", category: "other", imageUrl: "/x.jpg" }) }); expect(h).toContain('class="photo"'); expect(h).toContain("Commander <b>");
  });
  it("abonnement : la base décide, un produit à abonnement ne dit jamais « sans abonnement »", () => {
    const abo = { sansAbonnement: true, contactMoisInclus: 6, contactAbonnementCents: 290 };          // même cochés tous les deux : le prix l'emporte
    for (const category of ["nfc", "keychain", "card_holder", "pack", "presentoir", "souvenir"] as const) {
      const p = F({ code: "x", category, ...abo }), fiche = ecrire("produit", { ...G, produits: [] }, { p });
      expect(pointsFiche(p).join(" "), category).not.toMatch(/sans abonnement/i);
      expect(fiche).toMatch(/Fiche modifiable 6 mois inclus, puis 2,90\u00a0€\/mois si vous voulez continuer/); expect(fiche).not.toContain('class="sans"');
      expect(ecrire("boutique", { cadeauDes: null, produits: [P("x", 100, { category, ...abo })] })).not.toMatch(/class="sans">(Lien modifiable, s|S)ans abonnement/);
    }
    expect(mentionAbonnement({ category: "presentoir", sansAbonnement: true })!.texte).toBe("Sans abonnement");
    expect(mentionAbonnement({ category: "souvenir", sansAbonnement: true, contactMoisInclus: 1200 })!.texte).toBe("Lien modifiable, sans abonnement");
    expect(mentionAbonnement({ category: "pack", contactMoisInclus: 1200 })).toBeNull();
    expect(pointsFiche(F({ category: "pack", sansAbonnement: false, contactMoisInclus: 1200 })).join(" ")).not.toMatch(/abonnement/i);
  });
  it("le modèle choisi dans la galerie existe à la commande", () => {
    const g = JSON.parse(readFileSync("vitrine/pages/donnees.json", "utf8")).galerie as Record<string, { choix?: string }[]>;
    for (const [c, vues] of Object.entries(g)) for (const { choix } of vues) if (choix) { const [k, v] = choix.split("="); expect(k === "v" ? Object.hasOwn(VARIANTES, v) : Object.hasOwn(MODELES, v), `${c} ${choix}`).toBe(true); }
  });
  it("création de site : dix métiers, prix de l'offre, questions lues par Google", () => {
    const h = ecrire("creation-site", G), l = [...h.matchAll(/<script type="application\/ld\+json">([^]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
    expect(h.match(/data-m="/g)).toHaveLength(10); expect(h).toContain("<b>290\u00a0€</b>"); expect(l.map((x) => x["@type"])).toEqual(["Service", "FAQPage"]); expect(l[1].mainEntity).toHaveLength(5);
    expect(ecrire("exemples-sites", G).match(/href="\/exemples-sites\/[a-z]+"/g)).toHaveLength(10);
  });
  it("adresses", () => {
    expect(codeProduit("/produits/carte-qr")).toBe("carte-qr"); expect(codeProduit("/produits/A")).toBeNull(); expect(codeProduit("/produits/a/b")).toBeNull();
    const p = (c: string) => pagePour(c, new URLSearchParams(), "shw-3dlab"); expect(p("/produits/carte-qr")).toBe("produit"); expect(p("/exemples-sites/garage")).toBeNull(); expect(p("/exemples-sites")).toBe("exemples-sites"); expect(p("/creation-site/")).toBe("creation-site");
  });
});

describe("pages de la nouvelle vitrine", () => {
  for (const page of PAGES_VITRINE) it(`${page} : complète, sans reste de démo, fichiers et liens présents`, () => {
    const h = ecrire(page, G);
    expect(h).not.toMatch(/\[\[\/?[a-z]+(:[a-z-]+(\+\d+)?)?\]\]|\{\{|undefined\s*€|NaN\s*€|Ceci est une démo|\(démo\)|file:\/\//);
    for (const [, f] of h.matchAll(/[" ](\/vitrine\/[^" ?#]+\.[a-z0-9]+)(?=[" ])/g)) expect(existsSync(`public${f}`), f).toBe(true);
    for (const [, l] of h.matchAll(/href="(\/[^"#?]*)/g)) if (!/\.\w+$/.test(l)) expect(l).toMatch(/^\/($|b\/|services|solution|ville|pourquoi-shw3d|cartes-nfc|configurateur|produits\/|legal\/|guides|outils\/lien-qr-code-avis-google$|blog|boutique\/portail|creation-site|exemples-sites|a-propos|bi-tag|presentoir-avis-google|reparation-piece-3d|impression-3d-sur-mesure|demo$|vitrine\/)/);
    expect(h.match(/<h1[\s>]/g)).toHaveLength(1);
    expect(h).toContain(`<link rel="canonical" href="https://shw3d.pro${META[page].chemin}">`);
    expect(/noindex/.test(h)).toBe(page === "ville" || page === "exemples-sites");
  });
  it("les prix et la gamme viennent de la base", () => {
    const h = ecrire("boutique", G);
    expect(h).toContain("26,50\u00a0€"); expect(h).toContain("Quatre produits"); expect(h).toContain("12,34\u00a0€"); expect(h).toContain("Produit &lt;b&gt;neuf&lt;/b&gt;"); expect(h).toContain("<s>118\u00a0€</s>");
    expect(ecrire("accueil", G)).toContain("29,50");                       // or soie : + 3 €
    expect(ecrire("boutique", { ...G, cadeauDes: null })).not.toContain("offert dès");
  });
  it("la carte souvenir n'apparaît que si elle est en vente", () => {
    const sans = ecrire("solution", G), avec = ecrire("solution", { ...G, produits: [...G.produits, P("la-carte", 2100, { category: "souvenir" })] });
    expect(sans).not.toContain('data-v="moi-souvenir"'); expect(sans).not.toContain("#moi-souvenir\"]"); expect(avec).toContain('data-v="moi-souvenir"'); expect(avec).toContain("21\u00a0€\",\"/produits/la-carte"); expect(avec).not.toMatch(/\[\[\/?[a-z]/);
  });
  it("la foire aux questions lue par Google est celle de la page", () => {
    for (const [p, n] of [["accueil", 5], ["carte-nfc", 4]] as const) {
      const f = [...ecrire(p, G).matchAll(/<script type="application\/ld\+json">([^]*?)<\/script>/g)].map((m) => JSON.parse(m[1])).find((x) => x["@type"] === "FAQPage");
      expect(f.mainEntity).toHaveLength(n); for (const q of f.mainEntity) { expect(q.name).toMatch(/^[^<>]{5,120}\?$/); expect(q.name).not.toContain("Menu"); expect(q.acceptedAnswer.text.length).toBeGreaterThan(20); }
    }
  });
  it("chaque métier garde son lien vers sa page", () => {
    for (const p of ["accueil", "carte-nfc"] as const) expect(new Set([...ecrire(p, G).matchAll(/href="\/cartes-nfc\/([a-z-]+)"/g)].map((m) => m[1])).size).toBe(13);
  });
  it("aucune promesse « à vie », ni dans les pages ni dans les textes du site", () => {
    for (const p of PAGES_VITRINE) expect(ecrire(p, { ...G, produits: G.produits.map((x) => ({ ...x, sansAbonnement: true })) }), p).not.toMatch(/à vie\b/i);
    for (const f of ["src/app/page.tsx", "src/lib/fiche.ts", "src/app/produits/[code]/page.tsx", "src/app/b/[slug]/order-wizard.tsx", "src/lib/postal.ts", ...readdirSync("content/blog").map((x) => `content/blog/${x}`)]) expect(readFileSync(f, "utf8").split("\n").filter((l) => /à vie\b/i.test(l) && !/^\s*(\/\/|\*)/.test(l)), f).toEqual([]);
  });
  it("les pages importantes pour Google restent liées partout", () => {
    for (const p of PAGES_VITRINE.filter((x) => x !== "ville")) for (const l of ["presentoir-avis-google", "bi-tag", "reparation-piece-3d", "impression-3d-sur-mesure", "creation-site", "a-propos", "cartes-nfc", "guides", "blog"]) expect(ecrire(p, G), `${p} ${l}`).toContain(`href="/${l}"`);
  });
  it("les scripts écrits dans les pages sont du JavaScript valable", () => {
    for (const p of PAGES_VITRINE) for (const [, s] of ecrire(p, G).matchAll(/<script>([^]*?)<\/script>/g)) expect(() => new Function(s), `${p} : ${s.slice(0, 60)}`).not.toThrow();
  });
  it("aucun fichier déposé n'est oublié ou inutile", () => {
    const tout = PAGES_VITRINE.map((p) => ecrire(p, { ...G, produits: [...G.produits, P("s", 1900, { category: "souvenir" })] })).join("") + ["texte", "outil-avis", "creer", "donnees"].map((f) => readFileSync(`vitrine/pages/${f}.${f === "donnees" ? "json" : "html"}`, "utf8")).join(""), js = readdirSync("public/vitrine").filter((f) => f.endsWith(".js")).map((f) => readFileSync(`public/vitrine/${f}`, "utf8")).join("");
    for (const f of readdirSync("public/vitrine")) expect(tout.includes(f) || js.includes(f), f).toBe(true);
  });
});

describe("adresses", () => {
  const q = (s = "") => new URLSearchParams(s), b = "shw-3dlab";
  it("la commande, les cartes vendues et l'admin ne passent jamais par la vitrine", () => {
    for (const c of ["/r/abc", "/dashboard", "/b/shw-3dlab/confirmed/1", "/b/autre", "/cartes-nfc/avocat-notaire", "/a-propos", "/exemples-sites/garage", "/api/t"]) expect(pagePour(c, q(), b)).toBeNull();
    for (const s of ["p=1", "m=tech", "parrain=X", "depuis=carte", "name=a"]) expect(pagePour("/b/shw-3dlab", q(s), b)).toBeNull();
    expect(pagePour("/configurateur", q("objet=porte_cle"), b)).toBeNull();
  });
  it("les pages de la vitrine, campagnes comprises", () => {
    expect(pagePour("/", q("utm_source=google"), b)).toBe("accueil"); expect(pagePour("/b/shw-3dlab/", q("utm_source=x"), b)).toBe("boutique"); expect(pagePour("/configurateur", q("metier=garage"), b)).toBe("configurateur");
  });
});

describe("du configurateur à la commande", () => {
  const e = { metier: "coiffure", nom: "Léa Martin", l2: "Coiffure", l3: "06 12 34 56 78", picto: "ciseaux", police: "pacifico", fond: "noir", deco: "or", nb: 5, carbone: true, grattoir: true, braille: false };
  it("toutes les valeurs du configurateur existent dans le moteur", () => {
    for (const x of Object.values(COULEUR)) expect(couleurParId(x), x).toBeTruthy();
    for (const x of POLICE) expect(x in POLICES, x).toBe(true); for (const x of PICTO) expect(x in PICTOS, x).toBe(true);
    for (const m of Object.keys(MODELE)) expect(nfcConfigSchema.safeParse(carteVersCommande({ metier: m })!.cfg).success, m).toBe(true);
    for (const x of ["or", "cuivre"]) expect(supplementCouleurs(COULEUR.noir, COULEUR[x])).toBe(300);
    for (const x of Object.keys(COULEUR).filter((k) => !["or", "cuivre"].includes(k))) expect(supplementCouleurs(COULEUR.blanc, COULEUR[x]), x).toBe(0);
  });
  it("la carte dessinée arrive entière", () => {
    const { cfg, quantite } = carteVersCommande(e)!;
    expect(quantite).toBe(5); expect(cfg).toMatchObject({ modele: "coiffure", nom: "Léa Martin", ligne2: "Coiffure", ligne3: "06 12 34 56 78", fond: "noir", accent: "or-soie", police: "pacifico", picto: "ciseaux", surface: "carbone", grattoir: true, braille: false, qr: true });
    expect(legibilite(cfg)).toEqual([]);
  });
  it("des données trafiquées ne cassent rien", () => {
    expect(carteVersCommande(null)).toBeNull(); expect(carteVersCommande({ metier: "__proto__" })).toBeNull();
    const c = carteVersCommande({ ...e, fond: "constructor", police: "<script>", nb: 1e9, nom: "x".repeat(500) })!;
    expect(c.quantite).toBe(50); expect(c.cfg.nom).toHaveLength(40); expect(nfcConfigSchema.safeParse(c.cfg).success).toBe(true);
  });
});

describe("formulaire", () => {
  it("un envoi énorme sans taille annoncée est coupé en route", async () => {
    let lus = 0; const flux = new ReadableStream({ pull(c) { lus++; c.enqueue(new Uint8Array(1_000_000)); } });
    expect(await lireCorps(new Request("http://x", { method: "POST", body: flux, duplex: "half" } as RequestInit), 3_000_000)).toBeNull(); expect(lus).toBeLessThan(8);
    expect((await lireCorps(new Request("http://x", { method: "POST", body: "abc" }), 10))?.byteLength).toBe(3);
  });
  it("adresse du serveur, pas celle du visiteur", () => {
    expect(adresseReseau(new Headers({ "x-real-ip": "1.1.1.1", "x-forwarded-for": "6.6.6.6, 1.1.1.1" }))).toBe("1.1.1.1"); expect(adresseReseau(new Headers({ "x-forwarded-for": "6.6.6.6, 2.2.2.2" }))).toBe("2.2.2.2"); expect(net("a\u0000b")).toBe("ab");
  });
  it("formats, robots et champs", () => {
    expect(typeFichier("Photo.JPG")).toBe("image/jpeg"); expect(typeFichier("piece.stl")).toBe("application/octet-stream");
    for (const n of ["a.svg", "a.html", "a.exe", "a", "a.jpg.js"]) expect(typeFichier(n), n).toBeNull();
    expect(robot("http://x", 9000)).toBe(true); expect(robot("", 300)).toBe(true); expect(robot("", null)).toBe(true); expect(robot("", "8000")).toBe(false);
    expect(demandeSchema.safeParse({ sujet: "autre", nom: "Léa", email: "lea@", message: "x" }).success).toBe(false);
    expect(demandeSchema.parse({ sujet: "piratage", nom: "Léa", email: "lea@exemple.fr", message: "Bonjour" }).sujet).toBe("autre");
  });
});
