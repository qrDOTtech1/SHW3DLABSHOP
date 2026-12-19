import { NextResponse } from "next/server";
import { z } from "zod";
import { createPublicOrder } from "@/app/b/[slug]/actions";
import { texteNonConfirme } from "@/lib/essai-commande";
import { rateLimit } from "@/lib/rate-limit";
import { SHOP_SLUG } from "@/lib/seo";
import { publicOrderSchema } from "@/lib/validators";
import { adresseReseau, lireCorps, net } from "@/lib/vitrine/demande";

export const dynamic = "force-dynamic";
const MAX = 64 * 1024;
const non = (status: number, erreur: string) => NextResponse.json({ erreur }, { status, headers: { "Cache-Control": "no-store" } });

/** La demande vient-elle d'une page de ce site ? Un navigateur joint toujours Origin à un POST ; sans lui, on refuse. */
function memeOrigine(h: Headers): boolean {
  const de = h.get("sec-fetch-site"), origine = h.get("origin"), hote = h.get("x-forwarded-host")?.split(",")[0].trim() || h.get("host");
  if (!origine || (de && de !== "same-origin")) return false;
  try { return new URL(origine).host === hote; } catch { return false; }
}

/** Champ refusé sans phrase prévue par le schéma : quoi corriger, en mots simples. */
const CHAMPS: Record<string, string> = {
  service_id: "Ce produit n'est plus disponible. Rechargez la page.", quantity: "Choisissez une quantité entre 1 et 500.", customer_name: "Écrivez votre nom et votre prénom.",
  customer_email: "Cette adresse email semble incomplète. Vérifiez-la : c'est là que nous envoyons la photo de votre commande.", customer_phone: "Ce numéro de téléphone est trop long.",
  personalization: "Votre texte est trop long : 500 caractères au plus.", delivery_method: "Choisissez la livraison ou le retrait à l'atelier.", shipping_address: "Indiquez votre adresse de livraison.",
  adresse: "Votre adresse semble incomplète. Vérifiez la rue, le code postal et la ville.", notes: "Votre message est trop long : 1000 caractères au plus.", promo_code: "Ce code est trop long. Vérifiez-le.", addon_ids: "Une option n'est plus disponible. Rechargez la page.",
  nom: "Le nom à imprimer est trop long : 40 caractères au plus.", ligne2: "La deuxième ligne est trop longue : 48 caractères au plus.", ligne3: "La troisième ligne est trop longue : 48 caractères au plus.",
  lien: "Ce lien est trop long : 300 caractères au plus.", lienVerso: "Le lien du verso est trop long : 300 caractères au plus.", appel: "La phrase est trop longue : 40 caractères au plus.", appelRecto: "La phrase du recto est trop longue : 40 caractères au plus.",
  appelVerso: "La phrase du verso est trop longue : 40 caractères au plus.", noms: "Vérifiez les noms de l'équipe : 50 au plus, 40 caractères chacun.", brailleTexte: "Le texte en braille est trop long : 30 caractères au plus.", logoId: "Logo introuvable : envoyez-le à nouveau.",
};
function phrase(i: z.ZodIssue): string {
  if (i.path[0] === "config" && i.path[1] === "contact" && i.path.includes("email")) return "L'email de votre fiche contact semble incomplet. Vérifiez-le, ou laissez-le vide.";
  if (i.message && i.message !== SANS) return i.message;                                        // phrase déjà écrite en français dans le schéma
  const c = i.path.map(String), cle = c[0] === "config" ? c[1] ?? "" : c[0] ?? "";
  return (Object.hasOwn(CHAMPS, cle) && CHAMPS[cle]) || (c[0] === "config" ? (cle === "contact" ? "Vérifiez votre fiche contact : un des textes est trop long ou un lien est incomplet." : "Un réglage de votre création n'est pas reconnu. Rechargez la page : votre dessin est gardé.") : "Il manque une information. Vérifiez votre nom, votre email et votre adresse.");
}
const SANS = "\u0000";

/**
 * Commande du nouveau configurateur : même corps que l'action serveur de l'ancien parcours, qui reste seule à vérifier, compter et enregistrer.
 * Sa limite (8 commandes par heure et par adresse) s'applique ici aussi.
 */
export async function POST(req: Request) {
  if (!memeOrigine(req.headers)) return non(403, "Commande refusée : ouvrez la page depuis shw3d.pro, puis réessayez.");
  if (!/^application\/json\b/i.test(req.headers.get("content-type") ?? "")) return non(415, "Commande illisible. Rechargez la page, puis réessayez.");
  if (!rateLimit(`commande:${adresseReseau(req.headers)}`, 40, 3600_000)) return non(429, "Trop d'essais en peu de temps. Patientez quelques minutes, votre dessin est gardé.");
  try {
    const brut = await lireCorps(req, MAX);
    if (!brut) return non(413, "Votre commande est trop lourde. Raccourcissez le message, puis réessayez.");
    let corps: unknown;
    try { corps = JSON.parse(net(new TextDecoder("utf-8", { fatal: true }).decode(brut)), (_, v) => (typeof v === "string" ? net(v) : v)); } catch { return non(400, "Commande illisible. Rechargez la page, puis réessayez."); }
    if (!corps || typeof corps !== "object" || Array.isArray(corps)) return non(400, "Commande illisible. Rechargez la page, puis réessayez.");
    const v = publicOrderSchema.safeParse(corps, { errorMap: () => ({ message: SANS }) });          // seulement pour dire l'erreur simplement : l'action revérifie tout
    if (!v.success) return non(400, phrase(v.error.issues[0]));
    const exemple = v.data.config && texteNonConfirme(v.data.config, v.data.ecrits);
    if (exemple) return non(400, exemple);
    const r = await createPublicOrder(SHOP_SLUG, corps);
    if ("error" in r && r.error) return non(/^Trop de commandes/.test(r.error) ? 429 : 400, r.error);
    if ("checkoutUrl" in r && r.checkoutUrl) return NextResponse.json({ url: r.checkoutUrl }, { headers: { "Cache-Control": "no-store" } });
    // payee : cette clé d'essai a déjà servi à une commande réglée, rien de nouveau n'a été créé
    // enFabrication : même chose, mais elle n'est pas réglée ; la page le dit (« deja »), sans jamais parler de paiement reçu
    return NextResponse.json({ url: `/b/${SHOP_SLUG}/confirmed/${r.bookingId}${r.paye ? "?paid=1" : r.enFabrication ? "?deja=1" : ""}`, ...(r.paye ? { payee: true } : r.enFabrication ? { enFabrication: true } : {}) }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[commande]", e);
    return non(500, "La commande n'est pas partie : un souci de notre côté. Réessayez dans une minute, votre dessin est gardé.");
  }
}
