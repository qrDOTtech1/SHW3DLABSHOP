import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import {
  appliquerConsigne, boutonPourLien, estPresentoir, heureParis, lireDateLocaleParis, lirePlanPosts, mardiPlus,
  partiesParis, planifier, prochainMardi, verifierTexte, versDateLocaleParis, NOTE_PRESENTOIR,
} from "@/lib/posts-google";

const PLAN = `# Posts Google Business

---

## Semaine 1 — présentation produit vedette : présentoir avis Google

### Fiche Val-de-Marne
> Nouveauté : notre présentoir d'avis Google, fabriqué dans le Val-de-Marne, à partir de 29 €.
>
> **Bouton** : « Acheter » → \`https://shw3d.pro/produits/presentoir-avis-google\`
> **Photo** : présentoir posé sur un comptoir réel.

### Fiche Vannes
Mêmes mots, remplacer « Val-de-Marne » par « Vannes ».

---

## Semaine 2 — réponse à une question fréquente

### Fiche Val-de-Marne
> Ma carte NFC fonctionne sur iPhone. On vous explique à steven@shw3d.pro.
>
> **Bouton** : « En savoir plus » → \`https://shw3d.pro/pourquoi-shw3d\`

### Fiche Vannes
Email \`contact@shw3d.pro\`.

---

## Semaine 3 — coulisses atelier

### Fiche Val-de-Marne
> Fabrication à la commande dans notre atelier du Val-de-Marne.
>
> **Pas de bouton** (post d'ambiance).

### Fiche Vannes
« à Vannes » à la place de « dans le Val-de-Marne ».

---

## Semaine 5 — Pack Artisan

### Fiche Val-de-Marne
> Pack Artisan : 1 carte NFC Pro, 1 présentoir d'avis Google, 10 cartes QR.
>
> **Bouton** : « Acheter » → \`https://shw3d.pro/offre\`

### Fiche Vannes
Identique.

---

## Semaine 6 — zone desservie

### Fiche Val-de-Marne
> On intervient sur Créteil et tout le Val-de-Marne.
>
> **Pas de bouton**.

### Fiche Vannes
> On intervient sur Vannes, Séné et tout le Golfe du Morbihan.

---

## Semaine 7 — impression 3D sur mesure

### Fiche Val-de-Marne
> Impressions 3D sur demande : écrivez à steven@shw3d.pro.
>
> **Bouton** : « Contact » → \`mailto:steven@shw3d.pro\`

### Fiche Vannes
Email \`contact@shw3d.pro\`.

---

## Après les 8 semaines

- Mardi : un post produit.
`;

describe("posts google : lecture du plan", () => {
  const posts = lirePlanPosts(PLAN);
  it("une entrée par semaine et par fiche, sections hors semaine ignorées", () => {
    expect(posts.map((p) => `${p.semaine}${p.fiche}`)).toEqual(["1idf", "1vannes", "2idf", "2vannes", "3idf", "3vannes", "5idf", "5vannes", "6idf", "6vannes", "7idf", "7vannes"]);
  });
  it("texte, bouton, lien et photo de la citation", () => {
    expect(posts[0].texte).toBe("Nouveauté : notre présentoir d'avis Google, fabriqué dans le Val-de-Marne, à partir de 29 €.");
    expect(posts[0].bouton).toBe("Acheter");
    expect(posts[0].lienCta).toBe("https://shw3d.pro/produits/presentoir-avis-google");
    expect(posts[0].photo).toBe("présentoir posé sur un comptoir réel");
    expect(posts[4].lienCta).toBeNull();
  });
  it("consignes Vannes : remplacement de lieu, email, identique, texte propre", () => {
    expect(posts[1].texte).toContain("fabriqué à Vannes");
    expect(posts[1].lienCta).toBe(posts[0].lienCta);
    expect(posts[3].texte).toContain("contact@shw3d.pro");
    expect(posts[3].texte).not.toContain("steven@");
    expect(posts[5].texte).toBe("Fabrication à la commande dans notre atelier de Vannes.");
    expect(posts[7].texte).toBe(posts[6].texte);
    expect(posts[9].texte).toBe("On intervient sur Vannes, Séné et tout le Golfe du Morbihan.");
  });
  it("appliquerConsigne seule", () => {
    expect(appliquerConsigne("Atelier dans le Val-de-Marne.", "Mêmes mots, remplacer « Val-de-Marne » par « Vannes ».")).toBe("Atelier à Vannes.");
    expect(appliquerConsigne("abc", "Identique.")).toBe("abc");
  });
  it("lit le vrai plan de la session commerciale s'il est présent", () => {
    const f = "../SHW3D-COMMERCIAL/POSTS_GOOGLE_BUSINESS.md";
    if (!existsSync(f)) return;
    const vrai = lirePlanPosts(readFileSync(f, "utf8"));
    expect(vrai.length).toBe(16);
    for (const p of vrai) expect(verifierTexte(p.texte).erreur).toBeUndefined();
    expect(vrai.filter(estPresentoir).map((p) => p.semaine)).toEqual([1, 1]);
  });
});

