"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getPortalSession, destroyPortalSession } from "@/lib/portal-auth";

export async function portalSignOut() {
  await destroyPortalSession();
  redirect("/");
}

/** Customer toggles their own public-photos consent from the portal. */
export async function setPortalConsent(formData: FormData) {
  const session = await getPortalSession();
  if (!session) redirect("/");
  const granted = String(formData.get("granted")) === "true";

  await db.customerConsent.upsert({
    where: { customerId_consentType: { customerId: session.customerId, consentType: "public_photos" } },
    create: {
      businessId: session.businessId, customerId: session.customerId,
      consentType: "public_photos", granted,
      grantedAt: granted ? new Date() : null,
      revokedAt: granted ? null : new Date(),
      source: "portal",
    },
    update: {
      granted,
      grantedAt: granted ? new Date() : undefined,
      revokedAt: granted ? null : new Date(),
      source: "portal",
    },
  });
  revalidatePath("/portal");
}

/** Le client modifie sa carte de contact numérique (ou le lien ouvert au scan), pendant sa période de modification. */
export async function modifierCarteContact(_prev: unknown, formData: FormData) {
  const session = await getPortalSession();
  if (!session) redirect("/");
  const { carteDuClient } = await import("@/lib/abonnement-stripe");
  const { enregistrerCarte } = await import("@/lib/carte-edition");
  const c = await carteDuClient(String(formData.get("id")), session);
  if (!c) return { error: "Carte introuvable." };
  if (!c.l.modifiableJusquau || c.l.modifiableJusquau < new Date()) return { error: "La période de modification est terminée." };
  const r = await enregistrerCarte(c.l, formData);
  if (r.error) return r;
  const { compter } = await import("@/lib/carte-stats");
  await compter(c.l, "modif");                       // conversion : le titulaire a modifié sa page
  // équipe : les infos communes (entreprise, adresse, horaires, couleur, logo...) recopiées sur les autres cartes actives du client
  if (formData.get("toutes") === "1") {
    const { recopierInfosCommunes } = await import("@/lib/carte-edition");
    const n = await recopierInfosCommunes(c.l.id, session);
    revalidatePath("/portal");
    return { success: `Carte mise à jour, et ${n} autre(s) carte(s) avec les mêmes infos d'entreprise.` };
  }
  revalidatePath("/portal");
  return { success: "Carte mise à jour : elle est déjà en ligne." };
}

/** Abonnement 2,90 €/mois : ouvre le paiement Stripe (premier prélèvement à la fin des mois offerts). */
export async function demarrerAbonnement(fd: FormData) {
  const session = await getPortalSession();
  if (!session) redirect("/");
  const { lienAbonnement } = await import("@/lib/abonnement-stripe");
  const r = await lienAbonnement(String(fd.get("id")), session).catch((e) => { console.error("[abonnement]", e); return { error: "Paiement indisponible, réessayez.", url: undefined }; });
  redirect(r.url ?? `/portal?abonnement=${encodeURIComponent(r.error ?? "erreur")}`);
}

export async function resilierAbonnement(fd: FormData) {
  const session = await getPortalSession();
  if (!session) redirect("/");
  const { changerResiliation } = await import("@/lib/abonnement-stripe");
  await changerResiliation(String(fd.get("id")), session, fd.get("reprendre") !== "1").catch((e) => console.error("[abonnement]", e));
  revalidatePath("/portal");
}

/** Le client demande que nous configurions sa carte (gratuit) : email à l'atelier. */
export async function demanderConfiguration(_prev: unknown, fd: FormData) {
  const session = await getPortalSession();
  if (!session) redirect("/");
  const { carteDuClient } = await import("@/lib/abonnement-stripe");
  const c = await carteDuClient(String(fd.get("id")), session);
  if (!c) return { error: "Carte introuvable." };
  const deja = c.b.id && await db.emailLog.count({ where: { bookingId: c.b.id, type: "carte_config_demande", createdAt: { gt: new Date(Date.now() - 86400_000) } } });
  if (deja) return { success: "Demande déjà reçue : nous vous recontactons." };
  const [{ sendEmail }, { carteConfigDemandeEmail }, { appUrl }] = await Promise.all([import("@/lib/mailer"), import("@/lib/emails"), import("@/lib/stripe")]);
  const client = await db.customer.findUnique({ where: { id: session.customerId }, select: { fullName: true, email: true, business: { select: { email: true } } } });
  if (!client?.business.email) return { error: "Demande impossible pour le moment : répondez à l'email de votre commande." };
  await sendEmail({ type: "carte_config_demande", to: client.business.email, bookingId: c.b.id,
    ...carteConfigDemandeEmail({ client: client.fullName, email: client.email ?? "", note: String(fd.get("note") ?? "").slice(0, 1000),
      carteUrl: appUrl(`/r/${c.l.code}`), commandeUrl: appUrl(c.b.id ? `/dashboard/bookings/${c.b.id}` : "/dashboard/cartes") }) });
  return { success: "Demande envoyée : nous configurons votre carte gratuitement et vous prévenons par email." };
}

/** Carte perdue ou volée : le client la désactive (et la réactive) lui-même, gratuitement. */
export async function suspendreCarte(fd: FormData) {
  const session = await getPortalSession();
  if (!session) redirect("/");
  const { carteDuClient } = await import("@/lib/abonnement-stripe");
  const c = await carteDuClient(String(fd.get("id")), session);
  if (!c) return;
  await db.shortLink.update({ where: { id: c.l.id }, data: { suspendu: fd.get("suspendre") === "1" } });
  const { synchroniserWallet } = await import("@/lib/google-wallet");
  await synchroniserWallet(c.l.id);                       // carte perdue : désactivée aussi dans Google Wallet
  revalidatePath("/portal");
}

/** Le titulaire coupe (ou rétablit) les statistiques détaillées de sa carte : seul le total de scans reste compté. */
export async function basculerStats(fd: FormData) {
  const session = await getPortalSession();
  if (!session) redirect("/");
  const { carteDuClient } = await import("@/lib/abonnement-stripe");
  const c = await carteDuClient(String(fd.get("id")), session);
  if (!c) return;
  const couper = fd.get("couper") === "1";
  await db.shortLink.update({ where: { id: c.l.id }, data: { statsDesactivees: couper } });
  if (couper) await db.shortLinkScan.deleteMany({ where: { shortLinkId: c.l.id } });   // on efface aussi l'historique minute/appareil
  revalidatePath("/portal");
}
