import { db } from "@/lib/db";
import { jetonValide } from "@/lib/demo-site/envoi";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const MESURES = ["3d", "2d", "fin", "passe"];

/** Comment la démo a été vue (3D ou 2D, animation vue ou passée). Sans cookie ni adresse IP, une fois par mesure. */
export async function POST(request: Request, { params }: { params: Promise<{ jeton: string }> }) {
  const { jeton } = await params;
  const e = Number(request.headers.get("content-length") ?? 0) > 200 ? "" : new URLSearchParams(await request.text()).get("e") ?? "";
  if (jetonValide(jeton) && MESURES.includes(e))
    await db.demoSite.updateMany({ where: { jeton, statut: { in: ["envoye", "vu", "interesse"] }, NOT: { mesures: { has: e } } }, data: { mesures: { push: e } } }).catch(() => null);
  return new Response(null, { status: 204 });
}
