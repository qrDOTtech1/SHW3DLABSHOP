import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { anneeCopyright, annonceReseau, avancer, choisirContact, coupleDe, defauts, domainesPossibles, emailAcceptable, estReseau, filtrerEntreprise, nomPropre, pageVide, preuveSite, refuseDemarchage, robotsPermet, telephoneDuSite, type EntrepriseSirene } from "@/lib/demo-site/regles";
import { ipPublique } from "@/lib/demo-site/trouveur";
import { VILLES } from "@/lib/demo-site/villes";

const E = (x: Partial<EntrepriseSirene> = {}, e: object = {}): EntrepriseSirene => ({
  siren: "948528807", nom_complet: "TOITURES MARTIN (TM)", nature_juridique: "5710", categorie_entreprise: "PME", tranche_effectif_salarie: "01", nombre_etablissements_ouverts: 1,
  statut_diffusion: "O", opposition_diffusion_commerciale: false, etat_administratif: "A",
  matching_etablissements: [{ etat_administratif: "A", code_postal: "94160", libelle_commune: "SAINT-MANDE", commune: "94067", liste_enseignes: null, statut_diffusion_etablissement: "O", ...e }], ...x });
const exclu = (r: EntrepriseSirene) => { const f = filtrerEntreprise(r, "couvreur"); return "exclu" in f ? f.exclu : null; };

describe("démos : filtres des entreprises", () => {
  it("garde une petite société indépendante", () => {
    expect(filtrerEntreprise(E(), "couvreur")).toEqual({ candidat: { siren: "948528807", nom: "Toitures Martin", raison: "TOITURES MARTIN", metier: "couvreur", codePostal: "94160", ville: "SAINT-MANDE", commune: "94067" } });
  });
  it("écarte grands groupes, 50 salariés et plus, plus de 3 sites", () => {
    for (const c of ["GE", "ETI"]) expect(exclu(E({ categorie_entreprise: c }))).toBe("taille");
    for (const t of ["21", "22", "31", "53", "??"]) expect(exclu(E({ tranche_effectif_salarie: t }))).toBe("taille");
    expect(exclu(E({ tranche_effectif_salarie: "12" }))).toBeNull();
    expect(exclu(E({ nombre_etablissements_ouverts: 4 }))).toBe("taille"); expect(exclu(E({ nombre_etablissements_ouverts: 3 }))).toBeNull();
  });
  it("un miroitier ne reçoit pas une démo de peintre, un peintre-vitrier si", () => {
    const peintre = (n: string) => "candidat" in filtrerEntreprise(E({ nom_complet: n }), "peintre");
    for (const n of ["MIROITERIE PACA", "VITRERIE DU PORT", "MARTIN VITRIERS"]) expect(peintre(n), n).toBe(false);
    for (const n of ["PEINTURE VITRERIE MARTIN", "VITRY PEINTURE", "MARTIN RENOVATION"]) expect(peintre(n), n).toBe(true);
  });
  it("écarte les réseaux, par nom, enseigne ou domaine", () => {
    for (const n of ["MIDAS CRETEIL", "SARL POINT S ANGERS", "Répar'Stores Nantes", "GARAGE AD DUPONT", "CITROËN VANNES"]) expect(estReseau(n)).toBe(true);
    expect(estReseau("garage-euromaster-lyon.fr")).toBe(true); expect(exclu(E({}, { liste_enseignes: ["SPEEDY"] }))).toBe("reseau");
    for (const n of ["Garage Adam", "Menuiserie Fordel", "Ponts et Toits", "Plomberie Dupont"]) expect(estReseau(n)).toBe(false);
  });
  it("écarte diffusion restreinte, particulier sans enseigne, entreprise fermée", () => {
    expect(exclu(E({ statut_diffusion: "P" }))).toBe("diffusion"); expect(exclu(E({ statut_diffusion: undefined }))).toBe("diffusion");
    expect(exclu(E({}, { statut_diffusion_etablissement: "P" }))).toBe("diffusion"); expect(exclu(E({ opposition_diffusion_commerciale: true }))).toBe("diffusion");
    expect(exclu(E({ nature_juridique: "1000" }))).toBe("particulier"); expect(exclu(E({ nature_juridique: "1000" }, { liste_enseignes: ["LE BON TOIT"] }))).toBeNull();
    expect(exclu(E({}, { etat_administratif: "F" }))).toBe("fermee");
  });
  it("noms et domaines", () => {
    expect(nomPropre("BC COMPAGNON COUVREUR ST MAUR")).toBe("BC Compagnon Couvreur St Maur");
    expect(domainesPossibles({ nom: "Toitures Martin", raison: "SARL TOITURES MARTIN" })).toEqual(["toituresmartin.fr", "toituresmartin.com", "toitures-martin.fr", "toitures-martin.com"]);
    expect(domainesPossibles({ nom: "ABC", raison: "SAS ABC" })).toEqual([]);
  });
});

