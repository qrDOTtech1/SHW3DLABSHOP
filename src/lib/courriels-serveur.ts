import "server-only";
import { Resend } from "resend";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { layout } from "@/lib/emails";
import { SHOP_SLUG } from "@/lib/seo";
import {
  DOMAINE, adresseDe, destinatairesTransfert, echapper, estDuDomaine, nomDe, threadKey, type Piece,
} from "@/lib/courriels";

const API = "https://api.resend.com";

function cle() {
  return process.env.RESEND_API_KEY?.trim() || "";
}

async function apiResend<T>(chemin: string): Promise<T> {
  const r = await fetch(`${API}${chemin}`, {
    headers: { Authorization: `Bearer ${cle()}` },
    cache: "no-store",
  });
  if (!r.ok) throw new Error(`Resend ${r.status} ${chemin}`);
  return (await r.json()) as T;
}

export type EmailRecu = {
  id: string;
  to?: string[];
  from?: string;
  created_at?: string;
  subject?: string;
  html?: string | null;
  text?: string | null;
  headers?: Record<string, string> | null;
  cc?: string[] | null;
  bcc?: string[] | null;
  reply_to?: string[] | string | null;
  message_id?: string | null;
  authentication?: { spf?: string; dkim?: string; dmarc?: string } | null;
  attachments?: Array<{ id: string; filename: string; content_type: string; size?: number }>;
};

export const recupererEmailRecu = (id: string) => apiResend<EmailRecu>(`/emails/receiving/${encodeURIComponent(id)}`);

export async function lienPieceJointe(emailId: string, pieceId: string): Promise<string | null> {
  const r = await apiResend<{ data: Array<{ id: string; download_url: string }> }>(
    `/emails/receiving/${encodeURIComponent(emailId)}/attachments`
  );
  return r.data?.find((p) => p.id === pieceId)?.download_url ?? null;
}

/** L'atelier de la boutique (mono-vendeur) : SHOP_SLUG, sinon la première boutique créée. */
export async function businessBoutique(): Promise<string | null> {
  const b =
    (await db.business.findUnique({ where: { slug: SHOP_SLUG }, select: { id: true } })) ??
    (await db.business.findFirst({ orderBy: { createdAt: "asc" }, select: { id: true } }));
  return b?.id ?? null;
}

type DonneesWebhook = {
  email_id: string;
  created_at?: string;
  from: string;
  to?: string[];
  cc?: string[];
  received_for?: string[];
  message_id?: string;
  subject?: string;
  attachments?: Array<{ id: string; filename: string; content_type: string }>;
};

function enTete(h: Record<string, string> | null | undefined, nom: string): string | undefined {
  if (!h) return undefined;
  const k = Object.keys(h).find((x) => x.toLowerCase() === nom.toLowerCase());
  const v = k ? h[k] : undefined;
  return typeof v === "string" ? v : Array.isArray(v) ? String(v[0]) : undefined;
}

/** Enregistre un email reçu (idempotent sur resendId). Renvoie l'id créé ou null s'il existait déjà. */
export async function enregistrerRecu(d: DonneesWebhook): Promise<string | null> {
  const existe = await db.courriel.findUnique({ where: { resendId: d.email_id }, select: { id: true } });
  if (existe) return null;
  const businessId = await businessBoutique();
  if (!businessId) throw new Error("aucune boutique");

  let complet: EmailRecu | null = null;
  try {
    if (cle()) complet = await recupererEmailRecu(d.email_id);
  } catch (e) {
    console.error("[emails] récupération", e);
  }
  const from = complet?.from ?? d.from ?? "";
  const de = adresseDe(from);
  const deNom = nomDe(enTete(complet?.headers, "from") ?? from) || nomDe(from);
  const a = (complet?.to ?? d.received_for ?? d.to ?? []).map(adresseDe);
  const objet = complet?.subject ?? d.subject ?? "";
  const pieces: Piece[] = (complet?.attachments ?? d.attachments ?? []).map((p) => ({
    id: p.id, filename: p.filename, content_type: p.content_type,
    size: "size" in p ? (p as { size?: number }).size ?? null : null,
  }));
  try {
    const c = await db.courriel.create({
      data: {
        businessId, sens: "recu", resendId: d.email_id,
        messageId: complet?.message_id ?? d.message_id ?? null,
        inReplyTo: enTete(complet?.headers, "in-reply-to") ?? null,
        threadKey: threadKey(objet, de),
        de, deNom, a, cc: (complet?.cc ?? d.cc ?? []).map(adresseDe), objet,
        texte: complet?.text ?? "", html: complet?.html ?? "",
        aRecuperer: !complet,
        spf: complet?.authentication?.spf ?? null,
        dkim: complet?.authentication?.dkim ?? null,
        dmarc: complet?.authentication?.dmarc ?? null,
        pieces: pieces.length ? (pieces as unknown as Prisma.InputJsonValue) : Prisma.DbNull,
        recuLe: d.created_at ? new Date(d.created_at) : new Date(),
      },
    });
    if (complet) await transferer(c.id).catch((e) => console.error("[emails] transfert", e));
    return c.id;
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return null;
    throw e;
  }
}

