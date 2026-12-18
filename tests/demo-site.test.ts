import { describe, it, expect } from "vitest";
import { writeFileSync } from "fs";
import { CONTENUS } from "@/lib/demo-site/metiers";
import { rendreSite, tel } from "@/lib/demo-site/rendu";

const f = { nom: "SERRURIER BRAND", metier: "serrurier", ville: "SAINT-MANDE", telephone: "+33 1 23 45 67 89", jeton: "abc" };
describe("moteur de sites de démonstration", () => {
  it("rend tous les métiers, en privé et clairement non officiel", () => {
    for (const m of Object.keys(CONTENUS)) {
      const h = rendreSite({ ...f, metier: m });
      expect(h).toContain("noindex"); expect(h).toContain("Ce n'est pas son site officiel"); expect(h).toContain("Supprimer cette page");
      expect(h).not.toMatch(/undefined|null/);
      if (process.env.APERCU_DEMO) writeFileSync(`${process.env.APERCU_DEMO}/${m}.html`, h);
    }
  });
  it("échappe les données et refuse un faux numéro", () => {
    expect(rendreSite({ ...f, nom: "<script>x</script>" })).not.toContain("<script>");
    expect(tel("123")).toBeNull(); expect(tel("+33 1 23 45 67 89")).toBe("0123456789");
  });
});
