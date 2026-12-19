import { enHtml, gammeSure, pageGuides } from "@/lib/vitrine/texte";

export const dynamic = "force-dynamic";
export async function GET() { return enHtml(pageGuides(await gammeSure())); }
