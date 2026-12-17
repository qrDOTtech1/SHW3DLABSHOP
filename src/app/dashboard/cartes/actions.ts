"use server";
import { revalidatePath } from "next/cache";
import { synchroniserWallet } from "@/lib/google-wallet";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { requireBusiness } from "@/lib/auth";
import { carteDeLAtelier, creerLienCourt, creerLot, etatPourRegles, filtreAtelier } from "@/lib/cartes-admin";
import { db } from "@/lib/db";
import { CODE_CARTE, prenomProfil } from "@/lib/nfc-atelier";
import { genererCodeReclamation, limiteReclamation, VALIDITE_OFFRE_JOURS } from "@/lib/cartes-nfc";
import { profilSchema } from "@/lib/contact";
import { appUrl } from "@/lib/stripe";
import {
  confirmationValide, courrierBloquant, enCirculation, libelleValide, membreValide, peutSupprimer, planSuppressionLot,
  prolongerOffre, regleReinitialisation, urlVitrine, validerUrlCarte,
} from "@/lib/cartes-gestion";

export type Etat = { error?: string; success?: string } | null;

/** Les cartes de l'équipe restent modifiables et actives (statistiques, formulaire) sans date de fin. */
const SANS_FIN = new Date("2100-01-01T00:00:00Z");

function rafraichir(id?: string) {
  revalidatePath("/dashboard/cartes");
  if (id) revalidatePath(`/dashboard/cartes/${id}`);
  if (id) void synchroniserWallet(id);          // Google Wallet suit (suspension, archivage, modification) ; sans effet si jamais ajoutée
}

async function carte(fd: FormData) {
  const ctx = await requireBusiness();
  const l = await carteDeLAtelier(ctx.business.id, String(fd.get("id") ?? ""));
  return { ctx, l };
}

/* ---------------- création ---------------- */

/** Crée un lot de cartes à offrir (1 à 200), vierges, chacune avec son code secret. */
export async function creerLotAction(_prev: unknown, fd: FormData) {
  const ctx = await requireBusiness();
  const n = Math.round(Number(fd.get("nombre")));
  if (!(n >= 1 && n <= 200)) return { error: "Entre 1 et 200 cartes par lot." };
  const r = await creerLot(ctx.business.id, n, String(fd.get("nom") ?? ""));
  rafraichir();
  const fin = new Date(Date.now() + VALIDITE_OFFRE_JOURS * 86400_000).toLocaleDateString("fr-FR");
  return { success: `${r.crees} carte(s) créée(s) dans le lot « ${r.lot} », à réclamer avant le ${fin}.`, lot: r.lot };
}

/** Carte vitrine / démo, carte de contact de l'équipe ou lien court seul. Ouvre ensuite la fiche de la carte. */
export async function creerCarteAction(_prev: unknown, fd: FormData): Promise<Etat> {
  const ctx = await requireBusiness();
  const type = String(fd.get("type"));
  const libelle = libelleValide(fd.get("libelle"));
  const proprietaireInterne = membreValide(fd.get("proprietaire"));
  let id: string;
  if (type === "vitrine" || type === "lien") {
    const brut = type === "vitrine"
      ? urlVitrine(appUrl(""), String(fd.get("preset") ?? "accueil"), { metier: String(fd.get("metier") ?? ""), autre: String(fd.get("autre") ?? "") })
      : String(fd.get("url") ?? "");
    const v = validerUrlCarte(brut);
    if (!v.ok) return { error: v.error };
    if (type === "lien" && !libelle) return { error: "Donnez un nom au lien (ex. « Affiche salon Créteil »)." };
    id = (await creerLienCourt({ businessId: ctx.business.id, usage: type, mode: "lien", url: v.url,
      libelle: libelle ?? (proprietaireInterne ? `Démo ${proprietaireInterne}` : "Carte vitrine"), proprietaireInterne })).id;
  } else if (type === "equipe") {
    if (!proprietaireInterne) return { error: "Choisissez à qui est la carte." };
    id = (await creerLienCourt({ businessId: ctx.business.id, usage: "equipe", mode: "carte", url: appUrl(""),
      libelle: libelle ?? `Carte de ${proprietaireInterne}`, proprietaireInterne, modifiableJusquau: SANS_FIN,
      profil: profilSchema.parse({ nom: proprietaireInterne, entreprise: "SHW3D", site: appUrl("") }) })).id;
  } else return { error: "Type de carte inconnu." };
  rafraichir();
  redirect(`/dashboard/cartes/${id}?nouvelle=1`);
}

