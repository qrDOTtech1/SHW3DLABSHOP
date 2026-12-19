import { enHtml, gammeSure, pageOutil } from "@/lib/vitrine/texte";

export const dynamic = "force-dynamic";
export async function GET() { return enHtml(pageOutil(await gammeSure())); }
