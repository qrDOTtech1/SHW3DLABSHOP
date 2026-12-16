"use server";
import { randomUUID, timingSafeEqual } from "node:crypto";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { sendEmail } from "@/lib/mailer";
import { portalMagicLinkEmail } from "@/lib/emails";
import { appUrl } from "@/lib/stripe";
import { etatOffre, normaliserCode } from "@/lib/cartes-nfc";
import { profilSchema } from "@/lib/contact";
import { compter } from "@/lib/carte-stats";

/** Mois de modification offerts avec une carte offerte réclamée (comme une carte NFC Pro). */
const MOIS_OFFERTS = 3;

function egal(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/**
 * Réclamer une carte offerte : il faut le code secret imprimé avec la carte (le scan seul ne donne jamais la propriété).
 * La carte est rattachée à l'email, et un lien de connexion y est envoyé : on ne connecte jamais directement,
 * sinon taper l'email de quelqu'un d'autre ouvrirait son espace.
 */
export async function reclamerCarte(_prev: unknown, fd: FormData): Promise<{ error?: string; success?: string }> {
  const code = String(fd.get("code") ?? "");
  const saisi = normaliserCode(String(fd.get("reclamation") ?? ""));
  const nom = String(fd.get("nom") ?? "").trim().slice(0, 80);
  const email = String(fd.get("email") ?? "").trim().toLowerCase().slice(0, 120);
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "?";
  if (!rateLimit(`reclamer:${ip}`, 10, 3600_000) || !rateLimit(`reclamer-code:${code}`, 8, 3600_000)) {
    return { error: "Trop d'essais. Réessayez dans une heure." };
  }
  if (nom.length < 2) return { error: "Indiquez votre nom." };
  if (!/^\S+@\S+\.\S+$/.test(email)) return { error: "Email invalide." };
  const l = /^[a-z0-9]{4,16}$/.test(code) ? await db.shortLink.findUnique({ where: { code } }) : null;
  const etat = l ? etatOffre(l) : null;
  if (!l || !l.businessId || !etat) return { error: "Carte introuvable." };
  if (etat === "reclamee") return { error: "Cette carte a déjà été personnalisée." };
  if (etat === "expiree") return { error: "Cette offre a expiré (un an après la création de la carte)." };
  if (!saisi || !egal(saisi, l.codeReclamation!)) return { error: "Code incorrect. Il est imprimé avec votre carte." };

  const business = await db.business.findUnique({ where: { id: l.businessId }, select: { id: true, name: true } });
  if (!business) return { error: "Carte introuvable." };
  const client = await db.customer.findFirst({ where: { businessId: business.id, email } })
    ?? await db.customer.create({ data: { businessId: business.id, fullName: nom, email } });
  // double réclamation simultanée : seule la première passe
  const r = await db.shortLink.updateMany({
    where: { id: l.id, customerId: null, bookingId: null },
    data: { customerId: client.id, reclameeLe: new Date(), mode: "carte", profil: profilSchema.parse({ nom, email, entreprise: l.destinataire ?? "", ...(l.destinataireLogoId ? { logoId: l.destinataireLogoId } : {}) }),
      modifiableJusquau: new Date(Date.now() + MOIS_OFFERTS * 30.44 * 86400_000) },
  });
  if (r.count === 0) return { error: "Cette carte a déjà été personnalisée." };
  await compter({ ...l, modifiableJusquau: new Date(Date.now() + 86400_000) }, "reclamation");

  const token = randomUUID();
  await db.portalLoginToken.create({ data: { token, businessId: business.id, customerId: client.id, expiresAt: new Date(Date.now() + 60 * 60_000) } });
  await sendEmail({ type: "welcome", to: email, businessId: business.id,
    ...portalMagicLinkEmail({ businessName: business.name, loginUrl: appUrl(`/portal/login/${token}`) }) });
  return { success: `C'est fait : la carte est à vous. Ouvrez le lien envoyé à ${email} pour la personnaliser (valable une heure).` };
}
