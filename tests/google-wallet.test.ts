import { describe, it, expect } from "vitest";
import { generateKeyPairSync } from "node:crypto";
import { claimsEnregistrement, idObjet, lireConfigWallet, objetWallet, walletEligible } from "@/lib/google-wallet-objet";
import { profilSchema } from "@/lib/contact";

const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const pem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
const sa = JSON.stringify({ client_email: "wallet@projet.iam.gserviceaccount.com", private_key: pem });
const p = profilSchema.parse({ nom: "Léa Martin", metier: "Coiffeuse", entreprise: "Atelier Léa", telephone: "06 12 34 56 78", email: "lea@exemple.fr",
  site: "https://www.atelier-lea.fr/", avis: "https://g.page/r/x", couleur: "#b8860b" });
const lien = { mode: "carte", suspendu: false, archive: false, codeReclamation: null, customerId: null, bookingId: "b1", premierScan: null, createdAt: new Date() };

describe("Google Wallet : configuration", () => {
  it("non configuré tant qu'il manque une variable (bouton masqué)", () => {
    expect(lireConfigWallet({})).toBeNull();
    expect(lireConfigWallet({ GOOGLE_WALLET_ISSUER_ID: "3388000000022", GOOGLE_WALLET_SA_JSON: "" })).toBeNull();
    expect(lireConfigWallet({ GOOGLE_WALLET_ISSUER_ID: "abc", GOOGLE_WALLET_SA_JSON: sa })).toBeNull();
    expect(lireConfigWallet({ GOOGLE_WALLET_ISSUER_ID: "3388000000022", GOOGLE_WALLET_SA_JSON: "{pas du json" })).toBeNull();
  });
  it("accepte la clé JSON brute ou en base64", () => {
    expect(lireConfigWallet({ GOOGLE_WALLET_ISSUER_ID: "3388000000022", GOOGLE_WALLET_SA_JSON: sa })?.compte.client_email).toContain("@");
    expect(lireConfigWallet({ GOOGLE_WALLET_ISSUER_ID: "3388000000022", GOOGLE_WALLET_SA_JSON: Buffer.from(sa).toString("base64") })).not.toBeNull();
  });
});

describe("Google Wallet : éligibilité", () => {
  it("carte remplie et active seulement", () => {
    expect(walletEligible(lien, p)).toBe(true);
    expect(walletEligible({ ...lien, suspendu: true }, p)).toBe(false);
    expect(walletEligible({ ...lien, archive: true }, p)).toBe(false);
    expect(walletEligible({ ...lien, mode: "lien" }, p)).toBe(false);
    expect(walletEligible(lien, profilSchema.parse({}))).toBe(false);
  });
  it("jamais une carte offerte non réclamée ou expirée", () => {
    const offerte = { ...lien, bookingId: null, codeReclamation: "K7M2Q9X" };
    expect(walletEligible(offerte, p)).toBe(false);
    expect(walletEligible({ ...offerte, premierScan: new Date() }, p)).toBe(false);
    expect(walletEligible({ ...offerte, createdAt: new Date(Date.now() - 400 * 86400_000) }, p)).toBe(false);
    expect(walletEligible({ ...offerte, customerId: "c1" }, p)).toBe(true);
  });
});

describe("Google Wallet : objet carte de visite", () => {
  it("champs conformes au schéma GenericObject", () => {
    const o = objetWallet({ issuerId: "3388000000022", code: "k7m2q9xa", p, pageUrl: "https://shw3d.pro/r/k7m2q9xa", logoUrl: "https://shw3d.pro/r/k7m2q9xa/image/logo?v=1", actif: true });
    expect(o.id).toBe("3388000000022.carte_k7m2q9xa");
    expect(o.id).toMatch(/^\d+\.[\w.-]+$/);
    expect(o.classId).toBe("3388000000022.shw3d_carte_contact_v1");
    expect(o.genericType).toBe("GENERIC_BUSINESS_CARD");
    expect(o.state).toBe("ACTIVE");
    expect(o.cardTitle.defaultValue.value).toBe("Atelier Léa");
    expect(o.header.defaultValue.value).toBe("Léa Martin");
    expect(o.barcode).toEqual({ type: "QR_CODE", value: "https://shw3d.pro/r/k7m2q9xa", alternateText: "shw3d.pro/r/k7m2q9xa" });
    expect(o.hexBackgroundColor).toBe("#b8860b");
    expect(o.logo?.sourceUri.uri).toMatch(/^https:\/\//);
    expect(o.linksModuleData.uris.map((u) => u.uri)).toContain("tel:0612345678");
    expect(objetWallet({ issuerId: "1", code: "abcd", p, pageUrl: "https://shw3d.pro/r/abcd", logoUrl: null, actif: false }).state).toBe("INACTIVE");
  });
  it("JWT d'enregistrement court : l'objet est référencé par son id", () => {
    const c = claimsEnregistrement({ compte: { client_email: "wallet@x.iam.gserviceaccount.com", private_key: pem }, issuerId: "3388000000022", code: "k7m2q9xa", origine: "https://shw3d.pro", iat: 1 });
    expect(c).toMatchObject({ aud: "google", typ: "savetowallet", origins: ["https://shw3d.pro"] });
    expect(c.payload.genericObjects).toEqual([{ id: idObjet("3388000000022", "k7m2q9xa"), classId: "3388000000022.shw3d_carte_contact_v1" }]);
    expect(JSON.stringify(c).length).toBeLessThan(600);   // la limite sûre d'un JWT encodé est 1 800 caractères
  });
});

import { importPKCS8, importSPKI, jwtVerify, SignJWT } from "jose";
describe("Google Wallet : signature RS256", () => {
  it("JWT signé avec la clé du compte de service, vérifiable, sous 1 800 caractères", async () => {
    const c = claimsEnregistrement({ compte: { client_email: "wallet@projet-123.iam.gserviceaccount.com", private_key: pem }, issuerId: "3388000000022123456",
      code: "k7m2q9xa", origine: "https://shw3d.pro", iat: Math.floor(Date.now() / 1000) });
    const jwt = await new SignJWT(c).setProtectedHeader({ alg: "RS256", typ: "JWT" }).sign(await importPKCS8(pem, "RS256"));
    expect(jwt.length).toBeLessThan(1800);
    const pub = (await import("node:crypto")).createPublicKey(pem).export({ type: "spki", format: "pem" }).toString();
    const { payload, protectedHeader } = await jwtVerify(jwt, await importSPKI(pub, "RS256"), { audience: "google" });
    expect(protectedHeader.alg).toBe("RS256");
    expect(payload.typ).toBe("savetowallet");
  });
});

import { paymentConfirmationEmail } from "@/lib/emails";
describe("email de paiement", () => {
  it("contient le bloc Google Wallet quand il est fourni, rien sinon", () => {
    const info = { businessName: "SHW3D", customerName: "Léa", serviceName: "Carte NFC Pro", startsAt: new Date().toISOString(), timezone: "Europe/Paris", totalCents: 2500, depositCents: 2500 };
    expect(paymentConfirmationEmail(info, null, '<div id="wallet">x</div>').html).toContain('id="wallet"');
    expect(paymentConfirmationEmail(info, null).html).not.toContain("Google Wallet");
  });
});
