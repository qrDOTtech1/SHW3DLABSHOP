/** Banc d'essai des commandes : la VRAIE action serveur (createPublicOrder), avec une base simulée en mémoire.
 *  Aucun email, aucun paiement, aucun réseau. Sert à tests/fabrication.test.ts. */
import { existsSync, readFileSync } from "node:fs";
import ts from "typescript";
import { vi } from "vitest";
import * as catalogue from "@/lib/nfc-catalog";
import type { NfcConfig, NfcObjet } from "@/lib/nfc-catalog";

type Ligne = { objet: NfcObjet; sansNfc?: boolean; quantite: number; surface?: string; libelle?: string };
export type Produit = {
  code: string; name: string; category: string; withNfc: boolean; priceCents: number; priceTiers: unknown; couleursMax: number;
  surfaceImposee: string | null; logoClient: boolean; nomsMultiples: boolean; packContents: Ligne[] | null; biTag: boolean; outil: string | null;
  optionBraille: boolean; optionLed: boolean; optionGrattoir: boolean; contactMoisInclus: number | null;
};
/** Les produits en vente et les offres, relevés dans la base (tests/fixtures/gamme.json). */
export const GAMME = JSON.parse(readFileSync("tests/fixtures/gamme.json", "utf8")) as { produits: Produit[]; offres: Record<string, unknown>[] };
export const produit = (code: string): Produit => {
  const p = GAMME.produits.find((x) => x.code === code);
  if (!p) throw new Error(`produit absent du relevé : ${code}`);
  return p;
};
export const LOGO = { png: "00000000-0000-4000-8000-000000000001", svg: "00000000-0000-4000-8000-000000000002" };

const etat = vi.hoisted(() => ({ service: null as Record<string, unknown> | null, offres: [] as unknown[], commande: null as Record<string, unknown> | null,
  liens: [] as { url: string; opts: unknown }[] }));
vi.mock("@/lib/db", () => {
  const tx = { booking: { create: async ({ data }: { data: Record<string, unknown> }) => { etat.commande = data; return { id: "commande", publicCancelToken: "x" }; } },
    bookingAddon: { createMany: async () => null }, bookingStatusHistory: { create: async () => null } };
  return { db: {
    business: { findFirst: async () => ({ id: "b", name: "SHW3D", slug: "shw-3dlab", email: null, stripeConnected: false, stripeAccountId: null }) },
    service: { findFirst: async () => etat.service }, serviceAddon: { findMany: async () => [] }, offer: { findMany: async () => etat.offres },
    upload: { findUnique: async ({ where }: { where: { id: string } }) => (where.id.startsWith("00000000-0000-4000") ? { id: where.id } : null) },
    customer: { findFirst: async () => null, create: async () => ({ id: "c" }) }, shortLink: { update: async () => null }, event: { create: async () => null },
    $transaction: async (f: (t: typeof tx) => unknown) => f(tx),
  } };
});
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: () => true }));
vi.mock("@/lib/mailer", () => ({ sendEmail: async () => null }));
vi.mock("@/lib/stripe", () => ({ stripe: {}, appUrl: (p: string) => `https://shw3d.pro${p}`, paiementEnLigne: () => false, optionsCompte: () => undefined, compteConnecte: () => null,
  creerPaiement: async () => { throw new Error("aucun paiement dans les tests"); } }));
vi.mock("@/lib/liens", () => ({ creerLienCourt: async (url: string, _b: unknown, opts: unknown) => { etat.liens.push({ url, opts }); return `https://shw3d.pro/r/essai${etat.liens.length}ab`; } }));
vi.mock("@/lib/nfc-render", () => ({ enqueueRender: async () => null, renderHash: (p: unknown) => JSON.stringify(p) }));

/** Réglages préparés à l'ouverture d'un produit : la vraie fonction du site, jamais une copie (src/lib/commande-config.ts, sinon lue dans order-wizard.tsx). */
export const depart: (p: Produit, modele?: string) => NfcConfig = (() => {
  const partage = "src/lib/commande-config.ts";
  const src = readFileSync(existsSync(partage) ? partage : "src/app/b/[slug]/order-wizard.tsx", "utf8").replace(/\r\n/g, "\n");
  const f = (nom: string) => { const m = src.match(new RegExp(`^(?:export )?function ${nom}\\([\\s\\S]*?^}`, "m")); if (!m) throw new Error(`${nom} introuvable`); return m[0].replace(/^export /, ""); };
  const js = ts.transpileModule(`${f("objetProduit")}\n${f("configPour")}`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
  const configPour = new Function("defaultConfig", "objetOf", `${js}\nreturn configPour;`)(catalogue.defaultConfig, catalogue.objetOf) as (p: unknown, avant: null, modele?: string) => NfcConfig;
  return (p, modele) => configPour({ category: p.category, with_nfc: p.withNfc, couleurs_max: p.couleursMax, bi_tag: p.biTag, outil: p.outil, surface_imposee: p.surfaceImposee,
    logo_client: p.logoClient, noms_multiples: p.nomsMultiples, option_braille: p.optionBraille, option_led: p.optionLed, option_grattoir: p.optionGrattoir }, null, modele);
})();

export type Resultat = { erreur: string } | { reglages: Record<string, unknown>; config: unknown; total: number; resume: unknown; cadeau: unknown; liens: unknown };

/** Passe la commande pour de vrai (base simulée) et rend ce qui serait enregistré, facturé et envoyé à 3DLAB. */
export async function commander(p: Produit, config: NfcConfig, quantite = 1): Promise<Resultat> {
  etat.service = { ...p, id: "3f1f6c1e-8a53-4c9e-9a38-5a1c6d4e2b10", durationMinutes: 4320 };
  etat.offres = GAMME.offres.map((o, i) => ({ id: `o${i}`, ...o }));
  etat.commande = null; etat.liens = [];
  const { createPublicOrder } = await import("@/app/b/[slug]/actions");
  const r = await createPublicOrder("shw-3dlab", { service_id: "3f1f6c1e-8a53-4c9e-9a38-5a1c6d4e2b10", quantity: quantite, customer_name: "Essai Parité",
    customer_email: "essai@example.com", config, delivery_method: "pickup" });
  if (r.error) return { erreur: r.error };
  const c = etat.commande as Record<string, unknown> | null;
  if (!c) throw new Error("aucune commande enregistrée");
  const { _config, _renderHash, ...reglages } = c.configJson as Record<string, unknown>;
  void _renderHash;
  // les dates de fin de modification dépendent de l'heure : on garde seulement leur présence
  const liens = etat.liens.map((l) => ({ ...l, opts: JSON.parse(JSON.stringify(l.opts ?? {}, (k, v) => (k === "modifiableJusquau" ? Boolean(v) : v))) }));
  return { reglages: JSON.parse(JSON.stringify(reglages)), config: JSON.parse(JSON.stringify(_config)), total: c.totalPriceCents as number, resume: c.personalization, cadeau: c.giftLabel, liens };
}
