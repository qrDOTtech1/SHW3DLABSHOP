import { defaultConfig, objetOf, sansQrAuDos, type NfcConfig, type NfcObjet } from "@/lib/nfc-catalog";

/** Produit vu par le client et sa configuration de départ : mêmes règles pour l'ancien parcours (order-wizard) et le nouveau (/configurateur).
 *  Sans React ni base : esbuild le met aussi dans la page de la vitrine. */
type Addon = { id: string; name: string; price_cents: number };
export type Product = {
  id: string; name: string; description: string | null; category: string; with_nfc: boolean;
  price_cents: number; compare_at_cents: number | null; lead_days: number; image_url: string | null; addons: Addon[];
  price_tiers: unknown; couleurs_max: number; surface_imposee: string | null; logo_client: boolean; noms_multiples: boolean;
  sans_abonnement?: boolean; bi_tag?: boolean; code?: string | null; outil?: string | null; option_braille?: boolean; option_led?: boolean; option_grattoir?: boolean; contact_mois?: number | null; contact_abonnement?: number | null;
  pack_contents: { objet: NfcObjet; sansNfc?: boolean; quantite: number; libelle?: string }[] | null;
};

export function objetProduit(p: Product): NfcObjet | null {
  return p.category === "pack" ? "carte" : objetOf(p.category);
}

export function configPour(p: Product, avant: NfcConfig | null, modeleDefaut = "mecanique"): NfcConfig | null {
  const o = objetProduit(p);
  if (!o) return null;
  if (p.outil && o === "carte") modeleDefaut = `outil_${p.outil}`;                 // carte-outil : son modèle
  else if (avant && avant.modele.startsWith("outil_")) avant = null;
  const base = avant && avant.objet === o && avant.modele === (p.outil ? `outil_${p.outil}` : avant.modele) ? { ...avant, qr: !p.with_nfc ? true : avant.qr }
    : { ...defaultConfig(o, avant?.modele ?? modeleDefaut, !p.with_nfc), qr: !p.with_nfc || (o === "carte" && !sansQrAuDos(p.outil)) || o === "presentoir" || o === "souvenir" };   // QR de secours, promis sur la fiche
  return {
    ...base, sansNfc: !p.with_nfc, unicolore: p.couleurs_max <= 1, biTag: Boolean(p.bi_tag) && p.with_nfc,
    outil: (p.outil && o === "carte" ? p.outil : "aucun") as NfcConfig["outil"],
    grattoir: p.option_grattoir ? base.grattoir : false, braille: p.option_braille ? base.braille : false, lumiere: p.option_led ? base.lumiere : "aucune",
    surface: (p.surface_imposee as NfcConfig["surface"]) ?? (base.surface === "carbone" && o !== "carte" ? "originale" : base.surface),
    logoId: p.logo_client ? base.logoId : undefined, noms: p.noms_multiples ? base.noms : [],
  };
}
