import { NextResponse } from "next/server";
import { SITE } from "@/lib/seo";

/** Adresse courte imprimee sur les courriers : shw3d.pro/offre -> offre de lancement (URL publique : derriere
 *  Railway, request.url vaut localhost). */
export function GET(req: Request) {
  const v = new URL(req.url).searchParams.get("ville");
  return NextResponse.redirect(`${SITE}/produits/offre-lancement-artisan${v ? `?ville=${encodeURIComponent(v)}` : ""}`, 308);
}
