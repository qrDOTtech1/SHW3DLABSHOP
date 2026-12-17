import "server-only";
import { importPKCS8, SignJWT } from "jose";
import { db } from "@/lib/db";
import { appUrl } from "@/lib/stripe";
import { imagesCarte, profilSchema } from "@/lib/contact";
import { claimsEnregistrement, classeWallet, idClasse, idObjet, lireConfigWallet, objetWallet, walletEligible, type ConfigWallet } from "@/lib/google-wallet-objet";

/** API Google Wallet (document de découverte walletobjects v1) et jeton OAuth du compte de service. */
const API = "https://walletobjects.googleapis.com/walletobjects/v1";
const SCOPE = "https://www.googleapis.com/auth/wallet_object.issuer";
const TOKEN_URL = "https://oauth2.googleapis.com/token";

export const walletConfigure = () => lireConfigWallet() !== null;

let jeton: { valeur: string; expire: number } | null = null;
let classePrete = false;

async function cle(c: ConfigWallet) {
  return importPKCS8(c.compte.private_key, "RS256");
}

/** Jeton d'accès OAuth 2.0 (flux « compte de service » : assertion JWT signée RS256), gardé en mémoire jusqu'à expiration. */
async function jetonAcces(c: ConfigWallet) {
  if (jeton && jeton.expire > Date.now() + 60_000) return jeton.valeur;
  const assertion = await new SignJWT({ scope: SCOPE }).setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuer(c.compte.client_email).setAudience(TOKEN_URL).setIssuedAt().setExpirationTime("1h").sign(await cle(c));
  const r = await fetch(TOKEN_URL, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new Error(`Google OAuth ${r.status} ${j.error ?? ""} ${j.error_description ?? ""}`.trim());
  jeton = { valeur: j.access_token, expire: Date.now() + (Number(j.expires_in) || 3600) * 1000 };
  return jeton.valeur;
}

async function api(c: ConfigWallet, methode: "GET" | "POST" | "PUT" | "PATCH", chemin: string, corps?: object) {
  const r = await fetch(`${API}${chemin}`, { method: methode, headers: { Authorization: `Bearer ${await jetonAcces(c)}`, "Content-Type": "application/json" },
    body: corps ? JSON.stringify(corps) : undefined });
  if (r.status === 404 && methode === "GET") return null;
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Google Wallet ${methode} ${chemin} : ${r.status} ${j?.error?.message ?? ""}`.trim());
  return j;
}

/** Crée la classe « carte de contact SHW3D » si elle n'existe pas encore (une seule fois par démarrage). */
async function assurerClasse(c: ConfigWallet) {
  if (classePrete) return;
  const id = encodeURIComponent(idClasse(c.issuerId));
  if (!(await api(c, "GET", `/genericClass/${id}`))) await api(c, "POST", "/genericClass", classeWallet(c.issuerId));
  classePrete = true;
}

type LienWallet = NonNullable<Awaited<ReturnType<typeof db.shortLink.findUnique>>>;

/** Crée ou remplace l'objet Google de la carte (état ACTIVE si la carte peut être dans Wallet, sinon INACTIVE). */
async function pousserObjet(c: ConfigWallet, l: LienWallet) {
  const p = profilSchema.safeParse(l.profil);
  const id = idObjet(c.issuerId, l.code);
  const actif = walletEligible(l, p.success ? p.data : null);
  const chemin = `/genericObject/${encodeURIComponent(id)}`;
  if (!p.success) {                                     // profil illisible : on se contente de désactiver
    if (l.walletObjetId) await api(c, "PATCH", chemin, { state: "INACTIVE" });
    return id;
  }
  const im = imagesCarte(l.code, p.data);
  const logo = im.logoSrc ?? im.photoSrc;
  const objet = objetWallet({ issuerId: c.issuerId, code: l.code, p: p.data, pageUrl: appUrl(`/r/${l.code}`), logoUrl: logo ? appUrl(logo) : null, actif });
  if (await api(c, "GET", chemin)) await api(c, "PUT", chemin, objet);
  else await api(c, "POST", "/genericObject", objet);
  return id;
}

/** Note la synchro sans toucher à updated_at (requête brute : @updatedAt ne s'applique qu'au client Prisma). */
async function marquerSynchro(id: string, objetId: string) {
  await db.$executeRaw`UPDATE short_links SET wallet_objet_id = ${objetId}, wallet_sync_le = now() WHERE id = ${id}`;
}

/** Lien « Ajouter à Google Wallet » d'une carte : crée/met à jour l'objet puis signe un JWT court qui le référence. */
export async function lienEnregistrementWallet(l: LienWallet): Promise<string> {
  const c = lireConfigWallet();
  if (!c) throw new Error("Google Wallet non configuré");
  await assurerClasse(c);
  const objetId = await pousserObjet(c, l);
  await marquerSynchro(l.id, objetId);
  const origine = new URL(appUrl("/")).origin;
  const jwt = await new SignJWT(claimsEnregistrement({ compte: c.compte, issuerId: c.issuerId, code: l.code, origine, iat: Math.floor(Date.now() / 1000) }))
    .setProtectedHeader({ alg: "RS256", typ: "JWT" }).sign(await cle(c));
  return `https://pay.google.com/gp/v/save/${jwt}`;
}

/**
 * Répercute dans Google Wallet une modification de la carte (texte, désactivation, archivage).
 * Ne fait rien si la carte n'a jamais été ajoutée à Wallet ou si Wallet n'est pas configuré. Ne bloque jamais l'appelant.
 */
export async function synchroniserWallet(shortLinkId: string) {
  const c = lireConfigWallet();
  if (!c) return;
  try {
    const l = await db.shortLink.findUnique({ where: { id: shortLinkId } });
    if (!l?.walletObjetId) return;
    await assurerClasse(c);
    await marquerSynchro(l.id, await pousserObjet(c, l));
  } catch (e) { console.error("[wallet] synchro", shortLinkId, e); }
}

/** Filet de sécurité (cron horaire) : toutes les cartes Wallet modifiées depuis leur dernière synchro, même par un traitement groupé. */
export async function resynchroniserWallet() {
  if (!lireConfigWallet()) return 0;
  const aFaire = await db.shortLink.findMany({
    where: { walletObjetId: { not: null }, OR: [{ walletSyncLe: null }, { updatedAt: { gt: db.shortLink.fields.walletSyncLe } }] },
    select: { id: true }, take: 200,
  });
  for (const l of aFaire) await synchroniserWallet(l.id);
  return aFaire.length;
}

/**
 * Bloc « Ajouter à Google Wallet » de l'email de confirmation de paiement : la carte numérique et sa version Wallet
 * sont livrées avec la carte physique. Carte déjà remplie : badge officiel ; carte à remplir : renvoi vers l'espace client.
 */
export async function blocWalletEmail(bookingId: string): Promise<string> {
  if (!walletConfigure()) return "";
  const liens = await db.shortLink.findMany({ where: { bookingId, mode: "carte" }, orderBy: { createdAt: "asc" } });
  if (!liens.length) return "";
  const badge = appUrl("/google-wallet/ajouter-google-wallet-fr.png");
  const lignes = liens.map((l) => {
    const p = profilSchema.safeParse(l.profil);
    if (walletEligible(l, p.success ? p.data : null)) {
      return `<p style="margin:14px 0 4px;">Votre carte numérique <a href="${appUrl(`/r/${l.code}`)}">shw3d.pro/r/${l.code}</a> est livrée avec votre carte, ainsi que sa version Google Wallet :</p>
        <p style="margin:6px 0;"><a href="${appUrl(`/r/${l.code}/wallet`)}"><img src="${badge}" alt="Ajouter au Google Wallet" height="48" style="height:48px;width:auto;border:0;"></a></p>`;
    }
    return `<p style="margin:14px 0 4px;">Votre carte numérique <a href="${appUrl(`/r/${l.code}`)}">shw3d.pro/r/${l.code}</a> est livrée avec votre carte.
      Remplissez-la dans <a href="${appUrl("/portal")}">votre espace client</a>, puis ajoutez-la à Google Wallet depuis la carte.</p>`;
  });
  return `<div style="margin-top:20px;padding:12px;background:#f4f3f0;border-radius:6px;">${lignes.join("")}</div>`;
}
