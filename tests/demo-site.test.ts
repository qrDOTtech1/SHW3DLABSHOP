import { describe, it, expect } from "vitest";
import { existsSync } from "fs";
import { CONTENUS } from "@/lib/demo-site/metiers";
import { GABARITS, rendreExemple, rendreSite, tel } from "@/lib/demo-site/rendu";
import { reponseHtml } from "@/lib/demo-site/pages";

const f = { nom: "SERRURIER BRAND", metier: "serrurier", ville: "SAINT-MANDE", telephone: "+33 1 23 45 67 89", jeton: "abc" };
const sain = (h: string) => {
  expect(h).not.toMatch(/\{\{|undefined|>null|Vincennes/); expect(h).not.toMatch(/<script(?![^>]* src=)/); expect(h).not.toMatch(/\son[a-z]+="/); expect(h).not.toMatch(/(src|href)="https?:\/\/(?!shw3d\.pro)/);
};
describe("moteur de sites de démonstration", () => {
  it("un gabarit par métier, privé, clairement non officiel, sans script intégré ni ressource externe", () => {
    expect(Object.keys(GABARITS).sort()).toEqual(Object.keys(CONTENUS).sort());
    for (const m of Object.keys(CONTENUS)) for (const jeton of ["abc", "xyz12", "k9"]) {
      const h = rendreSite({ ...f, metier: m, jeton, expire: "18 janvier 2027", mesure: true }); sain(h);
      for (const t of ["noindex", "Ce n'est pas son site officiel", "Supprimer cette page", "Serrurier Brand", "à Saint-Mande", "01 23 45 67 89", `/proposition/${jeton}/mesure`, 'value="interesse"', "18 janvier 2027"]) expect(h).toContain(t);
      expect(h).not.toContain(GABARITS[m].nom);
      for (const [, s] of h.matchAll(/(?:src="|url\()(\/demo-sites\/[^")]+)/g)) expect(existsSync(`public${s}`), s).toBe(true);
    }
  });
  it("sans téléphone : aucun lien d'appel, la demande mène au bas de page", () => {
    const h = rendreSite({ ...f, telephone: null }); sain(h); expect(h).not.toMatch(/tel:|sms:|data-tel/); expect(h).not.toContain("data-mesure");
  });
  it("varie d'une entreprise à l'autre, reste stable pour la même", () => {
    const pages = ["a1", "b2", "c3", "d4", "e5", "f6"].map((jeton) => rendreSite({ ...f, jeton }).replaceAll(jeton, "")); expect(new Set(pages).size).toBeGreaterThan(2);
    expect(rendreSite(f)).toBe(rendreSite(f));
  });
  it("échappe les données et refuse un faux numéro", () => {
    const h = rendreSite({ ...f, nom: "<script>x</script> {{TEL}} $&", ville: "\"><img src=x>" }); expect(h).not.toContain("<script>x"); expect(h).not.toContain("<img"); expect(h).toContain("{{TEL}} $&amp;");
    expect(tel("123")).toBeNull(); expect(tel("+33 1 23 45 67 89")).toBe("0123456789");
  });
  it("exemples publics : entreprise inventée, métier inconnu refusé", () => {
    for (const m of Object.keys(CONTENUS)) { const h = rendreExemple(m)!; expect(h).toContain("Entreprise fictive"); expect(h).not.toContain("<form"); expect(h).not.toMatch(/\{\{/); }
    expect(rendreExemple("constructor")).toBeNull(); expect(rendreExemple("x")).toBeNull();
    expect(reponseHtml("").headers.get("Content-Security-Policy")).toContain("script-src 'self';");
  });
});
