import { mentionAbonnement } from "@/lib/mention-abonnement";
import { objetProduit, type Product } from "@/lib/commande-config";
import { sansQrAuDos } from "@/lib/nfc-catalog";

/**
 * « Comment il est fait » : les textes du nouveau configurateur, écrits dans la page par le serveur (Google les lit sans JavaScript)
 * et relus par la page (creer/fabrication.js) quand un choix change ce qui est vrai : surface lisse, puce lumineuse, une seule couleur.
 * Aucune base, aucun React. Chaque chiffre vient du moteur 3DLAB (atelier/produits/cartes_nfc.py) : relief 0,4 mm sur les cartes, 0,6 mm
 * sur les autres objets ; peigne 1,4 mm ; règle 7 cm ; jauge 3 à 10 mm ; dénudeur 1,5 à 6 mm² ; présentoir penché de 12 degrés ; pile de 8 mm.
 */
export type Etape = { id: "relief" | "outil" | "socle" | "cartes" | "coeur" | "lumiere" | "faces" | "dos" | "geste" | "pack"; titre: string; texte: string; cachee?: boolean };
/** Ce que le client a choisi et qui change une phrase. Vide : la configuration de départ du produit. */
export type Choix = { lisse?: boolean; unicolore?: boolean; lumiere?: boolean; braille?: boolean; nomAuDos?: boolean; nomGrave?: boolean; sansNom?: boolean };
export type ProduitDecrit = Pick<Product, "category" | "with_nfc" | "couleurs_max" | "surface_imposee" | "pack_contents"> & Partial<Pick<Product, "bi_tag" | "outil" | "option_led" | "sans_abonnement" | "contact_mois" | "contact_abonnement">>;

const OUTIL: Record<string, [string, string]> = {
  peigne: ["Un vrai peigne.", "Les dents sont faites dans la carte elle-même, sur tout le bord du bas. 1,4 mm chacune, avec 1,4 mm de jour entre deux."],
  regle: ["Une règle sur le bord.", "Sept centimètres, gravés millimètre par millimètre. La graduation est creusée : elle ne s'efface pas comme une encre."],
  jauge: ["Glissez la vis, lisez la taille.", "Six trous, de 3, 4, 5, 6, 8 et 10 mm. Le diamètre est gravé au-dessus de chacun, pour une vis ou un foret."],
  pied: ["Le curseur coulisse.", "Il est imprimé en place, déjà monté sur sa règle : ni vis, ni assemblage. Faites-le glisser contre la pièce et lisez la mesure."],
  denudeur: ["Le bon trou pour chaque fil.", "Quatre calibres : 1,5, 2,5, 4 et 6 mm². Passez le fil, faites deux tours, tirez : la gaine vient, le cuivre reste entier."],
};
const COEUR = "L'impression s'arrête, nous posons la puce bien à plat, puis l'impression reprend et la recouvre.";

