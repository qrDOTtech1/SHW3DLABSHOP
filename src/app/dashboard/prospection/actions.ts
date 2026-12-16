"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";
import { geocoderProspects } from "@/lib/postal-serveur";
import { cleDoublon, lireCsv, STATUTS, TYPES_ACTION, type Statut, type TypeAction } from "@/lib/prospection";

const champ = (fd: FormData, k: string, max = 300) => String(fd.get(k) ?? "").trim().slice(0, max);
const date = (v: string) => (v ? new Date(v + "T09:00:00") : null);

async function mien(id: string) {
  const ctx = await requireBusiness();
  const p = await db.prospect.findFirst({ where: { id, businessId: ctx.business.id } });
  if (!p) throw new Error("Prospect introuvable");
  return p;
}

export async function creerProspect(fd: FormData) {
  const ctx = await requireBusiness();
  const p = await db.prospect.create({ data: {
    businessId: ctx.business.id, nom: champ(fd, "nom"), entreprise: champ(fd, "entreprise"), metier: champ(fd, "metier"),
    ville: champ(fd, "ville"), codePostal: champ(fd, "code_postal", 10), telephone: champ(fd, "telephone", 30),
    email: champ(fd, "email"), site: champ(fd, "site"), source: champ(fd, "source") || "saisie manuelle", notes: champ(fd, "notes", 2000),
  } });
  redirect(`/dashboard/prospection/${p.id}`);
}

export async function modifierProspect(fd: FormData) {
  const p = await mien(String(fd.get("id")));
  const statut = champ(fd, "statut") as Statut;
  const adresse = champ(fd, "adresse"), codePostal = champ(fd, "code_postal", 10), ville = champ(fd, "ville");
  const bouge = adresse !== p.adresse || codePostal !== p.codePostal || ville !== p.ville;
  await db.prospect.update({ where: { id: p.id }, data: {
    adresse, ...(bouge ? { lat: null, lon: null, geoEchec: false } : {}),
    nom: champ(fd, "nom"), entreprise: champ(fd, "entreprise"), metier: champ(fd, "metier"), ville: champ(fd, "ville"),
    codePostal: champ(fd, "code_postal", 10), telephone: champ(fd, "telephone", 30), email: champ(fd, "email"),
    site: champ(fd, "site"), source: champ(fd, "source"), notes: champ(fd, "notes", 2000),
    statut: statut in STATUTS ? statut : p.statut, prochaineAction: date(champ(fd, "prochaine_action", 10)),
    montantCents: champ(fd, "montant") ? Math.round(Number(champ(fd, "montant").replace(",", ".")) * 100) || null : null,
  } });
  revalidatePath(`/dashboard/prospection/${p.id}`);
  revalidatePath("/dashboard/prospection");
}

/** Note un echange (appel, visite...) et, au passage, le nouveau statut et la prochaine relance. */
export async function noterEchange(fd: FormData) {
  const p = await mien(String(fd.get("id")));
  const type = champ(fd, "type") as TypeAction;
  const statut = champ(fd, "statut") as Statut;
  await db.$transaction([
    db.prospectAction.create({ data: { prospectId: p.id, type: type in TYPES_ACTION ? type : "note", resume: champ(fd, "resume", 2000) } }),
    db.prospect.update({ where: { id: p.id }, data: {
      ...(statut in STATUTS ? { statut } : {}),
      prochaineAction: date(champ(fd, "prochaine_action", 10)),
    } }),
  ]);
  revalidatePath(`/dashboard/prospection/${p.id}`);
  revalidatePath("/dashboard/prospection");
}

export async function changerStatut(fd: FormData) {
  const p = await mien(String(fd.get("id")));
  const statut = champ(fd, "statut") as Statut;
  if (statut in STATUTS) await db.prospect.update({ where: { id: p.id }, data: { statut } });
  revalidatePath("/dashboard/prospection");
}

export async function supprimerProspect(fd: FormData) {
  const p = await mien(String(fd.get("id")));
  await db.prospect.delete({ where: { id: p.id } });
  redirect("/dashboard/prospection");
}

/** Import d'une liste CSV (format du commercial) ; les doublons deja connus sont ignores. */
export async function importerCsv(_prev: unknown, fd: FormData) {
  const ctx = await requireBusiness();
  const f = fd.get("fichier");
  if (!(f instanceof File) || f.size === 0) return { error: "Choisissez un fichier CSV." };
  if (f.size > 2_000_000) return { error: "Fichier trop lourd (2 Mo maximum)." };
  const { lignes, erreurs } = lireCsv(await f.text());
  if (!lignes.length) return { error: erreurs[0] ?? "Aucune ligne lisible." };
  const existants = await db.prospect.findMany({ where: { businessId: ctx.business.id },
    select: { telephone: true, email: true, entreprise: true, ville: true } });
  const vus = new Set(existants.flatMap(cleDoublon));
  let ajoutes = 0, doublons = 0;
  const nouveaux: string[] = [];
  for (const l of lignes) {
    const cles = cleDoublon(l);
    if (cles.some((k) => vus.has(k))) { doublons++; continue; }
    cles.forEach((k) => vus.add(k));
    const cree = await db.prospect.create({ select: { id: true }, data: {
      businessId: ctx.business.id, nom: l.nom, entreprise: l.entreprise, metier: l.metier, adresse: l.adresse, ville: l.ville, codePostal: l.code_postal,
      telephone: l.telephone, email: l.email, site: l.site, source: l.source || `import ${f.name}`, notes: l.notes,
    } });
    nouveaux.push(cree.id);
    ajoutes++;
  }
  // Localisation immédiate (tournées Postal) : BAN, puis Photon, puis Nominatim
  const geo = nouveaux.length ? await geocoderProspects(nouveaux).catch(() => ({ ok: 0, echecs: [] as string[] })) : { ok: 0, echecs: [] as string[] };
  revalidatePath("/dashboard/prospection");
  return { success: `${ajoutes} prospect(s) ajouté(s), ${doublons} doublon(s) ignoré(s)${erreurs.length ? `, ${erreurs.length} ligne(s) illisible(s)` : ""}. ${geo.ok} localisé(s) sur la carte${geo.echecs.length ? `, ${geo.echecs.length} adresse(s) introuvable(s) (à corriger dans leur fiche)` : ""}.` };
}

/** Action groupee sur les lignes cochees : « courrier envoye » (note + contacte + relance J+14) ou changement de statut. */
export async function actionGroupee(fd: FormData) {
  const ctx = await requireBusiness();
  const ids = fd.getAll("ids").map(String).slice(0, 500);
  const quoi = champ(fd, "quoi");
  if (!ids.length) return;
  const mes = await db.prospect.findMany({ where: { id: { in: ids }, businessId: ctx.business.id, statut: { not: "stop" } }, select: { id: true } });
  const dans14 = new Date(Date.now() + 14 * 86400_000);
  for (const { id } of mes) {
    if (quoi === "courrier") {
      await db.$transaction([
        db.prospectAction.create({ data: { prospectId: id, type: "courrier", resume: champ(fd, "note", 300) || "Courrier envoyé : carte de démo + mot offre de lancement." } }),
        db.prospect.update({ where: { id }, data: { statut: "contacte", prochaineAction: dans14 } }),
      ]);
    } else if (quoi in STATUTS) {
      await db.prospect.update({ where: { id }, data: { statut: quoi } });
    }
  }
  revalidatePath("/dashboard/prospection");
}
