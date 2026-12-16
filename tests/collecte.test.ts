import { describe, it, expect } from "vitest";
import { avancerCycle, changements, choisirEmail, choisirRegleDue, codePostalFrancais, domaine, etapesCycle, extraireEmails, lireTags, prochainRun, regleDue, requeteRayon, requeteVille, robotsInterdit, versProspect } from "@/lib/collecte";
import { cleDoublon } from "@/lib/prospection";

const DATE = new Date("2026-12-17T10:00:00Z");

describe("collecte : requête Overpass", () => {
  it("filtres : cle=valeur valides seulement", () => {
    expect(lireTags("shop=hairdresser\n  craft = plumber \nn'importe quoi\nshop=\"x\"]")).toEqual([
      { cle: "shop", valeur: "hairdresser" }, { cle: "craft", valeur: "plumber" }]);
  });
  it("ville : commune française niveau 8 avec code INSEE, un nwr par filtre, centre + tags", () => {
    const q = requeteVille("shop=hairdresser\nshop=barber", 'Saint-"Maur');
    expect(q).toContain('[out:json][timeout:60]');
    expect(q).not.toContain("area.fr");   // filtre « dans la France » retiré : il renvoyait vide sans erreur
    expect(q).toContain('["admin_level"="8"]["name"="Saint-\\"Maur"]["ref:INSEE"]->.a;');
    expect(q).toContain('nwr["shop"="hairdresser"](area.a);');
    expect(q).toContain('nwr["shop"="barber"](area.a);');
    expect(q.trim().endsWith("out center tags;")).toBe(true);
  });
  it("rayon : around en mètres, plafonné à 30 km", () => {
    expect(requeteRayon("craft=plumber", 48.85, 2.35, 5)).toContain('nwr["craft"="plumber"](around:5000,48.85,2.35);');
    expect(requeteRayon("craft=plumber", 48.85, 2.35, 99)).toContain("around:30000,");
  });
});

describe("collecte : élément OSM -> prospect", () => {
  it("convertit un nœud complet", () => {
    const p = versProspect({ type: "node", id: 123, lat: 48.8, lon: 2.4, tags: {
      name: "Salon Lumière", "addr:housenumber": "12", "addr:street": "rue de Paris", "addr:postcode": "94300", "addr:city": "Vincennes",
      "contact:phone": "+33 1 23 45 67 89", email: "Contact@Salon.fr", website: "https://salon.fr", opening_hours: "Tu-Sa 09:00-19:00" } },
      { metier: "Coiffeur", ville: "Vincennes", date: DATE })!;
    expect(p).toMatchObject({ osmId: "node/123", entreprise: "Salon Lumière", adresse: "12 rue de Paris", codePostal: "94300", ville: "Vincennes",
      telephone: "+33 1 23 45 67 89", email: "contact@salon.fr", site: "https://salon.fr", horaires: "Tu-Sa 09:00-19:00", lat: 48.8, lon: 2.4, metier: "Coiffeur" });
    expect(p.source).toBe("OpenStreetMap node/123 (ODbL) - collecte 2026-12-17");
  });
  it("way : centre, ville de la règle par défaut ; sans nom = ignoré", () => {
    const p = versProspect({ type: "way", id: 9, center: { lat: 1, lon: 2 }, tags: { name: "Garage", phone: "0102030405" } }, { metier: "Garage", ville: "Montreuil", date: DATE })!;
    expect(p).toMatchObject({ osmId: "way/9", ville: "Montreuil", lat: 1, lon: 2, telephone: "0102030405", adresse: "", codePostal: "" });
    expect(versProspect({ type: "node", id: 1, tags: { shop: "bakery" } }, { metier: "", ville: "", date: DATE })).toBeNull();
  });
  it("code postal français", () => {
    expect(codePostalFrancais("94300")).toBe(true);
    expect(codePostalFrancais("20000")).toBe(true);
    expect(codePostalFrancais("1000")).toBe(false);
    expect(codePostalFrancais("99000")).toBe(false);
  });
  it("mises à jour : seulement les valeurs OSM non vides et différentes", () => {
    const osm = versProspect({ type: "node", id: 1, tags: { name: "X", phone: "0600000000", website: "" } }, { metier: "", ville: "", date: DATE })!;
    expect(changements({ telephone: "0611111111", email: "a@b.fr", site: "s.fr", horaires: "", adresse: "" }, osm)).toEqual({ telephone: "0600000000" });
    expect(changements({ telephone: "0600000000", email: "", site: "", horaires: "", adresse: "" }, osm)).toEqual({});
  });
});

describe("collecte : emails des sites", () => {
  it("extrait, décode mailto, écarte images, exemples et services tiers", () => {
    const html = `<a href="mailto:bonjour%40salon.fr?subject=x">écrire</a> logo@2x.png icon@salon.png
      user@example.com x@sentry.io a@wixpress.com contact@domain.com info@salon.fr tres.long.adresse.qui.depasse.quarante@salon.fr 12345678@salon.fr`;
    expect(extraireEmails(html).sort()).toEqual(["bonjour@salon.fr", "info@salon.fr"]);
  });
  it("préfère le domaine du site, puis contact@/info@, puis la plus courte", () => {
    expect(choisirEmail(["salon@gmail.com", "zz@salon.fr"], "https://www.salon.fr/")).toBe("zz@salon.fr");
    expect(choisirEmail(["zz@salon.fr", "contact@salon.fr"], "salon.fr")).toBe("contact@salon.fr");
    expect(choisirEmail(["abcdef@gmail.com", "ab@orange.fr"], "salon.fr")).toBe("ab@orange.fr");
    expect(choisirEmail([], "salon.fr")).toBeNull();
    expect(domaine("www.Salon.fr/contact")).toBe("salon.fr");
  });
  it("robots.txt : Disallow: / pour tous", () => {
    expect(robotsInterdit("User-agent: *\nDisallow: /")).toBe(true);
    expect(robotsInterdit("User-agent: Googlebot\nDisallow: /\n\nUser-agent: *\nDisallow: /admin")).toBe(false);
    expect(robotsInterdit("User-agent: Bingbot\nUser-agent: *\nDisallow: / # tout")).toBe(true);
    expect(robotsInterdit("")).toBe(false);
  });
});