/** Les étapes, dans l'ordre où on les découvre en descendant. */
export function textesFabrication(p: ProduitDecrit, c: Choix = {}): Etape[] {
  const o = objetProduit(p as Product), l: Etape[] = [];
  if (!o) return l;
  const met = (id: Etape["id"], titre: string, texte: string, cachee?: boolean) => { l.push({ id, titre, texte, ...(cachee ? { cachee } : {}) }); };
  const lisse = c.lisse ?? p.surface_imposee === "lisse", une = c.unicolore ?? p.couleurs_max <= 1, haut = o === "carte" ? "0,4" : "0,6";

  // 1. la surface
  if (c.sansNom && o === "porte_cle" && !p.bi_tag) met("relief", "La couleur est dans la matière.", "Ni peinture, ni autocollant : la pièce est faite dans cette couleur, d'un bord à l'autre.");   // avec la puce lumineuse, les ondes prennent la place du nom
  else if (lisse) met("relief", "Lisse sous le doigt.", `Votre nom est pris dans l'épaisseur, pas posé dessus. Ni encre, ni autocollant${c.braille ? "." : " : rien ne dépasse."}`);
  else if (c.nomGrave) met("relief", "Gravé dans la matière.", `Votre nom est creusé${c.nomAuDos ? " au dos" : ""}. On le sent sous le doigt, et il ne s'efface pas comme une encre.`);
  else if (o === "porte_cle" && p.bi_tag) met("relief", "Passez le doigt dessus.", "Le symbole et votre phrase dépassent de 0,6 mm. Ce n'est pas une encre : ils font partie de la matière.");
  else if (o === "souvenir") met("relief", "Suivez le dessin du doigt.", "Le dessin et vos mots dépassent de 0,6 mm. Ce n'est pas une image imprimée : c'est une deuxième couleur de matière.");
  else if (o === "porte_cle" && c.nomGrave === undefined) met("relief", "Passez le doigt dessus.", "Votre nom est en relief ou gravé, selon le style choisi. Ce n'est pas une encre : il fait partie de la matière.");   // le serveur ne connaît pas encore le style
  else met("relief", "Passez le doigt dessus.", une ? `Votre nom dépasse de ${haut} mm, dans la même matière et la même couleur : c'est la lumière qui le dessine.`
    : `Votre nom dépasse de ${haut} mm. Ce n'est pas une encre : c'est une deuxième couleur de matière.`);

  // 2. ce que cet objet a de particulier
  if (p.outil && o === "carte" && OUTIL[p.outil]) met("outil", ...OUTIL[p.outil]);
  if (o === "presentoir") met("socle", "La plaque sort de son socle.", "Deux pièces : la plaque glisse dans la fente du socle, sans vis ni colle. Elle se penche de 12 degrés vers l'arrière et tient debout toute seule.");
  if (o === "support") met("cartes", "Vos cartes, prêtes à prendre.", "La fente est inclinée : les cartes s'appuient contre le dossier. L'encoche laisse passer le pouce pour en prendre une.");

  // 3. le cœur
  if (!p.with_nfc) {
    met("coeur", "Pleine, tout simplement.", "Pas de puce ici : une seule pièce, de la matière d'un bord à l'autre. C'est le QR code qui fait le lien.");
    met("dos", "Le QR code est au dos.", "Il est fait dans la carte elle-même : rien à coller, rien qui se décolle. On le vise avec l'appareil photo, on touche le lien qui s'affiche, et votre page s'ouvre.");
  } else {
    if (p.bi_tag) met("coeur", "Deux puces, dos à dos.", "Une par face. Entre les deux, un écran : une fine feuille d'aluminium entre deux feuilles de ferrite. Chaque côté n'ouvre que son lien.");
    else if (p.outil === "aimant") met("coeur", "La puce et les aimants sont dedans.", `${COEUR} Puis viennent quatre aimants, un dans chaque coin : la carte tient toute seule sur un frigo, sans colle.`);
    else if (p.outil === "denudeur") met("coeur", "La puce et la lame sont dedans.", `${COEUR} Puis vient la lame, enfermée elle aussi : elle n'est accessible que dans les trous.`);
    else if (o === "presentoir") met("coeur", "La puce est derrière le symbole.", `${COEUR} Elle reste dans la plaque, juste sous la surface.`);
    else if (o === "support") met("coeur", "La puce est sous la tablette.", `${COEUR} Le téléphone s'approche devant les cartes, juste au-dessus d'elle.`);
    else if (o === "porte_cle") met("coeur", "Une seule pièce, et la puce dedans.", `${COEUR} La boucle pour votre anneau est faite avec le reste : rien n'est collé.`);
    else met("coeur", "La puce est dedans.", `${COEUR} Elle n'est pas collée dessus : elle ne se décolle pas.`);
    if (p.option_led && !p.bi_tag) met("lumiere", "Elle s'allume.", "La petite lumière de la puce éclaire les ondes quand un téléphone s'approche. C'est lui qui l'alimente : pas de pile à changer.", !c.lumiere);

    // 4. le geste
    if (p.bi_tag) met("faces", "Un lien de chaque côté.", "On approche le téléphone d'une face : une notification s'affiche, on la touche, et le premier lien s'ouvre. De l'autre côté, c'est le deuxième.");
    else met("geste", "On approche le téléphone.", `Une notification s'affiche, on la touche, et ${o === "souvenir" ? "votre souvenir s'ouvre" : "ce que vous avez choisi s'ouvre"}. Sans appli à installer, et sans pile.`);
  }

  // 5. le reste du pack, cité tel qu'il est vendu
  const reste = p.category === "pack" ? (p.pack_contents ?? []).slice(1).map((x) => x.libelle ?? "").filter(Boolean) : [];
  if (reste.length) met("pack", "Et le reste du pack.", `Avec elle : ${reste.length > 1 ? `${reste.slice(0, -1).join(", ")} et ${reste.at(-1)}` : reste[0]}. Votre nom et vos couleurs y sont repris : vous ne dessinez qu'une fois.`);
  return l;
}

