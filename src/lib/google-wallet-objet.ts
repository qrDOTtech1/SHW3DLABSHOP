/**
 * Google Wallet, partie sans réseau (testée) : configuration, éligibilité d'une carte, contenu de l'objet « carte de visite ».
 * Doc vérifiée le 17/12/2026 : developers.google.com/wallet/generic + document de découverte walletobjects v1.
 */
import { carteVierge, type Profil } from "@/lib/contact";
import { etatOffre, type CarteOfferte } from "@/lib/cartes-nfc";

/** Suffixe de la classe unique « carte de contact SHW3D » (id complet : <issuerId>.<suffixe>). */
export const CLASSE_SUFFIXE = "shw3d_carte_contact_v1";

export type CompteService = { client_email: string; private_key: string };
export type ConfigWallet = { issuerId: string; compte: CompteService };

/** Lit GOOGLE_WALLET_ISSUER_ID et GOOGLE_WALLET_SA_JSON (clé JSON du compte de service). null = non configuré : bouton masqué. */
export function lireConfigWallet(env: Record<string, string | undefined> = process.env): ConfigWallet | null {
  const issuerId = env.GOOGLE_WALLET_ISSUER_ID?.trim();
  const brut = env.GOOGLE_WALLET_SA_JSON?.trim();
  if (!issuerId || !/^\d+$/.test(issuerId) || !brut) return null;
  try {
    const j = JSON.parse(brut.startsWith("{") ? brut : Buffer.from(brut, "base64").toString("utf8"));   // JSON brut ou en base64
    if (typeof j.client_email !== "string" || typeof j.private_key !== "string" || !j.private_key.includes("PRIVATE KEY")) return null;
    return { issuerId, compte: { client_email: j.client_email, private_key: j.private_key.replace(/\\n/g, "\n") } };
  } catch { return null; }
}

/** Identifiant Google de l'objet d'une carte : <issuerId>.carte_<code> (lettres, chiffres, . _ - seulement). */
export const idObjet = (issuerId: string, code: string) => `${issuerId}.carte_${code.replace(/[^\w.-]/g, "")}`;
export const idClasse = (issuerId: string) => `${issuerId}.${CLASSE_SUFFIXE}`;

type Lien = CarteOfferte & { mode: string; suspendu: boolean; archive: boolean };

/**
 * La carte peut-elle aller dans Google Wallet ? Carte de contact remplie, ni désactivée ni archivée,
 * et jamais une carte offerte pas encore réclamée (ou expirée).
 */
export function walletEligible(l: Lien, p: Profil | null, maintenant = new Date()) {
  if (l.mode !== "carte" || !p || carteVierge(p) || l.suspendu || l.archive) return false;
  const offre = etatOffre(l, maintenant);
  return offre === null || offre === "reclamee";
}

const txt = (v: string) => ({ defaultValue: { language: "fr-FR", value: v } });
const COULEURS_OK = /^#[0-9a-fA-F]{6}$/;

/** Objet GenericObject (type GENERIC_BUSINESS_CARD) d'une carte de contact. */
export function objetWallet(o: { issuerId: string; code: string; p: Profil; pageUrl: string; logoUrl: string | null; actif: boolean }) {
  const { p } = o;
  const tel = p.telephone.replace(/[^\d+]/g, "");
  const domaine = p.site.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
  const textes = [
    p.telephone && { id: "telephone", header: "Téléphone", body: p.telephone },
    p.email && { id: "email", header: "Email", body: p.email },
    p.site && { id: "site", header: "Site", body: domaine },
    p.adresse && { id: "adresse", header: "Adresse", body: p.adresse },
  ].filter(Boolean) as { id: string; header: string; body: string }[];
  const liens = [
    { id: "carte", description: "Ma carte de visite", uri: o.pageUrl },
    tel && { id: "appeler", description: "Appeler", uri: `tel:${tel}` },
    p.email && { id: "ecrire", description: "Envoyer un email", uri: `mailto:${p.email}` },
    p.site && { id: "site", description: "Site web", uri: p.site },
    p.avis && { id: "avis", description: "Laisser un avis Google", uri: p.avis },
  ].filter(Boolean) as { id: string; description: string; uri: string }[];
  return {
    id: idObjet(o.issuerId, o.code),
    classId: idClasse(o.issuerId),
    genericType: "GENERIC_BUSINESS_CARD",
    state: o.actif ? "ACTIVE" : "INACTIVE",
    cardTitle: txt((p.entreprise || p.nom || "Carte de visite").slice(0, 46)),
    header: txt((p.nom || p.entreprise || "Carte de visite").slice(0, 60)),
    ...(p.metier ? { subheader: txt(p.metier.slice(0, 60)) } : {}),
    ...(o.logoUrl ? { logo: { sourceUri: { uri: o.logoUrl }, contentDescription: txt(p.entreprise || p.nom || "Logo") } } : {}),
    ...(COULEURS_OK.test(p.couleur) ? { hexBackgroundColor: p.couleur } : {}),
    barcode: { type: "QR_CODE", value: o.pageUrl, alternateText: o.pageUrl.replace(/^https?:\/\//, "") },
    ...(textes.length ? { textModulesData: textes } : {}),
    linksModuleData: { uris: liens },
  };
}

/** Classe minimale (le champ id suffit ; Google affiche alors ses champs par défaut). */
export const classeWallet = (issuerId: string) => ({ id: idClasse(issuerId) });

/** Contenu (claims) du JWT « Save to Google Wallet » : objet déjà créé par l'API, référencé par son id (JWT court). */
export function claimsEnregistrement(o: { compte: CompteService; issuerId: string; code: string; origine: string; iat: number }) {
  return {
    iss: o.compte.client_email, aud: "google", typ: "savetowallet", iat: o.iat,
    origins: [o.origine],
    payload: { genericObjects: [{ id: idObjet(o.issuerId, o.code), classId: idClasse(o.issuerId) }] },
  };
}