/* ---------------- gestion d'une carte ---------------- */

/** Nom interne et membre de l'équipe qui a la carte en main. */
export async function infosAction(_prev: unknown, fd: FormData): Promise<Etat> {
  const { l } = await carte(fd);
  if (!l) return { error: "Carte introuvable." };
  await db.shortLink.update({ where: { id: l.id }, data: { libelle: libelleValide(fd.get("libelle")), proprietaireInterne: membreValide(fd.get("proprietaire")) } });
  rafraichir(l.id);
  return { success: "Enregistré." };
}

/** Destination (mode lien) ou profil de la carte de contact (mode carte), depuis l'éditeur de carte. Rien à reprogrammer. */
export async function profilAction(_prev: unknown, fd: FormData): Promise<Etat> {
  const { l } = await carte(fd);
  if (!l) return { error: "Carte introuvable." };
  if (fd.get("mode") === "lien") {
    const v = validerUrlCarte(fd.get("url"), l.code);
    if (!v.ok) return { error: v.error };
    fd.set("url", v.url);
  }
  const { enregistrerCarte } = await import("@/lib/carte-edition");
  const r = await enregistrerCarte(l, fd);
  if (r.error) return r;
  if (fd.get("mode") !== "lien" && l.usage === "equipe" && !l.modifiableJusquau) await db.shortLink.update({ where: { id: l.id }, data: { modifiableJusquau: SANS_FIN } });
  rafraichir(l.id);
  if (l.bookingId) revalidatePath(`/dashboard/bookings/${l.bookingId}`);
  return { success: "Carte enregistrée : elle est en ligne, la puce et le QR n'ont pas changé." };
}

/** Suspendre (le scan affiche « Carte désactivée ») ou réactiver. Confirmation si la carte est déjà en circulation. */
export async function suspensionAction(_prev: unknown, fd: FormData): Promise<Etat> {
  const { ctx, l } = await carte(fd);
  if (!l) return { error: "Carte introuvable." };
  const suspendre = fd.get("suspendre") === "1";
  if (suspendre && enCirculation(await etatPourRegles(ctx.business.id, l)) && fd.get("confirmer") !== "on")
    return { error: "Cette carte est peut-être déjà entre les mains de quelqu'un : cochez la case pour confirmer." };
  await db.shortLink.update({ where: { id: l.id }, data: { suspendu: suspendre } });
  rafraichir(l.id);
  return { success: suspendre ? "Carte suspendue : le scan affiche « Carte désactivée »." : "Carte réactivée." };
}

/** Archiver (masquée des listes et de l'Atelier NFC) en gardant le lien actif ou en le désactivant ; ou sortir des archives. */
export async function archiveAction(_prev: unknown, fd: FormData): Promise<Etat> {
  const { l } = await carte(fd);
  if (!l) return { error: "Carte introuvable." };
  const archiver = fd.get("archiver") === "1";
  const desactiver = archiver && fd.get("desactiver") === "on";
  await db.shortLink.update({ where: { id: l.id }, data: { archive: archiver, ...(desactiver ? { suspendu: true } : {}) } });
  rafraichir(l.id);
  return { success: archiver ? (desactiver ? "Carte archivée et désactivée." : "Carte archivée : son lien marche toujours.") : "Carte sortie des archives." };
}

/** Suppression définitive : seulement une carte qui n'a jamais servi (sinon, archiver). */
export async function supprimerAction(_prev: unknown, fd: FormData): Promise<Etat> {
  const { ctx, l } = await carte(fd);
  if (!l) return { error: "Carte introuvable." };
  const p = peutSupprimer(await etatPourRegles(ctx.business.id, l));
  if (!p.ok) return { error: `Suppression impossible : ${p.raisons.join(", ")}. Archivez-la plutôt.` };
  if (fd.get("confirmer") !== "on") return { error: "Cochez la case pour confirmer la suppression définitive." };
  await db.shortLink.delete({ where: { id: l.id } });
  rafraichir();
  redirect("/dashboard/cartes?supprimee=1");
}

