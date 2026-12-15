import "server-only";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/mailer";
import { appUrl } from "@/lib/stripe";
import { formatEuros } from "@/lib/utils";

/** Parrainage : -10 EUR pour le filleul (commande >= 20 EUR), +10 EUR d'avoir pour le parrain 14 jours apres le paiement. */
export const REMISE = 1000, CREDIT = 1000, MINIMUM = 2000, PLAFOND_AN = 10, DELAI_JOURS = 14;
export const FORMAT_CODE = /^[A-Z]{2,12}-[A-Z0-9]{4}$/;

const norm = (s?: string | null) => (s ?? "").toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");
const tel = (s?: string | null) => (s ?? "").replace(/\D/g, "").slice(-9);

/** Code personnel du client (cree une seule fois) : PRENOM-A4K9. */
export async function assurerCode(customerId: string): Promise<string> {
  const c = await db.customer.findUnique({ where: { id: customerId }, select: { codeParrain: true, fullName: true } });
  if (!c) throw new Error("client introuvable");
  if (c.codeParrain) return c.codeParrain;
  const base = (c.fullName.split(/\s+/)[0] ?? "").normalize("NFD").replace(/[^A-Za-z]/g, "").toUpperCase().slice(0, 12) || "SHW";
  for (let i = 0; i < 20; i++) {
    const code = `${base.length >= 2 ? base : "SHW"}-${Array.from({ length: 4 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 32)]).join("")}`;
    const ok = await db.customer.updateMany({ where: { id: customerId, codeParrain: null }, data: { codeParrain: code } }).then((r) => r.count === 1).catch(() => false);
    if (ok) return code;
    const deja = await db.customer.findUnique({ where: { id: customerId }, select: { codeParrain: true } });
    if (deja?.codeParrain) return deja.codeParrain;
  }
  throw new Error("code de parrainage impossible");
}

const PAYEE = { OR: [{ depositPaid: true }, { status: { in: ["confirmed", "completed"] as ("confirmed" | "completed")[] } }] };

/** Verifie un code de parrainage pour une nouvelle commande. -> { parrainId } ou { error } (message pour le client). */
export async function verifierCode(businessId: string, code: string,
  filleul: { email: string; telephone?: string | null; adresse?: string | null }, montantCents: number) {
  const parrain = await db.customer.findFirst({ where: { businessId, codeParrain: code.trim().toUpperCase() },
    select: { id: true, email: true, phone: true, bookings: { select: { shippingAddress: true } } } });
  if (!parrain) return { error: "Code de parrainage inconnu." };
  if (montantCents < MINIMUM) return { error: `Le code de parrainage s'applique dès ${formatEuros(MINIMUM)} de commande.` };
  // pas d'auto-parrainage : meme email, meme telephone ou meme adresse de livraison que le parrain
  if (norm(parrain.email) && norm(parrain.email) === norm(filleul.email)) return { error: "Ce code ne peut pas être utilisé par son propriétaire." };
  if (tel(parrain.phone).length === 9 && tel(parrain.phone) === tel(filleul.telephone)) return { error: "Ce code ne peut pas être utilisé par son propriétaire." };
  const adr = norm(filleul.adresse);
  if (adr && parrain.bookings.some((b) => norm(b.shippingAddress) === adr)) return { error: "Ce code ne peut pas être utilisé par son propriétaire." };
  // filleul = nouveau client : email jamais vu sur une commande payee, adresse de livraison jamais vue
  const dejaClient = await db.booking.count({ where: { businessId, ...PAYEE, customer: { email: { equals: filleul.email.trim(), mode: "insensitive" } } } });
  if (dejaClient) return { error: "Le parrainage est réservé à une première commande." };
  if (adr) {
    const adresses = await db.booking.findMany({ where: { businessId, ...PAYEE, shippingAddress: { not: null } }, select: { shippingAddress: true } });
    if (adresses.some((b) => norm(b.shippingAddress) === adr)) return { error: "Le parrainage est réservé à une première commande." };
  }
  const anneeValides = await db.parrainage.count({ where: { parrainId: parrain.id, statut: { in: ["en_attente", "valide"] },
    createdAt: { gte: new Date(Date.now() - 365 * 86400_000) } } });
  if (anneeValides >= PLAFOND_AN) return { error: "Ce code a atteint son nombre maximal de parrainages cette année." };
  return { parrainId: parrain.id };
}

