import { describe, it, expect } from "vitest";
import {
  compterParFiltre, confirmationValide, courrierBloquant, enCirculation, filtrerCartes, libelleValide, membreValide, peutSupprimer,
  planSuppressionLot, prolongerOffre, regleReinitialisation, typeCarte, urlVitrine, validerUrlCarte, type CarteEtat, type LigneFiltrable,
} from "@/lib/cartes-gestion";
import { etatOffre, limiteReclamation } from "@/lib/cartes-nfc";

const J = 86400_000, t0 = new Date("2026-12-17T12:00:00Z");
const neuve: CarteEtat = {
  code: "abc2345", mode: "carte", usage: null, codeReclamation: "K7M2Q9X", customerId: null, bookingId: null, reclameeLe: null,
  premierScan: null, createdAt: new Date(t0.getTime() - 10 * J), offreJusquau: null, clics: 0, puceEcriteLe: null, puceVerifieeLe: null,
  suspendu: false, archive: false, abonnement: null, stripeSubscriptionId: null, lieCourrier: false,
};

describe("type de carte", () => {
  it("classe vitrine, équipe, lien court, offertes et cartes client", () => {
    expect(typeCarte({ ...neuve, usage: "vitrine", codeReclamation: null })).toBe("vitrine");
    expect(typeCarte({ ...neuve, usage: "equipe", codeReclamation: null })).toBe("equipe");
    expect(typeCarte({ ...neuve, usage: "lien", codeReclamation: null })).toBe("lien");
    expect(typeCarte(neuve)).toBe("offerte_vierge");
    expect(typeCarte({ ...neuve, customerId: "c1" })).toBe("offerte_reclamee");
    expect(typeCarte({ ...neuve, codeReclamation: null, bookingId: "b1" })).toBe("client");
    expect(typeCarte({ ...neuve, codeReclamation: null, mode: "lien" })).toBe("lien");
    expect(typeCarte({ ...neuve, usage: "inconnu" })).toBe("offerte_vierge");
  });
});

describe("supprimer ou archiver", () => {
  it("une carte jamais servie peut être supprimée", () => {
    expect(peutSupprimer(neuve)).toEqual({ ok: true, raisons: [] });
    expect(enCirculation(neuve)).toBe(false);
  });
  it("scannée, réclamée, commandée, puce écrite, tournée ou abonnement : archiver seulement", () => {
    for (const c of [{ clics: 1 }, { premierScan: t0 }, { customerId: "c" }, { reclameeLe: t0 }, { bookingId: "b" },
      { puceEcriteLe: t0 }, { puceVerifieeLe: t0 }, { lieCourrier: true }, { stripeSubscriptionId: "sub_1" }]) {
      const r = peutSupprimer({ ...neuve, ...c });
      expect(r.ok).toBe(false);
      expect(r.raisons.length).toBe(1);
    }
    expect(enCirculation({ ...neuve, puceEcriteLe: t0 })).toBe(true);
  });
  it("supprimer un lot : les cartes intactes partent, les autres sont archivées", () => {
    const p = planSuppressionLot([{ ...neuve, id: "1" }, { ...neuve, id: "2", clics: 3 }, { ...neuve, id: "3", customerId: "c" }, { ...neuve, id: "4" }]);
    expect(p).toEqual({ supprimer: ["1", "4"], archiver: ["2", "3"] });
  });
  it("tournée courrier en préparation, imprimée ou distribuée : confirmation exigée", () => {
    expect(courrierBloquant("preparation")).toBe(true);
    expect(courrierBloquant("imprime")).toBe(true);
    expect(courrierBloquant("distribue")).toBe(true);
    expect(courrierBloquant("clos")).toBe(false);
    expect(courrierBloquant("relance")).toBe(false);
  });
});

describe("remise à blanc d'une carte offerte", () => {
  it("vierge : possible sans confirmation tapée", () => {
    expect(regleReinitialisation(neuve)).toEqual({ possible: true, confirmationRequise: false });
  });
  it("réclamée : confirmation tapée obligatoire", () => {
    expect(regleReinitialisation({ ...neuve, customerId: "c", reclameeLe: t0 })).toEqual({ possible: true, confirmationRequise: true });
  });
  it("refusée hors carte offerte, avec commande ou abonnement en cours", () => {
    expect(regleReinitialisation({ ...neuve, codeReclamation: null }).possible).toBe(false);
    expect(regleReinitialisation({ ...neuve, bookingId: "b" }).possible).toBe(false);
    expect(regleReinitialisation({ ...neuve, stripeSubscriptionId: "s", abonnement: "actif" }).possible).toBe(false);
    expect(regleReinitialisation({ ...neuve, stripeSubscriptionId: "s", abonnement: "impaye" }).possible).toBe(false);
    expect(regleReinitialisation({ ...neuve, stripeSubscriptionId: "s", abonnement: "resilie" }).possible).toBe(true);
  });
  it("la confirmation tapée doit être le code de la carte", () => {
    expect(confirmationValide(" ABC2345 ", "abc2345")).toBe(true);
    expect(confirmationValide("abc234", "abc2345")).toBe(false);
    expect(confirmationValide(null, "abc2345")).toBe(false);
    expect(confirmationValide("", "")).toBe(false);
  });
});