const PAGE = (corps: string, tete = '<meta name="viewport" content="width=device-width">') => `<html><head>${tete}</head><title>Plombier à Vannes, dépannage</title><meta name="description" content="x"><body><h1>Plombier</h1>${corps}</body></html>`;
describe("démos : défauts objectifs", () => {
  it("année : la plus récente, jamais une licence de code ni une année écrite par script", () => {
    expect(anneeCopyright("<p>© Haguenier 2009-2016 - Mentions</p>")).toBe(2016); expect(anneeCopyright("&copy; 2015 - 2026 Dupont")).toBe(2026); expect(anneeCopyright("2019 © Dupont")).toBe(2019);
    expect(anneeCopyright("<style>/* Copyright (c) 2015 Daniel Eden */</style><p>Bonjour</p>")).toBeNull();
    expect(anneeCopyright("© 2015 - <script>document.write(new Date().getFullYear())</script>")).toBeNull();
    expect(anneeCopyright('© 2015 <span id="year"></span>')).toBeNull(); expect(anneeCopyright("Depuis 2012")).toBeNull();
  });
  it("défauts", () => {
    expect(defauts({ sansHttps: false, accueil: PAGE("© 2026") })).toEqual([]); expect(defauts({ sansHttps: false, accueil: PAGE("© 2022") })).toEqual([]);
    expect(defauts({ sansHttps: true, accueil: PAGE("© 2021", "") })).toEqual(["Pas de https", "Pas d'affichage mobile", "Copyright 2021"]);
    expect(defauts({ sansHttps: false, accueil: PAGE("© 2018"), autres: [PAGE("© 2025")] })).toEqual([]);
    // site moderne et entretenu, seul le bas de page est vieux : pas une cible
    expect(defauts({ sansHttps: false, accueil: PAGE("Avis publié le 8 avril 2025 © 2020") })).toEqual([]); expect(defauts({ sansHttps: false, accueil: PAGE('<img src="/uploads/2024/03/a.jpg"> © 2015') })).toEqual([]);
    expect(defauts({ sansHttps: false, accueil: PAGE("© 2020") })).toEqual([]); expect(defauts({ sansHttps: false, accueil: PAGE("© 2015") })).toEqual(["Copyright 2015"]);
  });
  it("pages d'attente, réseau annoncé, refus de démarchage", () => {
    expect(pageVide("court")).toBe(true); expect(pageVide("Ce domaine est à vendre " + "x".repeat(500))).toBe(true); expect(pageVide("Plomberie ".repeat(60))).toBe(false);
    expect(annonceReseau("Devenir franchisé")).toBe(true); expect(annonceReseau("Franchise d'assurance offerte")).toBe(false);
    expect(refuseDemarchage("Démarchage commercial interdit")).toBe(true); expect(refuseDemarchage("Nous ne faisons pas de publicité")).toBe(false);
  });
});

describe("démos : preuve du site", () => {
  const c = { siren: "948528807", nom: "Toitures Martin", raison: "TOITURES MARTIN", codePostal: "94160", ville: "SAINT-MANDE" };
  it("SIREN, SIRET ou TVA", () => {
    for (const t of ["RCS 948 528 807", "SIRET 948.528.807.00019", "FR70948528807"]) expect(preuveSite(t, c)).toBe("siren");
    expect(preuveSite("n° 1948528807", c)).toBeNull();
  });
  it("nom et commune ensemble, sauf si un autre SIREN est affiché", () => {
    expect(preuveSite("Toitures Martin, artisan à Saint-Mandé", c)).toBe("ville"); expect(preuveSite("Toitures Martin 94160", c)).toBe("ville");
    expect(preuveSite("Artisan à Saint-Mandé", c)).toBeNull(); expect(preuveSite("Toitures Martin à Brest", c)).toBeNull();
    expect(preuveSite("Toitures Martin à Saint-Mandé, SIREN 314 943 952", c)).toBeNull();
    expect(preuveSite("Toitures Martin à Saint-Mandé. Hébergeur OVH, RCS Lille 424 761 419", c)).toBe("ville");
  });
});

