"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";
import { envoyerCourriel } from "@/lib/courriels-serveur";
import { MAX_PIECES_OCTETS, listeAdresses, localValide, texteEnHtml } from "@/lib/courriels";

const champ = (fd: FormData, k: string, max = 300) => String(fd.get(k) ?? "").trim().slice(0, max);

async function monCourriel(id: string) {
  const ctx = await requireBusiness();
  const c = await db.courriel.findFirst({ where: { id, businessId: ctx.business.id } });
  if (!c) throw new Error("Email introuvable");
  return c;
}

function rafraichir(id?: string) {
  revalidatePath("/dashboard/emails");
  if (id) revalidatePath(`/dashboard/emails/${id}`);
}

export async function marquerNonLu(fd: FormData) {
  const c = await monCourriel(champ(fd, "id"));
  await db.courriel.update({ where: { id: c.id }, data: { lu: false } });
  rafraichir();
  redirect("/dashboard/emails");
}

export async function basculerEtoile(fd: FormData) {
  const c = await monCourriel(champ(fd, "id"));
  await db.courriel.update({ where: { id: c.id }, data: { etoile: !c.etoile } });
  rafraichir(c.id);
}

export async function basculerArchive(fd: FormData) {
  const c = await monCourriel(champ(fd, "id"));
  await db.courriel.update({ where: { id: c.id }, data: { archive: !c.archive } });
  rafraichir(c.id);
  if (!c.archive) redirect("/dashboard/emails");
}

/** Suppression définitive : uniquement depuis « Archivés », après confirmation. */
export async function supprimerDefinitivement(fd: FormData) {
  const c = await monCourriel(champ(fd, "id"));
  if (!c.archive || champ(fd, "confirmer") !== "oui") throw new Error("Archivez d'abord l'email, puis confirmez la suppression.");
  await db.courriel.delete({ where: { id: c.id } });
  rafraichir();
  redirect("/dashboard/emails?dossier=archives");
}

export type EtatEnvoi = { erreur?: string } | null;

export async function envoyer(_prev: EtatEnvoi, fd: FormData): Promise<EtatEnvoi> {
  const ctx = await requireBusiness();
  const local = champ(fd, "local", 60).toLowerCase();
  if (!localValide(local)) return { erreur: "Adresse d'envoi invalide : lettres minuscules, chiffres, point, tiret ou tiret bas (40 caractères max)." };
  const nom = champ(fd, "nom", 80) || "SHW3D";
  const a = listeAdresses(champ(fd, "a", 2000));
  const cc = listeAdresses(champ(fd, "cc", 2000));
  if (!a.length) return { erreur: "Indiquez au moins un destinataire valide." };
  if (a.length + cc.length > 50) return { erreur: "50 destinataires au maximum." };
  const objet = champ(fd, "objet", 300);
  if (!objet) return { erreur: "Indiquez un objet." };
  const texte = String(fd.get("message") ?? "").slice(0, 100_000);
  if (!texte.trim()) return { erreur: "Le message est vide." };

  const fichiers = fd.getAll("pieces").filter((f): f is File => typeof f === "object" && f !== null && "arrayBuffer" in f && (f as File).size > 0);
  const total = fichiers.reduce((s, f) => s + f.size, 0);
  if (total > MAX_PIECES_OCTETS) return { erreur: "Les pièces jointes dépassent 10 Mo au total." };
  const pieces = await Promise.all(fichiers.map(async (f) => ({
    filename: f.name.slice(0, 200) || "piece-jointe", content: Buffer.from(await f.arrayBuffer()), contentType: f.type || "application/octet-stream",
  })));

  let inReplyTo: string | null = null;
  let references: string | null = null;
  const repondA = champ(fd, "reponse", 60);
  if (repondA) {
    const o = await db.courriel.findFirst({ where: { id: repondA, businessId: ctx.business.id } });
    if (o?.messageId) {
      inReplyTo = o.messageId;
      references = o.messageId;
    }
  }

  const r = await envoyerCourriel({
    businessId: ctx.business.id, local, nom, a, cc, objet, texte, html: texteEnHtml(texte),
    inReplyTo, references, pieces,
  });
  if (!r.ok) return { erreur: `Envoi refusé par Resend : ${r.erreur}` };
  rafraichir();
  redirect(`/dashboard/emails/${r.id}`);
}