/** Cron : recharge le contenu des emails dont la récupération a échoué (50 max). */
export async function recupererEnAttente(): Promise<number> {
  if (!cle()) return 0;
  const liste = await db.courriel.findMany({
    where: { aRecuperer: true, resendId: { not: null } },
    orderBy: { recuLe: "asc" }, take: 50, select: { id: true, resendId: true },
  });
  let n = 0;
  for (const c of liste) {
    try {
      const e = await recupererEmailRecu(c.resendId!);
      await db.courriel.update({
        where: { id: c.id },
        data: {
          texte: e.text ?? "", html: e.html ?? "", aRecuperer: false,
          deNom: nomDe(enTete(e.headers, "from") ?? e.from ?? "") || undefined,
          inReplyTo: enTete(e.headers, "in-reply-to") ?? undefined,
          spf: e.authentication?.spf ?? null, dkim: e.authentication?.dkim ?? null, dmarc: e.authentication?.dmarc ?? null,
          ...(e.attachments?.length ? { pieces: e.attachments.map((p) => ({ id: p.id, filename: p.filename, content_type: p.content_type, size: p.size ?? null })) } : {}),
        },
      });
      await transferer(c.id).catch((err) => console.error("[emails] transfert", err));
      n++;
    } catch (err) {
      console.error("[emails] nouvelle récupération", c.id, err);
    }
  }
  return n;
}

/** Transfert optionnel vers EMAIL_TRANSFERT (jamais vers @shw3d.pro, jamais un email venant de @shw3d.pro). */
async function transferer(id: string) {
  const c = await db.courriel.findUnique({ where: { id } });
  if (!c || c.sens !== "recu" || !cle()) return;
  const dest = destinatairesTransfert(process.env.EMAIL_TRANSFERT, c.de);
  if (!dest.length) return;
  const boite = c.a.find(estDuDomaine) ?? c.a[0] ?? `contact@${DOMAINE}`;
  const ligne = `<p style="font:13px Arial,sans-serif;color:#71717a;margin:0 0 12px">Reçu sur ${echapper(boite)} de ${echapper(c.deNom ? `${c.deNom} <${c.de}>` : c.de)}</p>`;
  const corps = c.html || `<pre style="white-space:pre-wrap;font:14px Arial,sans-serif">${echapper(c.texte)}</pre>`;
  const resend = new Resend(cle());
  const { error } = await resend.emails.send({
    from: `SHW3D <boite@${DOMAINE}>`,
    to: dest,
    subject: `[${DOMAINE} → ${boite}] ${c.objet}`,
    html: ligne + corps,
    replyTo: c.de,
  });
  if (error) console.error("[emails] transfert", error.message);
}

export type EnvoiArgs = {
  businessId: string;
  local: string;
  nom: string;
  a: string[];
  cc: string[];
  objet: string;
  texte: string;
  html: string;
  inReplyTo?: string | null;
  references?: string | null;
  pieces: Array<{ filename: string; content: Buffer; contentType: string }>;
};

/** Envoie depuis <local>@shw3d.pro avec la mise en page SHW3D, et range l'email dans « Envoyés ». */
export async function envoyerCourriel(args: EnvoiArgs): Promise<{ ok: true; id: string } | { ok: false; erreur: string }> {
  const adresse = `${args.local}@${DOMAINE}`;
  const html = layout(echapper(args.objet), args.html);
  let resendId: string | null = null;
  if (!cle()) {
    console.log(`[emails/dev] ${adresse} -> ${args.a.join(", ")}: ${args.objet}`);
  } else {
    const headers: Record<string, string> = {};
    if (args.inReplyTo) headers["In-Reply-To"] = args.inReplyTo;
    if (args.references) headers["References"] = args.references;
    const resend = new Resend(cle());
    const { data, error } = await resend.emails.send({
      from: `${args.nom.replace(/[<>"]/g, "")} <${adresse}>`,
      to: args.a,
      cc: args.cc.length ? args.cc : undefined,
      replyTo: adresse,
      subject: args.objet,
      html,
      text: args.texte,
      headers: Object.keys(headers).length ? headers : undefined,
      attachments: args.pieces.length
        ? args.pieces.map((p) => ({ filename: p.filename, content: p.content, contentType: p.contentType }))
        : undefined,
    });
    if (error) return { ok: false, erreur: error.message };
    resendId = data?.id ?? null;
  }
  const interlocuteur = args.a[0] ?? "";
  const c = await db.courriel.create({
    data: {
      businessId: args.businessId, sens: "envoye", resendId, inReplyTo: args.inReplyTo ?? null,
      threadKey: threadKey(args.objet, interlocuteur), de: adresse, deNom: args.nom,
      a: args.a, cc: args.cc, objet: args.objet, texte: args.texte, html, lu: true,
      pieces: args.pieces.length
        ? args.pieces.map((p, i) => ({ id: `envoi-${i}`, filename: p.filename, content_type: p.contentType, size: p.content.length }))
        : Prisma.DbNull,
    },
  });
  return { ok: true, id: c.id };
}