/** Remettre une carte offerte à blanc : plus de titulaire ni de profil, nouveau code secret. */
export async function reinitialiserAction(_prev: unknown, fd: FormData): Promise<Etat> {
  const { ctx, l } = await carte(fd);
  if (!l) return { error: "Carte introuvable." };
  const r = regleReinitialisation(await etatPourRegles(ctx.business.id, l));
  if (!r.possible) return { error: r.raison };
  if (r.confirmationRequise && !confirmationValide(fd.get("confirmation"), l.code))
    return { error: `Cette carte a été réclamée : tapez son code « ${l.code} » pour confirmer.` };
  if (!r.confirmationRequise && fd.get("confirmer") !== "on") return { error: "Cochez la case pour confirmer." };
  await db.$transaction([
    db.contactDemande.deleteMany({ where: { shortLinkId: l.id } }),   // messages laissés à l'ancien titulaire
    db.shortLink.update({ where: { id: l.id }, data: {
      customerId: null, reclameeLe: null, profil: Prisma.DbNull, destinataire: null, destinataireLogoId: null, mode: "carte",
      codeReclamation: genererCodeReclamation(), premierScan: null, modifiableJusquau: null, statsDesactivees: false, suspendu: false,
    } }),
  ]);
  rafraichir(l.id);
  return { success: "Carte remise à blanc : imprimez le nouveau code secret avec la carte." };
}

/** Nouveau code secret (l'ancien, s'il a été imprimé, ne marche plus). */
export async function nouveauCodeSecretAction(_prev: unknown, fd: FormData): Promise<Etat> {
  const { l } = await carte(fd);
  if (!l?.codeReclamation) return { error: "Ce n'est pas une carte offerte." };
  if (fd.get("confirmer") !== "on") return { error: "Cochez la case : le code déjà imprimé ne marchera plus." };
  await db.shortLink.update({ where: { id: l.id }, data: { codeReclamation: genererCodeReclamation() } });
  rafraichir(l.id);
  return { success: "Nouveau code secret créé." };
}

/** Prolonge la date limite de réclamation d'une carte offerte. */
export async function prolongerOffreAction(_prev: unknown, fd: FormData): Promise<Etat> {
  const { l } = await carte(fd);
  if (!l?.codeReclamation) return { error: "Ce n'est pas une carte offerte." };
  const d = prolongerOffre(l, Number(fd.get("mois")));
  await db.shortLink.update({ where: { id: l.id }, data: { offreJusquau: d } });
  rafraichir(l.id);
  return { success: `À réclamer désormais avant le ${limiteReclamation({ ...l, offreJusquau: d }).toLocaleDateString("fr-FR")}.` };
}

/** Rattacher à une commande (numéro) ou à un client (email), ou détacher. */
export async function rattacherAction(_prev: unknown, fd: FormData): Promise<Etat> {
  const { ctx, l } = await carte(fd);
  if (!l) return { error: "Carte introuvable." };
  const quoi = String(fd.get("quoi"));
  if (quoi === "commande") {
    const ref = String(fd.get("commande") ?? "").trim();
    const b = ref ? await db.booking.findFirst({ where: { businessId: ctx.business.id, id: ref }, select: { id: true, customerId: true } }) : null;
    if (!b) return { error: "Commande introuvable (collez son identifiant, visible dans l'adresse de la commande)." };
    await db.shortLink.update({ where: { id: l.id }, data: { bookingId: b.id, businessId: l.businessId ?? ctx.business.id } });
  } else if (quoi === "client") {
    const email = String(fd.get("email") ?? "").trim().toLowerCase();
    const c = email ? await db.customer.findFirst({ where: { businessId: ctx.business.id, email }, select: { id: true } }) : null;
    if (!c) return { error: "Aucun client avec cet email." };
    await db.shortLink.update({ where: { id: l.id }, data: { customerId: c.id, businessId: l.businessId ?? ctx.business.id,
      reclameeLe: l.codeReclamation ? l.reclameeLe ?? new Date() : l.reclameeLe } });
  } else if (quoi === "detacher-commande" || quoi === "detacher-client") {
    if (fd.get("confirmer") !== "on") return { error: "Cochez la case pour confirmer : la personne ne verra plus cette carte dans son espace." };
    // une carte de commande sans atelier propre resterait introuvable : on la rattache à l'atelier
    await db.shortLink.update({ where: { id: l.id }, data: quoi === "detacher-commande"
      ? { bookingId: null, businessId: l.businessId ?? ctx.business.id } : { customerId: null } });
  } else return { error: "Action inconnue." };
  rafraichir(l.id);
  return { success: "Enregistré." };
}

