import { rendreExemple } from "@/lib/demo-site/rendu";
import { pageInconnue, reponseHtml } from "@/lib/demo-site/pages";

/** Exemple public d'un site de métier (entreprise inventée). */
export async function GET(_: Request, { params }: { params: Promise<{ metier: string }> }) {
  const h = rendreExemple((await params).metier);
  return h ? reponseHtml(h) : reponseHtml(pageInconnue(), 404);
}
