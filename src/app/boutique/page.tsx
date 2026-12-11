import { redirect } from "next/navigation";

/** Adresse courte de la boutique : /boutique (?p=<produit> pour ouvrir directement un produit / le configurateur). */
export default async function Boutique({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const { p } = await searchParams;
  const slug = process.env.SHOP_SLUG?.trim() || "shw-3dlab";
  redirect(`/b/${slug}${p ? `?p=${encodeURIComponent(p)}#configurateur` : ""}`);
}
