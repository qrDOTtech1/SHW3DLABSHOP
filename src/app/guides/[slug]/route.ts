import { guideParSlug } from "@/lib/guides";
import { enHtml, gammeSure, pageGuide, pageGuides } from "@/lib/vitrine/texte";

export const dynamic = "force-dynamic";
export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const g = guideParSlug((await params).slug), gamme = await gammeSure();
  if (g) return enHtml(pageGuide(g, gamme));
  return enHtml(pageGuides(gamme).replace(/<title>[^<]*/, "<title>Page introuvable — SHW3D").replace(/<link rel="canonical"[^>]*>/, '<meta name="robots" content="noindex">')
    .replace(/(<h1>)[^<]*(<\/h1><p class="intro">)[^<]*/, "$1Ce guide n'existe pas$2L'adresse a peut-être changé. Voici tous nos guides."), 404);
}
