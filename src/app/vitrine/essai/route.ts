import { NextResponse } from "next/server";
import { cleEssai, COOKIE_ESSAI } from "@/lib/vitrine/routes";

export const dynamic = "force-dynamic";

/** Lien d'essai (affiché dans l'admin) : ce navigateur voit toute la nouvelle vitrine. ?fin=1 pour revenir au site normal. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams, r = new NextResponse(null, { status: 307, headers: { Location: "/", "X-Robots-Tag": "noindex" } });
  if (q.has("fin")) { r.cookies.delete(COOKIE_ESSAI); return r; }
  if (!process.env.SESSION_SECRET || q.get("cle") !== await cleEssai()) return new NextResponse("Lien d'essai incorrect", { status: 404, headers: { "X-Robots-Tag": "noindex" } });
  r.cookies.set(COOKIE_ESSAI, await cleEssai(), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 14 * 86400 });
  return r;
}