describe("posts google : fuseau et mardis", () => {
  it("heure de Paris : hiver UTC+1, été UTC+2", () => {
    expect(heureParis(2026, 12, 22, 8).toISOString()).toBe("2026-12-22T07:00:00.000Z");
    expect(heureParis(2027, 7, 6, 8).toISOString()).toBe("2027-07-06T06:00:00.000Z");
  });
  it("prochain mardi 08:00 Paris, strictement après aujourd'hui", () => {
    expect(prochainMardi(new Date("2026-12-16T10:00:00Z")).toISOString()).toBe("2026-12-22T07:00:00.000Z"); // mercredi
    expect(prochainMardi(new Date("2026-12-22T05:00:00Z")).toISOString()).toBe("2026-12-29T07:00:00.000Z"); // mardi tôt
    expect(prochainMardi(new Date("2026-12-21T23:30:00Z")).toISOString()).toBe("2026-12-29T07:00:00.000Z"); // déjà mardi à Paris
    expect(prochainMardi(new Date("2026-12-21T22:30:00Z")).toISOString()).toBe("2026-12-22T07:00:00.000Z");
    expect(prochainMardi(new Date("2026-12-21T23:00:00Z")).toISOString()).toBe("2026-12-29T07:00:00.000Z");
    expect(prochainMardi(new Date("2026-12-21T21:00:00Z")).toISOString()).toBe("2026-12-22T07:00:00.000Z"); // lundi 22 h Paris
  });
  it("8 h reste 8 h au passage à l'heure d'été", () => {
    const d = mardiPlus(heureParis(2027, 3, 23, 8), 1);
    expect(d.toISOString()).toBe("2027-03-30T06:00:00.000Z");
    expect(partiesParis(d)).toMatchObject({ heure: 8, joursemaine: 2 });
  });
  it("datetime-local aller-retour en heure de Paris", () => {
    const d = lireDateLocaleParis("2027-07-06T08:00")!;
    expect(d.toISOString()).toBe("2027-07-06T06:00:00.000Z");
    expect(versDateLocaleParis(d)).toBe("2027-07-06T08:00");
    expect(lireDateLocaleParis("n'importe quoi")).toBeNull();
  });
});

describe("posts google : planification et présentoir", () => {
  const plan = planifier(lirePlanPosts(PLAN), new Date("2026-12-16T10:00:00Z"));
  it("présentoir annulé, en dernier, avec la note ; le Pack Artisan qui le cite reste programmé", () => {
    const pres = plan.filter((p) => p.statut === "annule");
    expect(pres.map((p) => p.semaine)).toEqual([1, 1]);
    expect(pres[0].erreur).toBe(NOTE_PRESENTOIR);
    expect(plan.slice(-2).every((p) => p.statut === "annule")).toBe(true);
    expect(plan.find((p) => p.semaine === 5)!.statut).toBe("programme");
    expect(estPresentoir({ theme: "Pack Artisan", texte: "Pack Artisan : 1 présentoir d'avis Google" })).toBe(false);
  });
  it("un mardi par semaine du plan, les deux fiches le même jour", () => {
    const actifs = plan.filter((p) => p.statut === "programme");
    expect(actifs.map((p) => p.publierLe.toISOString().slice(0, 10))).toEqual([
      "2026-12-22", "2026-12-22", "2026-12-29", "2026-12-29", "2027-01-05", "2027-01-05", "2027-01-12", "2027-01-12", "2027-01-19", "2027-01-19",
    ]);
    expect(actifs.every((p) => partiesParis(p.publierLe).heure === 8)).toBe(true);
    expect(plan.at(-1)!.publierLe.toISOString().slice(0, 10)).toBe("2027-01-26");
  });
  it("un lien mailto ne devient pas un bouton", () => {
    expect(plan.find((p) => p.semaine === 7)!.lienCta).toBeNull();
    expect(boutonPourLien("https://shw3d.pro/offre")).toBe("shop");
    expect(boutonPourLien("https://shw3d.pro/pourquoi-shw3d")).toBe("learn_more");
  });
});

describe("posts google : longueur du texte", () => {
  it("vide, lisible, long, trop long", () => {
    expect(verifierTexte("  ").erreur).toBeDefined();
    expect(verifierTexte("a".repeat(300))).toEqual({ longueur: 300 });
    expect(verifierTexte("a".repeat(301)).avertissement).toBeDefined();
    expect(verifierTexte("a".repeat(1500)).erreur).toBeUndefined();
    expect(verifierTexte("a".repeat(1501)).erreur).toBeDefined();
    expect(verifierTexte("€".repeat(10)).longueur).toBe(10);
  });
});