describe("démos : contact publié", () => {
  const site = "https://www.toitures-martin.fr/";
  it("adresse de l'entreprise seulement, avec sa page", () => {
    expect(choisirContact([{ url: site, html: "web@agence-pixel.com" }, { url: site + "contact", html: '<a href="mailto:contact@toitures-martin.fr">x</a> toitures.martin@orange.fr' }], site)).toEqual({ email: "contact@toitures-martin.fr", page: site + "contact" });
    expect(choisirContact([{ url: site, html: "web@agence-pixel.com" }], site)).toBeNull();
    for (const e of ["noreply@toitures-martin.fr", "webmaster@toitures-martin.fr", "dpo@toitures-martin.fr"]) expect(emailAcceptable(e, site)).toBe(false);
    expect(emailAcceptable("contact@toitures-martin.com", site)).toBe(true);
  });
  it("téléphone", () => {
    expect(telephoneDuSite(['<a href="tel:+33%201 48 82 05 38">Appeler</a>'])).toBe("0148820538"); expect(telephoneDuSite(["<p>Tél. 06.12.34.56.78</p>"])).toBe("0612345678"); expect(telephoneDuSite(["SIRET 94852880700019, 0899 12 34 56"])).toBe("");
  });
  it("robots.txt : chemin, groupe à notre nom, règle la plus longue", () => {
    expect(robotsPermet("User-agent: *\nDisallow: /", "/")).toBe(false); expect(robotsPermet("User-agent: *\nDisallow:", "/")).toBe(true); expect(robotsPermet("", "/")).toBe(true);
    expect(robotsPermet("User-agent: *\nDisallow: /contact", "/")).toBe(true); expect(robotsPermet("User-agent: *\nDisallow: /contact", "/contact")).toBe(false);
    expect(robotsPermet("User-agent: *\nDisallow: /\nAllow: /$", "/")).toBe(true); expect(robotsPermet("User-agent: SHW3D\nDisallow: /\n\nUser-agent: *\nAllow: /", "/")).toBe(false);
    expect(robotsPermet("User-agent: GPTBot\nDisallow: /\n\nUser-agent: *\nDisallow: /wp-admin/", "/")).toBe(true);
  });
  it("jamais d'adresse réseau privée", () => { for (const i of ["127.0.0.1", "10.1.2.3", "192.168.1.1", "169.254.169.254", "172.20.0.1", "100.64.0.1"]) expect(ipPublique(i)).toBe(false); expect(ipPublique("213.186.33.5")).toBe(true); });
});

describe("démos : parcours et référencement", () => {
  it("avance page par page, retente 3 fois, puis repart au début", () => {
    expect(avancer({ etape: 0, page: 1, essais: 0 }, { ok: true, totalPages: 3 }, 9)).toEqual({ etape: 0, page: 2, essais: 0 });
    expect(avancer({ etape: 0, page: 10, essais: 0 }, { ok: true, totalPages: 50 }, 9)).toEqual({ etape: 1, page: 1, essais: 0 });
    expect(avancer({ etape: 4, page: 2, essais: 1 }, { ok: false, totalPages: 1 }, 9)).toEqual({ etape: 4, page: 2, essais: 2 });
    expect(avancer({ etape: 8, page: 1, essais: 2 }, { ok: false, totalPages: 1 }, 9)).toEqual({ etape: 0, page: 1, essais: 0 });
    expect(VILLES.length).toBeGreaterThan(900); expect(VILLES.every((v) => v.nom && v.lat > 41 && v.lat < 52 && v.lon > -6 && v.lon < 10)).toBe(true);
  });
  it("absent du plan du site", () => { expect(readFileSync("src/app/sitemap.ts", "utf8")).not.toContain("proposition"); });
});

describe("petits défauts et parcours", () => {
  it("un petit défaut isolé ne suffit pas, un cumul oui", () => {
    const page = (tete: string, corps: string) => `<html><head><meta name="viewport" content="x">${tete}</head><body>${corps}</body></html>`, f = (a: string) => defauts({ sansHttps: false, accueil: a });
    const bon = '<title>Plombier à Vannes, dépannage</title><meta name="description" content="x">';
    expect(f(page(bon, '<h1>Plombier</h1> <a href="tel:0297000000">02 97 00 00 00</a>'))).toEqual([]);
    expect(f(page(bon, "<h1>Plombier</h1> 02 97 00 00 00"))).toEqual([]);
    expect(f(page("<title>Plombier à Vannes, dépannage</title>", "<h1>Plombier</h1> 02 97 00 00 00"))).toEqual(["Téléphone non cliquable", "Pas de description pour Google"]);
    expect(f(page("<title>Accueil</title>", "<p>Bonjour</p>"))).toHaveLength(3);
  });
  it("le parcours visite chaque couple ville et métier une seule fois, en changeant de ville", () => {
    const vus = new Set(Array.from({ length: 9880 }, (_, i) => { const c = coupleDe(i, 988); return `${c.ville}-${c.naf}`; })); expect(vus.size).toBe(9880);
    expect(coupleDe(0, 988).ville).not.toBe(coupleDe(1, 988).ville);
  });
});