/**
 * Carte perdue ou cassée : nouveau code (nouvelle puce, nouveau QR) avec la même destination ou le même profil,
 * le même titulaire et l'abonnement éventuel ; l'ancienne est suspendue et archivée.
 */
export async function remplacerAction(_prev: unknown, fd: FormData): Promise<Etat> {
  const { ctx, l } = await carte(fd);
  if (!l) return { error: "Carte introuvable." };
  if (fd.get("confirmer") !== "on") return { error: "Cochez la case : l'ancienne carte affichera « Carte désactivée »." };
  const neuve = await creerLienCourt({
    businessId: l.businessId ?? ctx.business.id, url: l.url, mode: l.mode, profil: l.profil ?? Prisma.DbNull,
    modifiableJusquau: l.modifiableJusquau, bookingId: l.bookingId, customerId: l.customerId, reclameeLe: l.reclameeLe,
    statsDesactivees: l.statsDesactivees, lot: l.lot, libelle: l.libelle, usage: l.usage, proprietaireInterne: l.proprietaireInterne,
    destinataire: l.destinataire, destinataireLogoId: l.destinataireLogoId, offreJusquau: l.offreJusquau,
    // carte offerte encore vierge : nouveau code secret (l'ancien a pu être vu) ; réclamée : on garde la trace
    codeReclamation: l.codeReclamation ? (l.customerId || l.bookingId ? l.codeReclamation : genererCodeReclamation()) : null,
  });
  await db.$transaction([
    db.shortLink.update({ where: { id: l.id }, data: { suspendu: true, archive: true, stripeSubscriptionId: null, abonnement: null,
      libelle: `${l.libelle ? `${l.libelle} · ` : ""}remplacée par ${neuve.code}`.slice(0, 120) } }),
    db.shortLink.update({ where: { id: neuve.id }, data: { stripeSubscriptionId: l.stripeSubscriptionId, abonnement: l.abonnement } }),
    db.prospect.updateMany({ where: { businessId: ctx.business.id, carteCode: l.code }, data: { carteCode: neuve.code } }),
  ]);
  rafraichir(l.id);
  redirect(`/dashboard/cartes/${neuve.id}?remplace=${l.code}`);
}

/* ---------------- lots ---------------- */

