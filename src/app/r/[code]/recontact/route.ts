import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { carteActive, profilSchema } from "@/lib/contact";
import { compter } from "@/lib/carte-stats";
import { rateLimit } from "@/lib/rate-limit";
import { sendEmail } from "@/lib/mailer";
import { carteRecontactEmail } from "@/lib/emails";
import { appUrl } from "@/lib/stripe";

/** « Me recontacter » : enregistre la demande et la transmet par email au titulaire (cartes actives seulement). */
export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "?";
  if (!rateLimit(`recontact:${ip}`, 5, 3600_000)) return NextResponse.json({ error: "Trop de demandes, réessayez plus tard." }, { status: 429 });
  const fd = await request.formData().catch(() => null);
  const nom = String(fd?.get("nom") ?? "").trim().slice(0, 80);
  const coordonnee = String(fd?.get("coordonnee") ?? "").trim().slice(0, 120);
  const message = String(fd?.get("message") ?? "").trim().slice(0, 500) || null;
  if (String(fd?.get("site_web") ?? "")) return NextResponse.json({ ok: true });          // piège à robots
  if (nom.length < 2 || !/(\S+@\S+\.\S+)|(\d[\d .+\-()]{7,})/.test(coordonnee)) {
    return NextResponse.json({ error: "Indiquez votre nom et un téléphone ou un email valide." }, { status: 400 });
  }
  const l = /^[a-z0-9]{4,16}$/.test(code) ? await db.shortLink.findUnique({ where: { code } }) : null;
  const p = l ? profilSchema.safeParse(l.profil) : null;
  if (!l || !p?.success || !carteActive(l) || !p.data.recontact) return NextResponse.json({ error: "Formulaire indisponible." }, { status: 404 });
  const commande = l.bookingId ? await db.booking.findUnique({ where: { id: l.bookingId }, select: { businessId: true, customer: { select: { email: true, fullName: true } } } }) : null;
  const dest = p.data.email || commande?.customer.email;
  await db.contactDemande.create({ data: { shortLinkId: l.id, nom, coordonnee, message } });
  await compter(l, "recontact");
  if (dest) {
    await sendEmail({ type: "carte_recontact", to: dest, businessId: commande?.businessId,
      ...carteRecontactEmail({ titulaire: p.data.nom || commande?.customer.fullName || "", nom, coordonnee, message, carteUrl: appUrl(`/r/${code}`) }) });
  }
  return NextResponse.json({ ok: true });
}
