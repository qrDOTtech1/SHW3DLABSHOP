import { permanentRedirect } from "next/navigation";

/** Adresse courte de la boutique : /boutique (?p=<produit> pour ouvrir directement un produit / le configurateur). */
export default async function Boutique({ searchParams }: { searchParams: Promise<{ p?: string; m?: string; parrain?: string }> }) {
  const { p, m, parrain } = await searchParams;
  const slug = process.env.SHOP_SLUG?.trim() || "shw-3dlab";
  const q = new URLSearchParams({ ...(p ? { p } : {}), ...(m ? { m } : {}), ...(parrain ? { parrain } : {}) }).toString();
  permanentRedirect(`/b/${slug}${q ? `?${q}` : ""}`);
}