/** A lancer chaque jour (cron) : valide les parrainages payes depuis 14 jours, annule ceux dont la commande est annulee. */
export async function validerParrainages(maintenant = new Date()) {
  const attente = await db.parrainage.findMany({ where: { statut: "en_attente" },
    include: { booking: { select: { status: true, depositPaid: true, createdAt: true, payments: { select: { status: true } } } },
      filleul: { select: { fullName: true } }, parrain: { select: { id: true, email: true, fullName: true, businessId: true } } } });
  let valides = 0, annules = 0;
  for (const p of attente) {
    const b = p.booking;
    if (b.status === "cancelled" || b.payments.some((x) => x.status === "failed")) {
      await db.parrainage.update({ where: { id: p.id }, data: { statut: "annule" } }); annules++; continue;
    }
    const payee = b.depositPaid || b.status === "confirmed" || b.status === "completed";
    if (!payee || b.createdAt.getTime() > maintenant.getTime() - DELAI_JOURS * 86400_000) continue;
    await db.$transaction([
      db.parrainage.update({ where: { id: p.id }, data: { statut: "valide", valideLe: maintenant } }),
      db.customer.update({ where: { id: p.parrainId }, data: { avoirCents: { increment: p.creditCents } } }),
    ]);
    valides++;
    if (p.parrain.email) {
      await sendEmail({ type: "parrainage_valide", to: p.parrain.email, businessId: p.parrain.businessId, subject: `${formatEuros(p.creditCents)} d'avoir pour vous`,
        html: `<p>Bonjour ${p.parrain.fullName.split(/\s+/)[0]},</p><p>${p.filleul.fullName} a commandé avec votre code de parrainage :
          vous avez <strong>${formatEuros(p.creditCents)} d'avoir</strong>, déduit automatiquement de votre prochaine commande.</p>
          <p><a href="${appUrl("/portal")}">Voir mon espace</a></p><p>Merci de nous recommander.</p>` }).catch(() => null);
    }
  }
  return { valides, annules };
}

/** Email de suivi apres livraison (une seule fois par client, J+7 apres le passage en « terminee ») : code de parrainage.
 *  Modele « suivi_livraison » de l'admin Campagnes ; balises {{entreprise}} {{prenom}} {{code_parrainage}}
 *  {{lien_parrainage}} {{lien_desinscription}}. Envoye par Resend : c'est un email a nos clients, pas de la prospection. */
export async function envoyerSuivis(maintenant = new Date()) {
  const site = (process.env.NEXT_PUBLIC_APP_URL ?? "https://shw3d.pro").replace(/\/$/, "");
  const limite = new Date(maintenant.getTime() - 7 * 86400_000);
  const clients = await db.customer.findMany({
    where: { suiviEnvoyeLe: null, refusEmails: false, email: { contains: "@" },
      bookings: { some: { statusHistory: { some: { newStatus: "completed", changedAt: { lte: limite } } } } } },
    select: { id: true, businessId: true, email: true, fullName: true, jetonEmail: true,
      bookings: { orderBy: { createdAt: "desc" }, take: 1, select: { configJson: true } } }, take: 50,
  });
  let envoyes = 0;
  for (const c of clients) {
    const modele = await db.modeleEmail.findUnique({ where: { businessId_cle: { businessId: c.businessId, cle: "suivi_livraison" } } });
    if (!modele) continue;                                   // pas de modele : rien n'est envoye
    const code = await assurerCode(c.id);
    const carte = (c.bookings[0]?.configJson as { _config?: { nom?: string } } | null)?._config?.nom;
    const v: Record<string, string> = { entreprise: carte || c.fullName, prenom: c.fullName.split(/\s+/)[0] ?? "",
      code_parrainage: code, lien_parrainage: `${site}/parrainage/${code}`, lien_desinscription: `${site}/desinscription/c/${c.jetonEmail}` };
    const remplir = (t: string) => t.replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k) => v[k] ?? m);
    const echap = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const html = echap(remplir(modele.corps)).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1">$1</a>').replace(/\n/g, "<br>");
    await sendEmail({ type: "suivi_parrainage", to: c.email!, subject: remplir(modele.objet).replace(/\*\*/g, ""),
      html: `<div style="font-family:Segoe UI,Arial,sans-serif;font-size:14px;line-height:1.6;color:#18181b;max-width:560px">${html}</div>`,
      businessId: c.businessId });
    await db.customer.update({ where: { id: c.id }, data: { suiviEnvoyeLe: maintenant } });
    envoyes++;
  }
  return envoyes;
}
