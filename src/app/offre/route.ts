import { NextResponse } from "next/server";

/** Adresse courte imprimee sur les courriers : shw3d.pro/offre -> offre de lancement. */
export function GET(req: Request) {
  const v = new URL(req.url).searchParams.get("ville");
  return NextResponse.redirect(new URL(`/produits/offre-lancement-artisan${v ? `?ville=${encodeURIComponent(v)}` : ""}`, req.url), 308);
}