describe("collecte : dédoublonnage et échéances", () => {
  it("les clés d'un prospect OSM retrouvent un prospect importé à la main", () => {
    const osm = versProspect({ type: "node", id: 5, tags: { name: "Boulangerie Martin", phone: "+33 1 43 00 00 01" } }, { metier: "", ville: "Vincennes", date: DATE })!;
    const manuel = cleDoublon({ telephone: "01 43 00 00 01", entreprise: "Autre nom", ville: "Paris" });
    expect(cleDoublon(osm).some((k) => manuel.includes(k))).toBe(true);
    expect(cleDoublon(osm)).toContain("n:boulangerie martin|vincennes");
  });
  it("règle due selon fréquence et état", () => {
    const h = (n: number) => new Date(DATE.getTime() - n * 3600_000);
    expect(regleDue({ active: true, frequence: "quotidienne", dernierRun: null }, DATE)).toBe(true);
    expect(regleDue({ active: false, frequence: "quotidienne", dernierRun: null }, DATE)).toBe(false);
    expect(regleDue({ active: true, frequence: "quotidienne", dernierRun: h(23) }, DATE)).toBe(false);
    expect(regleDue({ active: true, frequence: "quotidienne", dernierRun: h(24) }, DATE)).toBe(true);
    expect(regleDue({ active: true, frequence: "hebdomadaire", dernierRun: h(100) }, DATE)).toBe(false);
    expect(regleDue({ active: true, frequence: "hebdomadaire", dernierRun: h(168) }, DATE)).toBe(true);
  });
});

describe("collecte : cycle reprenable (une ville par passage)", () => {
  const D = new Date("2026-12-16T12:00:00Z");
  const h = (n: number) => new Date(D.getTime() - n * 3600_000);
  const base = { active: true, frequence: "hebdomadaire", dernierRun: h(1), prochaineVille: 0 };

  it("une règle en cours de cycle est due même si sa fréquence n'est pas écoulée", () => {
    expect(regleDue(base, D)).toBe(false);
    expect(regleDue({ ...base, prochaineVille: 3 }, D)).toBe(true);
    expect(regleDue({ ...base, prochaineVille: 3, active: false }, D)).toBe(false);
    expect(prochainRun({ ...base, prochaineVille: 2 })!.getTime()).toBeLessThanOrEqual(Date.now());
  });

  it("choisit d'abord les cycles en cours, puis la plus en retard", () => {
    const a = { ...base, nom: "a", dernierRun: h(500) };
    const b = { ...base, nom: "b", dernierRun: null };
    const c = { ...base, nom: "c", prochaineVille: 4 };
    expect(choisirRegleDue([a, b, c], D)?.nom).toBe("c");
    expect(choisirRegleDue([a, b], D)?.nom).toBe("b");
    expect(choisirRegleDue([a], D)?.nom).toBe("a");
    expect(choisirRegleDue([base], D)).toBeNull();
  });

  it("étapes : une par ville, une seule pour un rayon", () => {
    expect(etapesCycle({ zoneType: "villes", villes: "Nice\n\nAntibes\n" })).toEqual(["Nice", "Antibes"]);
    expect(etapesCycle({ zoneType: "rayon", villes: "Nice" })).toEqual([""]);
  });

  it("avance d'une ville, archive en fin de cycle complet", () => {
    let e = { prochaineVille: 0, essaisVille: 0, echecsCycle: 0 };
    let r = avancerCycle(e, 3, true);
    expect(r).toMatchObject({ prochaineVille: 1, finCycle: false, archiver: false });
    r = avancerCycle(r, 3, true);
    r = avancerCycle(r, 3, true);
    expect(r).toMatchObject({ prochaineVille: 0, essaisVille: 0, echecsCycle: 0, finCycle: true, archiver: true });
    e = { prochaineVille: 0, essaisVille: 0, echecsCycle: 0 };
    expect(avancerCycle(e, 1, true)).toMatchObject({ finCycle: true, archiver: true });
  });

  it("une ville en échec est retentée 3 fois puis sautée ; pas d'archivage dans ce cycle", () => {
    let r = avancerCycle({ prochaineVille: 1, essaisVille: 0, echecsCycle: 0 }, 3, false);
    expect(r).toMatchObject({ prochaineVille: 1, essaisVille: 1, sautee: false });
    r = avancerCycle(r, 3, false);
    expect(r).toMatchObject({ prochaineVille: 1, essaisVille: 2 });
    r = avancerCycle(r, 3, false);
    expect(r).toMatchObject({ prochaineVille: 2, essaisVille: 0, echecsCycle: 1, sautee: true });
    r = avancerCycle(r, 3, true);
    expect(r).toMatchObject({ prochaineVille: 0, finCycle: true, archiver: false, echecsCycle: 0 });
  });
});
