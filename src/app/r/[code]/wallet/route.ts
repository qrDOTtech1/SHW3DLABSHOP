import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { profilSchema } from "@/lib/contact";
import { walletEligible } from "@/lib/google-wallet-objet";
import { lienEnregistrementWallet, walletConfigure } from "@/lib/google-wallet";
import { rateLimit } from "@/lib/rate-limit";
import { appUrl } from "@/lib/stripe";

/** Bouton « Ajouter à Google Wallet » : prépare l'objet chez Google puis redirige vers la page d'enregistrement Google. */
export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const retour = NextResponse.redirect(appUrl(`/r/${code}?wallet=indisponible`), 303);
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "?";
  if (!/^[a-z0-9]{4,16}$/.test(code) || !walletConfigure() || !rateLimit(`wallet:${ip}`, 10, 600_000)) return retour;
  const l = await db.shortLink.findUnique({ where: { code } });
  const p = l ? profilSchema.safeParse(l.profil) : null;
  if (!l || !walletEligible(l, p?.success ? p.data : null)) return retour;
  try {
    return NextResponse.redirect(await lienEnregistrementWallet(l), 303);
  } catch (e) {
    console.error("[wallet] enregistrement", code, e);
    return retour;
  }
}
