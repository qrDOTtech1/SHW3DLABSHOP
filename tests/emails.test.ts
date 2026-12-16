import { describe, expect, it } from "vitest";
import {
  adresseDe, authentificationDouteuse, destinatairesTransfert, listeAdresses, localValide, nettoyerHtml,
  nomDe, nomParDefaut, objetNormalise, prefixer, texteEnHtml, threadKey,
} from "@/lib/courriels";

describe("fils de discussion", () => {
  it("normalise les préfixes Re/Fwd/TR répétés", () => {
    expect(objetNormalise("RE: Fwd: TR : Re[2]: Devis  carte")).toBe("devis carte");
    expect(objetNormalise("Devis")).toBe("devis");
  });
  it("même fil pour une réponse du même interlocuteur", () => {
    expect(threadKey("Re: Devis", "Jean <JEAN@ex.fr>")).toBe(threadKey("Devis", "jean@ex.fr"));
    expect(threadKey("Devis", "a@ex.fr")).not.toBe(threadKey("Devis", "b@ex.fr"));
  });
  it("préfixe sans doubler", () => {
    expect(prefixer("Re: X", "Re")).toBe("Re: X");
    expect(prefixer("X", "Re")).toBe("Re: X");
    expect(prefixer("TR: X", "Fwd")).toBe("TR: X");
  });
  it("lit nom et adresse", () => {
    expect(adresseDe('"Jean Dupont" <Jean@Ex.fr>')).toBe("jean@ex.fr");
    expect(nomDe('"Jean Dupont" <jean@ex.fr>')).toBe("Jean Dupont");
    expect(nomDe("jean@ex.fr")).toBe("");
  });
});

describe("texte vers HTML", () => {
  it("échappe, crée les liens et les retours à la ligne", () => {
    const h = texteEnHtml("<b>Salut</b> & voir https://shw3d.pro/x?a=1.\nfin");
    expect(h).toContain("&lt;b&gt;Salut&lt;/b&gt; &amp;");
    expect(h).toContain('<a href="https://shw3d.pro/x?a=1">https://shw3d.pro/x?a=1</a>.');
    expect(h).toContain("<br>");
    expect(h).not.toContain("<b>");
  });
  it("ne crée pas de lien javascript:", () => {
    expect(texteEnHtml("javascript:alert(1)")).not.toContain("<a");
  });
});

describe("nettoyage HTML", () => {
  it("retire scripts, gestionnaires on* et URL javascript:", () => {
    const { html } = nettoyerHtml(`<p onclick="x()" onMouseOver='y()'>a</p><script>alert(1)</script><SCRIPT src=x></SCRIPT><a href=" javascript:alert(1)">l</a><a href="vbscript:x">v</a><iframe src="https://e.vil"></iframe><img src=x onerror=alert(1)>`);
    expect(html).not.toMatch(/script/i);
    expect(html).not.toMatch(/\son[a-z]+\s*=/i);
    expect(html).not.toMatch(/javascript:|vbscript:/i);
    expect(html).not.toMatch(/iframe/i);
    expect(html).toContain("<p>a</p>");
  });
  it("bloque les images distantes par défaut, les autorise sur demande", () => {
    const src = `<img src="https://track.ex/p.gif"><div style="background:url(https://ex/a.png)">x</div>`;
    const bloque = nettoyerHtml(src);
    expect(bloque.imagesBloquees).toBe(2);
    expect(bloque.html).not.toContain("https://track.ex");
    const ouvert = nettoyerHtml(src, { images: true });
    expect(ouvert.imagesBloquees).toBe(0);
    expect(ouvert.html).toContain("https://track.ex/p.gif");
  });
  it("garde les images data: mais pas un lien data:", () => {
    const { html } = nettoyerHtml(`<img src="data:image/png;base64,AAA"><a href="data:text/html,<script>">x</a>`);
    expect(html).toContain("data:image/png");
    expect(html).not.toContain("data:text/html");
  });
});

describe("expéditeur", () => {
  it("valide la partie locale", () => {
    for (const ok of ["steven", "hugo", "commandes", "a.b-c_d", "x1"]) expect(localValide(ok)).toBe(true);
    for (const ko of ["", "Steven", "a b", "a@b", ".a", "a.", "a..b", "x".repeat(41), "é"]) expect(localValide(ko)).toBe(false);
  });
  it("nom affiché par défaut", () => {
    expect(nomParDefaut("steven")).toBe("Steven - SHW3D");
    expect(nomParDefaut("hugo")).toBe("Hugo - SHW3D");
    expect(nomParDefaut("contact")).toBe("SHW3D");
  });
  it("lit une liste d'adresses", () => {
    expect(listeAdresses("a@ex.fr; B <b@ex.fr>, pasvalide")).toEqual(["a@ex.fr", "b@ex.fr"]);
  });
});

describe("transfert : garde anti-boucle", () => {
  it("ne transfère jamais vers @shw3d.pro", () => {
    expect(destinatairesTransfert("moi@gmail.com, steven@shw3d.pro", "client@ex.fr")).toEqual(["moi@gmail.com"]);
  });
  it("ne transfère jamais un email venant de @shw3d.pro", () => {
    expect(destinatairesTransfert("moi@gmail.com", "SHW3D <boite@shw3d.pro>")).toEqual([]);
  });
  it("rien sans variable", () => {
    expect(destinatairesTransfert(undefined, "a@ex.fr")).toEqual([]);
  });
});

describe("authentification", () => {
  it("signale les échecs SPF/DKIM", () => {
    expect(authentificationDouteuse("pass", "pass")).toBe(false);
    expect(authentificationDouteuse("fail", "pass")).toBe(true);
    expect(authentificationDouteuse("pass", "softfail")).toBe(true);
    expect(authentificationDouteuse(null, null)).toBe(false);
  });
});