/** Renommer un lot (et la tournée courrier qui l'utilise, pour ne pas la casser). */
export async function renommerLotAction(_prev: unknown, fd: FormData): Promise<Etat> {
  const ctx = await requireBusiness();
  const ancien = String(fd.get("lot") ?? ""), nouveau = String(fd.get("nom") ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
  if (!ancien || !nouveau) return { error: "Indiquez le nouveau nom." };
  if (nouveau !== ancien && await db.shortLink.findFirst({ where: { businessId: ctx.business.id, lot: nouveau }, select: { id: true } }))
    return { error: "Un lot porte déjà ce nom." };
  await db.$transaction([
    db.shortLink.updateMany({ where: { businessId: ctx.business.id, lot: ancien }, data: { lot: nouveau } }),
    db.lotCourrier.updateMany({ where: { businessId: ctx.business.id, lotCartes: ancien }, data: { lotCartes: nouveau } }),
  ]);
  rafraichir();
  return { success: `Lot renommé en « ${nouveau} ».` };
}

/**
 * Supprimer un lot : les cartes jamais servies sont supprimées, les autres archivées.
 * Lot utilisé par une tournée courrier en préparation, imprimée ou distribuée : il faut taper le nom du lot,
 * et les prospects de la tournée perdent leur carte.
 */
export async function supprimerLotAction(_prev: unknown, fd: FormData): Promise<Etat> {
  const ctx = await requireBusiness();
  const lot = String(fd.get("lot") ?? "");
  if (!lot) return { error: "Lot inconnu." };
  const tournees = await db.lotCourrier.findMany({ where: { businessId: ctx.business.id, lotCartes: lot }, select: { nom: true, statut: true } });
  const bloquantes = tournees.filter((t) => courrierBloquant(t.statut));
  if (bloquantes.length && !confirmationValide(fd.get("confirmation"), lot))
    return { error: `Ce lot sert à la tournée courrier « ${bloquantes.map((t) => t.nom).join(", ")} » (${bloquantes.map((t) => t.statut).join(", ")}). Tapez le nom exact du lot pour confirmer.` };
  if (!bloquantes.length && fd.get("confirmer") !== "on") return { error: "Cochez la case pour confirmer." };
  const cartes = await db.shortLink.findMany({ where: { businessId: ctx.business.id, lot } });
  const codes = cartes.map((c) => c.code);
  if (tournees.length) await db.prospect.updateMany({ where: { businessId: ctx.business.id, carteCode: { in: codes } }, data: { carteCode: null } });
  const lies = new Set((await db.prospect.findMany({ where: { businessId: ctx.business.id, carteCode: { in: codes } }, select: { carteCode: true } })).map((p) => p.carteCode));
  const plan = planSuppressionLot(cartes.map((c) => ({ ...c, lieCourrier: lies.has(c.code) })));
  await db.$transaction([
    db.shortLink.deleteMany({ where: { id: { in: plan.supprimer } } }),
    db.shortLink.updateMany({ where: { id: { in: plan.archiver } }, data: { archive: true } }),
  ]);
  rafraichir();
  return { success: `Lot « ${lot} » : ${plan.supprimer.length} carte(s) jamais servie(s) supprimée(s), ${plan.archiver.length} archivée(s) (leur lien marche toujours).` };
}

/* ---------------- sélection ---------------- */

async function archiverIds(fd: FormData, archiver: boolean) {
  const ctx = await requireBusiness();
  const ids = fd.getAll("ids").map(String).slice(0, 3000);
  if (ids.length) await db.shortLink.updateMany({ where: { AND: [{ id: { in: ids } }, await filtreAtelier(ctx.business.id)] }, data: { archive: archiver } });
  rafraichir();
}
/** Archiver les cartes cochées (leurs liens marchent toujours). */
export async function archiverSelection(fd: FormData) { await archiverIds(fd, true); }
/** Sortir des archives les cartes cochées. */
export async function desarchiverSelection(fd: FormData) { await archiverIds(fd, false); }

/* ---------------- Atelier NFC ---------------- */

/**
 * Atelier NFC : note qu'une puce a été écrite puis relue identique (« ecrite-verifiee »),
 * ou qu'une puce déjà présente a été relue et contient bien cette carte (« verifiee »).
 * « par » = prénom du profil connecté (Steven, Hugo…).
 */
export async function enregistrerPuce(code: string, etat: "ecrite-verifiee" | "verifiee")
  : Promise<{ ok: true; le: string; par: string | null } | { error: string }> {
  const ctx = await requireBusiness();
  if (!CODE_CARTE.test(code)) return { error: "Code de carte invalide." };
  const l = await db.shortLink.findFirst({ where: { AND: [await filtreAtelier(ctx.business.id), { code }] }, select: { id: true, puceEcritePar: true, puceEcriteLe: true } });
  if (!l) return { error: "Carte introuvable dans cet atelier." };
  const maintenant = new Date();
  const par = prenomProfil(ctx.profile.full_name, ctx.profile.email);
  await db.shortLink.update({ where: { id: l.id }, data: etat === "ecrite-verifiee"
    ? { puceEcriteLe: maintenant, puceEcritePar: par, puceVerifieeLe: maintenant }
    : { puceVerifieeLe: maintenant, ...(l.puceEcriteLe ? {} : { puceEcriteLe: maintenant }) } });
  revalidatePath("/dashboard/cartes");
  return { ok: true, le: maintenant.toISOString(), par: etat === "ecrite-verifiee" ? par : l.puceEcritePar };
}
