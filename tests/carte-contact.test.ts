import { describe, it, expect } from "vitest";
import { carteActive, imagesCarte, langueVisiteur, ouvertMaintenant, plages, profilSchema, vcard } from "@/lib/contact";

describe("horaires", () => {
  it("lit les formats courants", () => {
    expect(plages("9:00-12:00, 14:00-18:30")).toEqual([[540, 720], [840, 1110]]);
    expect(plages("9h-12h et 14h-19h")).toEqual([[540, 720], [840, 1140]]);
    expect(plages("22h-2h")).toEqual([[1320, 1560]]);
    expect(plages("le matin")).toBeNull();
  });
  it("refuse des horaires illisibles", () => {
    expect(profilSchema.safeParse({ horaires: ["n'importe quoi"] }).success).toBe(false);
    expect(profilSchema.safeParse({ horaires: ["9-12", "", "fermé"] }).success).toBe(true);
  });
  it("ouvert maintenant (heure de Paris, plages qui passent minuit)", () => {
    const h = ["9:00-12:00, 14:00-19:00", "", "", "", "", "22h-2h", ""];
    expect(ouvertMaintenant(h, new Date("2026-12-14T10:30:00+01:00"))).toBe(true);    // lundi 10h30
    expect(ouvertMaintenant(h, new Date("2026-12-14T13:00:00+01:00"))).toBe(false);   // lundi 13h
    expect(ouvertMaintenant(h, new Date("2026-12-20T01:30:00+01:00"))).toBe(true);    // dimanche 1h30 (samedi 22h-2h)
    expect(ouvertMaintenant(["", "", "", "", "", "", ""])).toBeNull();
  });
});

describe("page au scan", () => {
  it("langue du visiteur", () => {
    expect(langueVisiteur("en-GB,en;q=0.9,fr;q=0.8")).toBe("en");
    expect(langueVisiteur("fr-FR,fr;q=0.9,en;q=0.8")).toBe("fr");
    expect(langueVisiteur("de-DE")).toBe("fr");
    expect(langueVisiteur(null)).toBe("fr");
  });
  it("carte active pendant les mois offerts ou l'abonnement", () => {
    expect(carteActive({ modifiableJusquau: new Date(Date.now() + 86400_000) })).toBe(true);
    expect(carteActive({ modifiableJusquau: new Date(Date.now() - 1000) })).toBe(false);
    expect(carteActive({ modifiableJusquau: null })).toBe(false);
  });
  it("images versionnées et galerie", () => {
    const id = "11111111-2222-4333-8444-555555555555";
    const i = imagesCarte("abcd", profilSchema.parse({ photoId: id, galerieIds: [id, id] }));
    expect(i.photoSrc).toBe("/r/abcd/image/photo?v=11111111");
    expect(i.logoSrc).toBeNull();
    expect(i.galerieSrcs).toEqual(["/r/abcd/image/galerie-0?v=11111111", "/r/abcd/image/galerie-1?v=11111111"]);
    expect(profilSchema.safeParse({ galerieIds: Array(7).fill(id) }).success).toBe(false);
  });
  it("vCard : WhatsApp distinct et horaires en note", () => {
    const v = vcard(profilSchema.parse({ nom: "Léa Martin", telephone: "06 00 00 00 00", whatsapp: "06 11 11 11 11", horaires: ["9-12"] }), "https://shw3d.pro/r/abcd");
    expect(v).toContain("TEL;TYPE=WHATSAPP:0611111111");
    expect(v).toContain("NOTE:Horaires : Lundi 9-12\\, Mardi fermé");
    expect(v).toContain("Carte de visite : https://shw3d.pro/r/abcd");
    expect(vcard(profilSchema.parse({ telephone: "0600", whatsapp: "06 00" }))).not.toContain("WHATSAPP");
  });
});
