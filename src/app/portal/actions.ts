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
  const { profilSchema } = await import("@/lib/contact");
  const id = String(formData.get("id"));
  const l = await db.shortLink.findUnique({ where: { id } });
  const commande = l?.bookingId
    ? await db.booking.findFirst({ where: { id: l.bookingId, customerId: session.customerId, businessId: session.businessId }, select: { id: true } })
    : null;
  if (!l || !commande) return { error: "Carte introuvable." };
  if (!l.modifiableJusquau || l.modifiableJusquau < new Date()) return { error: "La période de modification est terminée." };
  const mode = formData.get("mode") === "lien" ? "lien" : "carte";
  if (mode === "lien") {
    const url = String(formData.get("url") ?? "").trim();
    if (!/^https?:\/\/\S{3,}$/.test(url) || url.length > 300) return { error: "Lien invalide (https://…)." };
    await db.shortLink.update({ where: { id }, data: { mode, url } });
  } else {
    const ancien = profilSchema.safeParse(l.profil);
    const champs = Object.fromEntries([...formData.entries()].filter(([k]) => k.startsWith("p_")).map(([k, v]) => [k.slice(2), String(v)]));
    const p = profilSchema.safeParse({ ...(ancien.success ? ancien.data : {}), ...champs });
    if (!p.success) return { error: p.error.issues[0].message };
    await db.shortLink.update({ where: { id }, data: { mode, profil: p.data } });
  }
  revalidatePath("/portal");
  return { success: "Carte mise à jour : elle est déjà en ligne." };
}
