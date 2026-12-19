import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: {} }));
import { GUIDES } from "@/lib/guides";
import { METIERS } from "@/lib/metiers";
import { METIERS_PRESENTOIR } from "@/lib/presentoir";
import { pageGuide, pageGuides, pageOutil } from "@/lib/vitrine/texte";
import { lienAvis } from "../vitrine/sources/lien-avis.mjs";

const G = { produits: [], cadeauDes: null }, pages = [...GUIDES.map((g) => [g.slug, pageGuide(g, G)] as const), ["guides", pageGuides(G)] as const, ["outil", pageOutil(G)] as const];
const ECRIRE = "https://search.google.com/local/writereview?placeid=";

describe("lien d'avis Google", () => {
  it("accepte ce que Google donne", () => {
    for (const x of ["https://g.page/r/CdEfGh1234_-xyz/review", "g.page/r/CdEfGh1234_-xyz", " https://g.page/r/CdEfGh1234_-xyz/ "]) expect(lienAvis(x)).toEqual({ lien: "https://g.page/r/CdEfGh1234_-xyz/review" });
    const id = "ChIJLU7jZClu5kcR4PcOOO6p3I0";          // tour Eiffel, identifiant public
    for (const x of [id, ECRIRE + id, `https://www.google.com/maps/search/?api=1&query=x&query_place_id=${id}`, `https://www.google.fr/maps/place/?q=place_id:${id}`]) expect(lienAvis(x)).toEqual({ lien: ECRIRE + id });
  });
  it("retrouve le lieu dans une adresse Maps, même après un autre lieu", () => {
    const u = "https://www.google.com/maps/place/Tour+Eiffel/@48.85,2.29,17z/data=!4m6!3m5!1s0x47e66e2964e34e2d:0x8ddca9ee380ef7e0!8m2!3d48.85!4d2.29";
    expect(lienAvis(u)).toEqual({ lien: ECRIRE + "ChIJLU7jZClu5kcR4PcOOO6p3I0", aVerifier: true });          // reconstruit : à confirmer avant de télécharger
    expect(lienAvis(u.replace("data=", "data=!4m5!3m4!1s0x1111111111111111:0x2222222222222222!8m2"))).toEqual({ lien: ECRIRE + "ChIJLU7jZClu5kcR4PcOOO6p3I0", aVerifier: true });
  });
  it("refuse le reste en disant pourquoi", () => {
    for (const [x, m] of [["", "vide"], ["https://maps.app.goo.gl/abc", "court"], ["https://share.google/abc", "court"], ["https://www.google.com/maps/@48,2,12z", "fiche"], ["https://www.google.com/search?q=boulangerie", "fiche"], ["bonjour", "inconnu"], ["https://exemple.fr", "inconnu"],
      ["https://google.com.pirate.fr/maps/place/x", "inconnu"], ["https://evil@google.com:8080/maps", "inconnu"], ["javascript:alert(1)", "inconnu"], [`${ECRIRE}"><script>`, "inconnu"]]) expect(lienAvis(x), x).toEqual({ motif: m });
  });
  it("l'outil n'envoie rien : aucune requête dans son code", () => {
    for (const f of ["vitrine/sources/outil-avis.js", "vitrine/sources/lien-avis.mjs"]) expect(readFileSync(f, "utf8")).not.toMatch(/fetch\(|XMLHttpRequest|sendBeacon|WebSocket|localStorage|location\./);
    const h = pageOutil(G), js = /src="(\/vitrine\/outil-avis\.[^"]+)"/.exec(h)![1], code = readFileSync(`public${js}`, "utf8");
    expect(code).not.toMatch(/fetch\(|XMLHttpRequest|sendBeacon/); for (const [, c] of code.matchAll(/from"\.\/([^"]+)"/g)) expect(existsSync(`public/vitrine/${c}`), c).toBe(true);
  });
});

describe("guides et outil", () => {
  it.each(pages)("%s : page complète", (nom, h) => {
    expect(h).not.toMatch(/\[\[|\{\{|undefined|NaN/); expect(h.match(/<h1[\s>]/g)).toHaveLength(1); expect(h).not.toContain("noindex");
    expect(/<title>([^<]+)</.exec(h)![1].length).toBeLessThanOrEqual(70);
    for (const [, l] of h.matchAll(/<script type="application\/ld\+json">([^]*?)<\/script>/g)) expect(() => JSON.parse(l)).not.toThrow();
    for (const [, l] of h.matchAll(/href="\/guides\/([^"#?]+)"/g)) expect(GUIDES.some((g) => g.slug === l), l).toBe(true);
    for (const [, l] of h.matchAll(/(?:src|href)="(\/(?:vitrine|brand)\/[^"]+)"/g)) expect(existsSync(`public${l}`), l).toBe(true);
    expect(h).not.toContain("·e"); expect(h).toContain('href="/outils/lien-qr-code-avis-google"');
  });
  it("la foire aux questions de l'outil est lue par Google", () => {
    const f = [...pageOutil(G).matchAll(/ld\+json">([^]*?)<\/script>/g)].map((m) => JSON.parse(m[1])); expect(f.map((x) => x["@type"])).toEqual(["WebApplication", "FAQPage", "BreadcrumbList"]); expect(f[1].mainEntity).toHaveLength(4);
  });
  it("jamais un tri des clients contents dans nos exemples", () => {
    for (const g of GUIDES) for (const s of g.sections) for (const b of s.p) if (typeof b !== "string" && "exemple" in b) expect(b.texte).not.toMatch(/si vous êtes (content|satisfait)|cinq étoiles|5 étoiles/i);
  });
  it("une recherche par page : titres et descriptions tous différents, de bonne longueur", () => {
    const t = [...GUIDES, ...METIERS, ...METIERS_PRESENTOIR]; expect(new Set(t.map((x) => x.titre)).size).toBe(t.length); expect(new Set(t.map((x) => x.description)).size).toBe(t.length);
    for (const x of [...GUIDES, ...METIERS]) { expect(x.titre.length, x.titre).toBeLessThanOrEqual(58); expect(x.description.length, x.slug).toBeLessThanOrEqual(170); }
  });
});