/** Trois ou quatre questions propres à l'objet ; la réponse sur l'abonnement vient toujours de mention-abonnement.ts. */
export function questionsFabrication(p: ProduitDecrit): [string, string][] {
  const o = objetProduit(p as Product), q: [string, string][] = [];
  if (!o) return q;
  if (p.with_nfc) q.push(["Quels téléphones fonctionnent ?", `Presque tous. Les iPhone depuis le XS (2018) lisent la puce tout seuls, écran allumé. Sur Android, il suffit que le NFC soit activé dans les réglages, ce qui est souvent déjà le cas.${o === "porte_cle" || o === "support" || sansQrAuDos(p.outil) ? "" : " Pour les autres, un QR code de secours peut être ajouté."}`]);
  else q.push(["Faut-il une application pour lire le QR code ?", "Non. L'appareil photo du téléphone suffit : on vise le code, on touche le lien qui s'affiche."]);
  if (p.outil === "aimant") q.push(["Les aimants gênent-ils la puce ?", "Non : ils sont dans les coins, et la puce est au milieu. Mais une plaque de métal juste derrière empêche la lecture : décollez la carte du frigo pour la scanner."]);
  else if (p.outil === "denudeur") q.push(["La lame est-elle dangereuse ?", "Elle est enfermée dans la carte et n'est accessible que dans les trous. Gardez tout de même la carte hors de portée des enfants."]);
  else if (p.outil === "pied") q.push(["Le curseur est dur au début, est-ce normal ?", "Oui. Il est imprimé en place : faites-le coulisser une première fois d'un bout à l'autre pour le libérer."]);
  else if (p.bi_tag) q.push(["Les deux liens peuvent-ils se mélanger ?", "Non. L'écran placé entre les deux puces les sépare : chaque face n'ouvre que le sien."]);
  else if (o === "presentoir") q.push(["Tient-il bien debout ?", "Oui. Le socle est dessiné assez profond pour que la plaque, penchée vers l'arrière, reste stable sur un comptoir."]);
  else if (o === "support") q.push(["Combien de cartes contient-il ?", "La fente accueille une pile de 8 mm, soit une vingtaine de cartes de visite en carton épais."]);
  else if (o === "souvenir") q.push(["Que devient ma chanson ou ma vidéo ?", "Elle reste chez le service que vous choisissez : si elle y est supprimée, elle ne s'ouvre plus. Le lien, lui, se change dans votre espace client."]);
  else if (p.with_nfc) q.push(["La puce peut-elle se décoller ?", "Non. Elle est enfermée dans la matière pendant l'impression, pas collée dessus. Elle n'a ni pile ni batterie."]);
  const m = mentionAbonnement({ category: p.category, sansAbonnement: p.sans_abonnement, contactMoisInclus: p.contact_mois, contactAbonnementCents: p.contact_abonnement });
  if (m) q.push(["Y a-t-il un abonnement ?", m.sans ? `${m.texte}.` : `${m.texte}. ${m.precision}`]);
  q.push(["Et si quelque chose ne va pas ?", "Satisfait ou refait : envoyez-nous une photo, et nous refaisons la pièce ou nous la remboursons. Et vous voyez la photo avant la fabrication."]);
  return q;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[x]!);
/** Espaces insécables : avant : ? ! et entre un nombre et son unité. Sert au serveur et à la page. */
export const lier = (s: string) => s.replace(/ ([:!?;])/g, "\u00a0$1").replace(/(\d) (mm|cm|€)/g, "$1\u00a0$2");
/** Le bloc écrit dans creer.html à la place de [[creer_fabrication]]. Vide pour un produit sans dessin. */
export function htmlFabrication(p: ProduitDecrit): string {
  const l = textesFabrication(p), t = (s: string) => esc(lier(s));
  if (!l.length) return "";
  return `<h2 class="fab-titre" tabindex="-1">Comment il est fait</h2>`
    + l.map((e) => `<section class="fab-pas" data-pas="${e.id}"${e.cachee ? " hidden" : ""}><div><h3>${t(e.titre)}</h3><p>${t(e.texte)}</p></div></section>`).join("")
    + `<div class="fab-faq"><h3>On nous demande souvent</h3>${questionsFabrication(p).map(([q, r]) => `<details class="q"><summary>${t(q)}</summary><p>${t(r)}</p></details>`).join("")}<p class="fab-retour"><a class="bout" href="#ecran">Revenir à mes choix</a></p></div>`;
}
