import { guideParSlug } from "@/lib/guides";
import { introuvable } from "@/lib/vitrine/rendu";
import { enHtml, gammeSure, pageGuide } from "@/lib/vitrine/texte";

export const dynamic = "force-dynamic";
export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const g = guideParSlug((await params).slug);
  if (g) return enHtml(pageGuide(g, await gammeSure()));
  return enHtml((await introuvable()).replace("Ce produit n'est plus là", "Cette page n'existe pas").replace("Produit introuvable", "Page introuvable").replace("Il a été retiré ou l'adresse a changé.", "L'adresse a peut-être changé."), 404);
}