describe("liens des cartes vitrine et liens courts", () => {
  it("accepte http(s) et normalise", () => {
    expect(validerUrlCarte(" https://shw3d.pro ")).toEqual({ ok: true, url: "https://shw3d.pro/" });
    expect(validerUrlCarte("https://shw3d.pro/pro/coiffeur-barbier")).toEqual({ ok: true, url: "https://shw3d.pro/pro/coiffeur-barbier" });
  });
  it("refuse le reste", () => {
    for (const u of ["", "shw3d.pro", "javascript:alert(1)", "ftp://x.fr", "https://exemple", "https://a b.fr", `https://x.fr/${"a".repeat(600)}`, "data:text/html,x"])
      expect(validerUrlCarte(u).ok).toBe(false);
  });
  it("jamais vers elle-même (boucle)", () => {
    expect(validerUrlCarte("https://shw3d.pro/r/abc2345", "abc2345").ok).toBe(false);
    expect(validerUrlCarte("https://shw3d.pro/r/zzz9999", "abc2345").ok).toBe(true);
  });
  it("préréglages vitrine", () => {
    const b = "https://shw3d.pro/";
    expect(urlVitrine(b, "accueil")).toBe("https://shw3d.pro");
    expect(urlVitrine(b, "demo")).toBe("https://shw3d.pro/demo");
    expect(urlVitrine(b, "presentoir")).toBe("https://shw3d.pro/presentoir-avis-google");
    expect(urlVitrine(b, "pro", { metier: "garage-mecanicien" })).toBe("https://shw3d.pro/pro/garage-mecanicien");
    expect(urlVitrine(b, "pro", { metier: "../admin" })).toBe("https://shw3d.pro");
    expect(urlVitrine(b, "autre", { autre: " https://instagram.com/x " })).toBe("https://instagram.com/x");
  });
  it("nom interne et membre de l'équipe", () => {
    expect(libelleValide("  Démo   Steven ")).toBe("Démo Steven");
    expect(libelleValide("   ")).toBeNull();
    expect(membreValide("Hugo")).toBe("Hugo");
    expect(membreValide("Pirate")).toBeNull();
  });
});

describe("prolonger une carte offerte", () => {
  it("part de la limite actuelle, et la date prolongée est prise en compte", () => {
    const d = prolongerOffre(neuve, 6, t0);
    expect(d.getTime()).toBeGreaterThan(limiteReclamation(neuve).getTime());
    const vieille = { ...neuve, createdAt: new Date(t0.getTime() - 400 * J) };
    expect(etatOffre(vieille, t0)).toBe("expiree");
    const p = prolongerOffre(vieille, 1, t0);
    expect(p.getTime()).toBeGreaterThan(t0.getTime());
    expect(etatOffre({ ...vieille, offreJusquau: p }, t0)).toBe("stock");
    expect(prolongerOffre(neuve, 999, t0).getTime()).toBe(prolongerOffre(neuve, 24, t0).getTime());
  });
});

describe("liste : filtres, recherche, tri, comptes", () => {
  const l = (o: Partial<LigneFiltrable>): LigneFiltrable => ({ code: "aaaa", type: "client", archive: false, suspendu: false, lot: null, puce: "a-ecrire",
    proprietaire: null, libelle: null, client: null, destination: "Carte de contact", creeLe: t0, scans: 0, ...o });
  const lignes = [
    l({ code: "v1", type: "vitrine", libelle: "Démo Steven", proprietaire: "Steven", scans: 5, creeLe: new Date(t0.getTime() - J) }),
    l({ code: "o1", type: "offerte_vierge", lot: "Salon", puce: "ecrite" }),
    l({ code: "o2", type: "offerte_vierge", lot: "Salon", archive: true }),
    l({ code: "c1", type: "client", suspendu: true, client: "Élodie Martin", scans: 9 }),
  ];
  it("archivées masquées par défaut, visibles dans leur filtre", () => {
    expect(filtrerCartes(lignes, {}).map((x) => x.code).sort()).toEqual(["c1", "o1", "v1"]);
    expect(filtrerCartes(lignes, { filtre: "archivee" }).map((x) => x.code)).toEqual(["o2"]);
    expect(filtrerCartes(lignes, { filtre: "suspendue" }).map((x) => x.code)).toEqual(["c1"]);
  });
  it("lot, puce, membre, recherche sans accents", () => {
    expect(filtrerCartes(lignes, { lot: "Salon" }).map((x) => x.code)).toEqual(["o1"]);
    expect(filtrerCartes(lignes, { lot: "-" }).map((x) => x.code).sort()).toEqual(["c1", "v1"]);
    expect(filtrerCartes(lignes, { puce: "ecrite" }).map((x) => x.code)).toEqual(["o1"]);
    expect(filtrerCartes(lignes, { proprietaire: "Steven" }).map((x) => x.code)).toEqual(["v1"]);
    expect(filtrerCartes(lignes, { q: "elodie" }).map((x) => x.code)).toEqual(["c1"]);
    expect(filtrerCartes(lignes, { q: "demo" }).map((x) => x.code)).toEqual(["v1"]);
  });
  it("tri et comptes par filtre", () => {
    expect(filtrerCartes(lignes, { tri: "scans" }).map((x) => x.code)).toEqual(["c1", "v1", "o1"]);
    expect(filtrerCartes(lignes, { tri: "ancien" })[0].code).toBe("v1");
    const n = compterParFiltre(lignes, {});
    expect(n.actives).toBe(3);
    expect(n.offerte_vierge).toBe(1);
    expect(n.archivee).toBe(1);
    expect(n.suspendue).toBe(1);
    expect(n.vitrine).toBe(1);
    expect(compterParFiltre(lignes, { lot: "Salon" }).archivee).toBe(1);
  });
});
