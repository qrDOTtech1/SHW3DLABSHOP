// L'état unique du configurateur : le dessin (un NfcConfig, l'objet même qui part au serveur), la commande, l'historique et la sauvegarde. Sans DOM.
import { FICHES, defaultConfig, MODELES, SOUVENIRS, VARIANTES, PASTILLES, LIEN_MANQUANT, LIEN_SOUVENIR, QR_TROP_PETIT, PAYS_DEFAUT, nfcConfigSchema, profilSchema, applyModele, applyVariante, cleSouvenir, configPour, objetProduit,
  carteVersCommande, METIER_VERS_MODELE, COULEUR_COURTE, legibilite, lignesImprimees, nomExemple, modelesDe, couleurParId, supplement, paliers, prixUnitaire, prochainPalier, applyOffers, formaterAdresse, validerManuelle, profilEffectif, dims } from "./catalogue.js";

export const CLE = "shw-creer", CLE_LOGO = "shw-creer-images", CLE_FINIS = "shw-creer-finis", LIEN_VIDE = "https://shw3d.pro", LIEN_EXEMPLE = "https://shw3d.pro/r/exemple";
/** Dessin montré avant que la personne ait choisi son métier : équilibré avec un nom et un numéro seuls, sans dessin ni supplément. Les 13 modèles ont été
 *  comparés avec le moteur : « commerce » centre le texte sous un bandeau (les autres laissent un vide ou poussent un nom long sur le décor). Pack
 *  avec un porte-clé : « commerce » y laisserait une face vide ; « architecte » garde le nom devant sur les trois objets. Porte-clé seul : voir formeDepart. */
const DEPART = { carte: ["commerce", "creme", "bordeaux"], pack: ["architecte", "creme", "bordeaux"], porte_cle: ["immobilier", "creme", "bordeaux"], support: ["commerce", "creme", "bordeaux"], presentoir: ["photo", "creme", "bordeaux"], souvenir: ["souvenir_chanson"] };
const NOM_DEPART = "Camille Martin";                                     // avant tout choix : ni boutique ni métier inventés sur l'exemple
/** Mots proposés sous le nom quand un métier est choisi : écrits seulement si la personne les touche, dans des formes qui conviennent à tout le monde. */
export const MOTS_METIER = { avocat: ["Cabinet d'avocat", "Étude notariale"], immobilier: ["Agence immobilière", "Conseil immobilier"], mecanique: ["Mécanique auto", "Entretien, réparation"], coiffure: ["Salon de coiffure", "Coiffure et barbe", "Institut de beauté"],
  restaurant: ["Restaurant", "Traiteur"], btp: ["Électricité", "Plomberie, chauffage", "Maçonnerie", "Peinture", "Menuiserie"], sante: ["Cabinet de kinésithérapie", "Cabinet infirmier", "Bien-être"], photo: ["Photographie", "Photo et vidéo"], coach: ["Coaching sportif", "Salle de sport"],
  tech: ["Informatique", "Sites internet", "Conseil"], fleuriste: ["Fleurs et plantes", "Jardins et paysages"], architecte: ["Architecture", "Décoration d'intérieur"], commerce: ["Boutique", "Mode et cadeaux"] };
const copie = (x) => (x === undefined ? x : JSON.parse(JSON.stringify(x))), LIGNES = ["nom", "ligne2", "ligne3"];
export const lienOk = (v) => /^https?:\/\/[^\s.]+\.\S{2,}$/i.test(v || "");
/** « monsite.fr », « @moncompte » ou « 06… » collés tels quels deviennent une adresse complète : personne n'a à taper https://. */
export function normaliserLien(v, instagram = false) {
  v = (v || "").trim(); if (!v || /^https?:\/\//i.test(v)) return v;
  if (v[0] === "@" || (instagram && /^[\w.]{2,30}$/.test(v) && !/\.(com|fr|net|org|eu|io|pro|shop)$/i.test(v))) return "https://instagram.com/" + v.replace(/^@/, "");
  return /^[^\s@]+\.[a-z]{2,}(\S*)$/i.test(v) ? "https://" + v : v;
}
/** Un texte fait seulement de petits dessins (🔥) ne laisserait rien sur l'objet. */
const imprimable = (v) => /[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{N}&@!?+#]/u.test(v), nu = (v) => v.replace(/[\s.()-]/g, ""), EXEMPLES = new Set(Object.values(MODELES).map((m) => nu(m.exemple.ligne3)).filter((v) => /^\d{10}$/.test(v))), fauxNumero = (v) => EXEMPLES.has(nu(v)) || /^(?:(?:\+|00)33|0)?\d?0{8}$/.test(nu(v)), estSite = (v) => /^(?:https?:\/\/)?[^\s@]+\.[a-z]{2,}(?:\/\S*)?$/i.test((v || "").trim());
const uuid = () => { if (globalThis.crypto?.randomUUID) return crypto.randomUUID(); const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128; return [...b].map((x, i) => ([4, 6, 8, 10].includes(i) ? "-" : "") + x.toString(16).padStart(2, "0")).join(""); };
const SCAN = ["contact", "lien", "lienVerso", "noms"];                    // dans le même objet que le dessin, mais jamais touchés par « Annuler » du dessin
const estTel = (v) => /^[+\d][\d .\-()]{7,}$/.test((v || "").trim());

const ETROITES = ["bebas", "impact", "bangers", "lobster", "chewy", "gabriola"], nomTropLong = (c) => legibilite(c).some((p) => p.startsWith("Le nom est trop long"));
/** Un style ou une forme ne doit jamais refuser un nom déjà écrit : si la personne n'a pas choisi d'écriture, on en prend une plus étroite. */
export const adapter = (c, choisi) => { if (!choisi.police && nomTropLong(c)) { const k = ETROITES.find((x) => x !== c.police && !nomTropLong({ ...c, police: x })); if (k) c.police = k; } return c; };
/** Porte-clé sans dessin : les formes allongées gardent la place du dessin à gauche et poussent le nom contre le bord. La médaille le centre ; un nom long remplit la capsule. */
const formeDepart = (c) => (nomTropLong({ ...c, forme: "medaille" }) ? "capsule" : "medaille");
export function creerEtat({ donnees, params = new URLSearchParams(), stock = null, stockSession = null }) {
  const P = donnees.produit, objet = objetProduit(P), abonnes = new Set(), lire = (s, k) => { try { return JSON.parse(s?.getItem(k) || "null"); } catch { return null; } };
  const E = { P, donnees, objet, cfg: null, saisi: {}, choisi: {}, perso: "", qte: 1, addons: [], livraison: "ship", client: { nom: "", email: "", tel: null }, promo: "", notes: "",
    adresse: { manuel: false, q: "", choix: null, complement: "", m: { rue: "", cp: "", ville: "", pays: PAYS_DEFAUT } }, images: {}, repris: false, montrer: new Set(), essai: uuid(), ancien: null };
  const estOutil = Boolean(P.outil && objet === "carte"), modeleOutil = estOutil ? `outil_${P.outil}` : null, souvenir = objet === "souvenir", presentoir = objet === "presentoir";
  E.modeleOutil = modeleOutil;
  /** Sur ces trois cartes-outils, la bande du style « commerce » passe sur le nom, de la même couleur : il disparaît (moteur, 19/12). À rouvrir avec le moteur corrigé. */
  E.stylePossible = (k) => !(k === "commerce" && estOutil && ["denudeur", "jauge", "pied"].includes(P.outil));

  /** Ce que le produit impose, quel que soit le modèle choisi (configPour remettrait le modèle d'origine d'une carte-outil). */
  const regles = (c) => ({ ...configPour(P, { ...c, modele: modeleOutil ?? c.modele }), modele: c.modele });
  function neuf(modele) {
    const [m, f, a] = DEPART[P.pack_contents?.some((x) => x.objet === "porte_cle") ? "pack" : objet], c = configPour(P, null, modele ?? m);
    if (!modele && f && !estOutil) return { ...c, fond: f, accent: a };
    return !modele && supplement(c) ? { ...c, accent: "creme" } : c;                   // au départ, le prix affiché est celui annoncé
  }
  E.nomExemple = () => (!E.choisi.modele && !estOutil && (objet === "carte" || objet === "support") ? NOM_DEPART : nomExemple(objet, E.cfg.modele));
  /** Les textes imprimés découlent de ce qui est écrit : dès que le nom est là, plus aucun texte d'exemple ne reste sur l'objet. */
  function textes() {
    const c = E.cfg; if (!c) return; const s = E.saisi, ex = MODELES[c.modele].exemple, commence = LIGNES.some((k) => (s[k] ?? "").trim()), vierge = !E.choisi.modele && !souvenir && !estOutil;
    c.nom = (s.nom ?? "").trim() || E.nomExemple();
    if (!E.choisi.dessin && !E.choisi.modele && !souvenir) c.picto = estOutil && !commence ? neuf().picto : "aucun";   // sans métier choisi, un dessin de métier mentirait
    if (objet === "porte_cle" && !c.biTag && !E.choisi.modele && !E.choisi.forme) c.forme = formeDepart({ ...c, police: defaultConfig(objet, c.modele).police });
    if (!E.choisi.police && !souvenir) { c.police = defaultConfig(objet, c.modele).police; adapter(c, E.choisi); }      // l'écriture du style, plus étroite si le nom le demande ; elle revient si le nom raccourcit
    if (presentoir) { c.ligne2 = s.ligne2 !== undefined ? s.ligne2.trim() : VARIANTES[c.variante].phrase; c.ligne3 = ""; return; }
    c.ligne2 = s.ligne2 !== undefined ? s.ligne2.trim() : !commence && !vierge ? ex.ligne2 : "";                                 // un métier choisi donne le style, jamais un texte
    c.ligne3 = s.ligne3 !== undefined ? s.ligne3.trim() : commence ? "" : ex.ligne3;
  }

  /* ---------- annuler, rétablir ---------- */
  // une pile par étape : annuler une couleur ne doit jamais effacer la page de contact ou l'adresse remplies ensuite
  const garde = (c, k) => Object.fromEntries(Object.entries(c ?? {}).filter(([x]) => SCAN.includes(x) === k)), pris = (...l) => Object.fromEntries(l.map((k) => [k, E[k]]));
  const ETAPE = { dessin: [() => ({ cfg: E.cfg && garde(E.cfg, false), ...pris("saisi", "choisi", "perso") }), (x) => { if (E.cfg) x.cfg = { ...garde(E.cfg, true), ...x.cfg }; Object.assign(E, x); }, "dessin"],
    photos: [() => ({ scan: garde(E.cfg, true), ...pris("qte", "addons") }), ({ scan, ...x }) => { if (E.cfg) Object.assign(E.cfg, scan); Object.assign(E, x); }, "scan"], livraison: [() => pris("livraison", "client", "adresse", "promo", "notes"), (x) => Object.assign(E, x), "commande"] };
  const piles = Object.fromEntries(Object.keys(ETAPE).map((k) => [k, { passe: [], futur: [], cle: "", quand: 0 }])), photo = (d = "dessin") => copie(ETAPE[d][0]());
  function noter(d, cle) { const p = piles[d], t = Date.now(); if (cle !== p.cle || t - p.quand > 1200) { p.passe.push(photo(d)); if (p.passe.length > 80) p.passe.shift(); } p.cle = cle; p.quand = t; p.futur.length = 0; }
  E.modifier = (cle, f) => { noter("dessin", cle); f(E.cfg); textes(); dire("dessin"); };
  E.peutAnnuler = (d = "dessin") => piles[d].passe.length > 0; E.peutRetablir = (d = "dessin") => piles[d].futur.length > 0;
  const sens = (de, vers) => (d = "dessin") => { const p = piles[d]; if (!p[de].length) return; p[vers].push(photo(d)); ETAPE[d][1](copie(p[de].pop())); p.cle = ""; dire(ETAPE[d][2]); };
  E.annuler = sens("passe", "futur"); E.retablir = sens("futur", "passe");

  /* ---------- les gestes du client ---------- */
  E.ecrire = (champ, v) => E.modifier("t-" + champ, () => { E.saisi[champ] = v; });
  E.valeur = (champ) => E.saisi[champ] ?? (champ === "ligne2" && presentoir ? E.cfg.ligne2 : "");
  /** Mots à proposer sous le nom pour le métier choisi ; seulement ceux qui tiennent. */
  E.mots = (k = E.cfg.modele) => (presentoir || souvenir || !E.choisi.modele || lignesImprimees(E.cfg) < 2 ? [] : (MOTS_METIER[k] ?? []).filter((m) => !legibilite({ ...E.cfg, ligne2: m }).some((p) => p.startsWith("La ligne 2"))));
  E.mettre = (k, v) => E.modifier("r-" + k, (c) => { c[k] = v; if (k === "lumiere" && v === "fine") c.fond = "blanc"; if (k === "forme" || k === "format" || k === "plaque") { if (k === "forme") E.choisi.forme = true; adapter(c, E.choisi); } if (k === "picto") E.choisi.dessin = true; if (k === "fond" || k === "accent") E.choisi.couleurs = true; });
  E.teintes = (f, a) => E.modifier("teintes", (c) => { c.fond = f; if (a) c.accent = a; E.choisi.couleurs = true; });
  E.modele = (k) => E.modifier("modele", () => { const avant = E.cfg; E.cfg = applyModele(avant, k);
    // une écriture, un dessin ou des couleurs choisis exprès restent : seul le style change
    if (E.choisi.couleurs || k === avant.modele) { E.cfg.fond = avant.fond; E.cfg.accent = avant.accent; } if (E.choisi.dessin) E.cfg.picto = avant.picto; if (E.choisi.police) E.cfg.police = avant.police; if (E.choisi.forme) E.cfg.forme = avant.forme; E.choisi.modele = k !== modeleOutil; textes(); adapter(E.cfg, E.choisi); });
  E.variante = (k) => E.modifier("variante", () => { E.cfg = applyVariante(E.cfg, k); if (E.saisi.ligne2 !== undefined && Object.values(VARIANTES).some((v) => v.phrase === E.saisi.ligne2.trim())) delete E.saisi.ligne2; });
  E.contact = (k, v) => { noter("photos", "p-" + k); E.cfg.contact.profil[k] = v; if (v === undefined) delete E.cfg.contact.profil[k]; dire("scan"); };
  E.scan = (o, muet) => { const { mode, ...r } = o; if (!muet) noter("photos", Object.keys(o).join()); Object.assign(E.cfg, r); if (mode) E.cfg.contact.mode = mode; dire("scan"); };
  /** Ouvrir sa page de contact la préremplit avec la carte : rien n'est demandé deux fois. */
  E.preparerContact = () => { const p = E.cfg.contact.profil, e = profilEffectif(E.cfg); if (!(E.saisi.nom ?? "").trim()) return; for (const k of ["nom", "metier", "telephone"]) if (!p[k]) p[k] = e[k]; dire("scan"); };
  E.changer = (o) => { const k = Object.keys(o); noter(k.some((x) => x === "qte" || x === "addons") ? "photos" : "livraison", k.join() + Object.keys(o.client ?? {}).filter((x) => o.client[x] !== E.client[x])); Object.assign(E, o); dire("commande"); };

  /* ---------- prix : même calcul que le serveur, qui le refait toujours ---------- */
  E.prix = () => {
    const tiers = paliers(P.price_tiers), base = prixUnitaire(P.price_cents, tiers, E.qte), supp = E.cfg ? supplement(E.cfg) : 0, opt = P.addons.filter((a) => E.addons.includes(a.id)).reduce((s, a) => s + a.price_cents, 0);
    const unit = base + supp + opt, brut = unit * E.qte, off = applyOffers(donnees.offres || [], P.id, E.qte, brut, unit);
    return { base, supp, opt, unit, brut, off, total: brut - off.discountCents, palier: prochainPalier(tiers, E.qte, P.price_cents), avant: P.price_cents };
  };

  /* ---------- ce qui empêche de continuer, en mots simples ---------- */
  E.problemes = () => {
    const c = E.cfg, l = []; if (!c) return l; const nomObjet = { porte_cle: "ce porte-clé", presentoir: "le présentoir", support: "le support" }[objet] ?? "la carte";
    const ajoute = (champ, texte, remede, bref) => l.push({ champ, texte, remede, bref });
    for (const k of LIGNES) { const v = (E.saisi[k] ?? "").trim(); if (!v || (k === "ligne3" && presentoir)) continue;
      if (!imprimable(v)) ajoute(k, k === "nom" ? "Ce nom ne contient aucun signe que nous pouvons imprimer. Écrivez-le avec des lettres." : "Ce texte ne contient aucun signe que nous pouvons imprimer. Écrivez des lettres, ou laissez la ligne vide.");
      else if (fauxNumero(v)) ajoute(k, "Ce numéro est un exemple. Écrivez votre numéro, ou laissez la ligne vide."); }
    for (const p of legibilite({ ...c, noms: E.noms(), lien: normaliserLien(c.lien), lienVerso: normaliserLien(c.lienVerso) })) {
      const s = souvenir ? SOUVENIRS[cleSouvenir(c.modele)].champs.findIndex((x) => p.startsWith(x + " :")) : -1;
      if (s >= 0) ajoute(LIGNES[s], ...bonAnniversaire(LIGNES[s]) ?? [`Ce texte est trop long${enTrop(LIGNES[s]) || "."} Essayez avec moins de mots.`]);
      else if (p.startsWith("Le nom est trop long")) ajoute("nom", presentoir || c.nom.split(/\s+/).length < 2 ? `Ce nom est trop long pour ${nomObjet}${enTrop("nom") || ". Raccourcissez-le un peu."}` : `Ce nom est trop long pour ${nomObjet}${enTrop("nom") || "."} Essayez par exemple sans le prénom.`, etroite());
      else if (p.startsWith("Nom trop long")) ajoute("noms", `Trop long pour la carte : ${p.split(" : ")[1].replace(/\.$/, "")}. Essayez sans le prénom.`);
      else if (p.startsWith("La ligne 2")) ajoute("ligne2", `Ce texte est trop long${enTrop("ligne2") || "."} Gardez l'essentiel.`, etroite());
      else if (p.startsWith("La ligne 3")) ajoute("ligne3", ...siteTropLong(c));
      else if (p.startsWith("Puce trop grande")) ajoute("pastille", "Cette puce est trop grande pour cette forme.", { texte: "Prendre une puce plus petite", faire: () => { const { w, h } = dims(c); E.mettre("pastille", Object.keys(PASTILLES).find((k) => k !== "led" && PASTILLES[k].taille + 6 <= Math.min(w, h)) ?? "rond12"); } });
      else if (p.startsWith("La lueur")) ajoute("couleurs", "La lumière ne traverse que les couleurs claires.", { texte: "Prendre une carte blanche", faire: () => E.mettre("fond", "blanc") }, "La lumière demande une couleur claire.");
      else if (p === LIEN_MANQUANT || p === LIEN_SOUVENIR) ajoute("lien", souvenir ? "Collez le lien de votre chanson, vidéo ou album photo." : "Collez le lien à ouvrir, par exemple votre page d'avis Google.");
      else if (p === QR_TROP_PETIT) ajoute("qr", "Cet objet est trop petit pour un QR code lisible.");
      else if (p.startsWith("Ces deux couleurs")) ajoute("couleurs", "Ces deux couleurs se ressemblent trop : le QR code serait illisible. Prenez-en une plus claire ou plus foncée.", undefined, "Couleurs trop proches : changez-en une.");
      else if (p.includes("face verso")) ajoute("lienVerso", "Collez le lien de la deuxième face, par exemple votre page d'avis Google.");
      else ajoute("", p.replace(/police/g, "écriture"));
    }
    if (objet !== "souvenir" && c.contact.mode === "lien" && !l.some((x) => x.champ === "lien") && (!lienOk(normaliserLien(c.lien)) || c.lien === LIEN_VIDE)) ajoute("lien", "Collez le lien à ouvrir, par exemple l'adresse de votre site.");
    for (const [k, v] of [["lien", objet === "souvenir" || c.contact.mode === "lien" ? c.lien : ""], ["lienVerso", c.biTag ? c.lienVerso : ""]]) if (normaliserLien(v).length > 300 && !l.some((x) => x.champ === k)) ajoute(k, "Ce lien est trop long : 300 signes au plus. Utilisez le bouton « Partager » du site : il donne souvent un lien plus court.");
    if (c.contact.mode === "carte" && fauxNumero(c.contact.profil.telephone || "")) ajoute("p-telephone", "Ce numéro est un exemple. Écrivez votre numéro, ou laissez la ligne vide.");
    if (c.contact.mode === "carte") for (const i of profilSchema.safeParse(profilPropre()).error?.issues ?? []) ajoute("p-" + i.path[0], i.path[0] === "email" ? "Cette adresse email semble incomplète. Exemple : nom@exemple.fr" : "Cette adresse internet semble incomplète. Exemple : www.monsite.fr");
    return l;
  };
  /** De combien raccourcir : « trop long » seul laisse tâtonner. */
  function enTrop(champ) {
    const c = E.cfg, regle = souvenir ? SOUVENIRS[cleSouvenir(c.modele)].champs[LIGNES.indexOf(champ)] + " :" : { nom: "Le nom est trop long", ligne2: "La ligne 2", ligne3: "La ligne 3" }[champ]; let t = c[champ];
    if (champ === "nom" && c.modele === "souvenir_mariage") t = t.split(/\s+(?:&|et|\+)\s+/).reduce((a, b) => (b.length > a.length ? b : a), "");   // deux prénoms, deux lignes : c'est le plus long qui déborde
    let n = t.length;
    while (n > 1 && legibilite({ ...c, [champ]: t.slice(0, n).trim() }).some((p) => p.startsWith(regle))) n--;
    const x = t.length - n; return n > 3 && x > 0 ? (x === 1 ? " : enlevez une lettre." : ` : enlevez environ ${x} lettres.`) : "";
  }
  /** Le titre le plus demandé ne tient sur aucun souvenir ; sa version courte, si. */
  function bonAnniversaire(k) {
    const v = E.cfg[k], n = v.replace(/joyeux(\s+)anniversaire/i, (x) => (x === x.toUpperCase() ? "BON ANNIVERSAIRE" : "Bon anniversaire")), regle = SOUVENIRS[cleSouvenir(E.cfg.modele)].champs[LIGNES.indexOf(k)] + " :";
    return n !== v && !legibilite({ ...E.cfg, [k]: n }).some((p) => p.startsWith(regle)) ? ["« Joyeux anniversaire » est trop long pour cette carte. « Bon anniversaire » tient.", { texte: "Écrire : " + n, faire: () => E.ecrire(k, n) }] : null;
  }
  /** Un site seul ne se raccourcit pas comme une phrase : sans « www. », ou le numéro à la place. */
  function siteTropLong(c) {
    const t = c.ligne3, trop = (v) => legibilite({ ...c, ligne3: v }).some((p) => p.startsWith("La ligne 3")); if (!estSite(t)) return [`Ce texte est trop long${enTrop("ligne3") || "."} Gardez seulement le numéro, ou l'adresse du site.`, etroite()];
    const nu = t.replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/$/, ""); if (nu !== t && !trop(nu)) return ["Cette adresse de site est trop longue pour " + (objet === "support" ? "le support" : "la carte") + ". Elle tient sans « www. ».", { texte: "Écrire " + nu, faire: () => E.ecrire("ligne3", nu) }];
    return [`Cette adresse de site est trop longue : elle ne tiendra pas en entier. Mettez plutôt votre numéro${P.with_nfc ? " : votre site peut s'ouvrir tout seul quand on approche un téléphone" : ""}.`, etroite()];
  }
  /** Une écriture plus étroite qui fait rentrer le texte, proposée en un toucher. */
  function etroite() {
    const trop = (c) => legibilite(c).some((p) => /trop long/.test(p)), k = ETROITES.find((x) => x !== E.cfg.police && !trop({ ...E.cfg, police: x }));
    return k && { texte: "Prendre une écriture plus étroite", faire: () => E.modifier("police", (c) => { c.police = k; E.choisi.police = true; }) };
  }
  /** Ce qui manque pour le dessin seul, puis pour le scan, puis pour la commande. */
  E.manque = (quoi) => {
    if (quoi === "dessin") { if (!objet) return E.perso.trim() ? [] : [{ champ: "perso", texte: "Dites-nous en quelques mots ce que vous voulez." }];
      return [...((E.saisi.nom ?? "").trim() ? [] : [{ champ: "nom", texte: souvenir ? `${SOUVENIRS[cleSouvenir(E.cfg.modele)].champs[0]} : écrivez-le pour continuer.` : presentoir ? "Écrivez le nom de votre établissement pour continuer." : "Écrivez votre nom pour continuer. C'est la seule chose obligatoire." }]), ...E.problemes().filter((p) => !/^(lien|lienVerso|noms|p-)/.test(p.champ))]; }
    if (quoi === "scan") return objet ? E.problemes().filter((p) => /^(lien|lienVerso|noms|p-)/.test(p.champ)) : [];
    if (quoi === "adresse") { if (E.livraison !== "ship") return []; const a = E.adresse; if (a.manuel) { const p = validerManuelle(a.m); return p ? [{ champ: /postal/.test(p) ? "cp" : /ville/.test(p) ? "ville" : /pays/.test(p) ? "pays" : "rue", texte: p }] : []; }
      return a.choix ? [] : [{ champ: "adresse", texte: "Écrivez votre adresse, puis touchez la bonne dans la liste. Vous pouvez aussi la remplir à la main." }]; }
    const c = E.client, l = []; if (!/^\S+@\S+\.\S{2,}$/.test(c.email.trim())) l.push({ champ: "email", texte: c.email.trim() ? "Cette adresse email semble incomplète. Exemple : nom@exemple.fr" : "Écrivez votre adresse email : nous y envoyons la photo et le suivi." });
    if (nomClient().length < 2) l.push({ champ: "client-nom", texte: "Écrivez le nom à mettre sur le colis." }); return l;
  };
  /** Le nom et le numéro déjà écrits sur la carte servent aussi pour la livraison, tant qu'on ne les change pas. */
  const nomClient = () => (E.client.nom || (souvenir ? "" : (E.saisi.nom ?? ""))).trim(), telClient = () => (E.client.tel ?? (estTel(E.saisi.ligne3) ? E.saisi.ligne3 : E.cfg?.contact.profil.telephone || "")).trim();
  E.nomClient = nomClient; E.telClient = telClient;

  /* ---------- ce qui part au serveur ---------- */
  /** Noms d'équipe réellement envoyés : avec un seul exemplaire, c'est « Votre nom » qui s'imprime, jamais un nom resté en mémoire. */
  E.noms = () => (P.noms_multiples && E.qte > 1 && E.cfg ? E.cfg.noms.map((x) => x.trim()).filter(Boolean).slice(0, E.qte) : []);
  function profilPropre(sansFautes) { const p = copie(E.cfg.contact.profil); for (const k of ["site", "avis", "rdv"]) p[k] = normaliserLien(p[k]);
    if (sansFautes) for (const i of profilSchema.safeParse(p).error?.issues ?? []) p[i.path[0]] = "";      // champs que la personne ne voit plus : une faute y serait refusée au paiement
    return p; }
  E.config = () => { if (!E.cfg) return undefined; const c = regles(copie(E.cfg));
    return { ...c, lien: c.contact.mode === "lien" ? normaliserLien(c.lien, c.variante === "instagram" && presentoir) : c.lien || LIEN_VIDE, lienVerso: normaliserLien(c.lienVerso), noms: E.noms(), contact: { ...c.contact, profil: profilPropre(c.contact.mode === "lien") } }; };
  /** Réglages de la photo : même objet, mais un lien d'exemple (le vrai lien court n'existe qu'à la commande) et le premier nom. */
  E.configPhoto = () => ({ ...E.config(), lien: LIEN_EXEMPLE, lienVerso: E.cfg.biTag ? LIEN_EXEMPLE : "", noms: [], contact: { mode: "carte", profil: profilSchema.parse({}) } });
  E.adresseLivraison = () => { if (E.livraison !== "ship") return null; const a = E.adresse; return a.manuel ? { mode: "manuel", ...a.m, complement: a.complement, lat: null, lon: null } : a.choix ? { ...a.choix, complement: a.complement } : null; };
  /** Clé d'essai : le serveur retrouve la commande pas encore payée au lieu d'en créer une autre. Une commande finie en reçoit une neuve, même si un autre onglet l'a finie. */
  E.nouvelEssai = () => { const l = lire(stock, CLE_FINIS) ?? []; try { stock?.setItem(CLE_FINIS, JSON.stringify([...l, E.essai].slice(-20))); } catch { /* stockage refusé */ } E.essai = uuid(); sale = true; E.garder(); };
  E.commande = () => { const a = E.adresseLivraison(); if ((lire(stock, CLE_FINIS) ?? []).includes(E.essai)) { E.essai = uuid(); sale = true; E.garder(); } return { essai: E.essai, ecrits: E.cfg ? LIGNES.filter((k) => (E.saisi[k] ?? "").trim() || (k === "ligne2" && presentoir)) : [], service_id: P.id, quantity: E.qte, addon_ids: E.addons.filter((i) => P.addons.some((a) => a.id === i)), customer_name: nomClient(), customer_email: E.client.email.trim(), customer_phone: telClient().slice(0, 30),
    personalization: objet ? "" : E.perso.trim().slice(0, 500), config: E.config(), delivery_method: E.livraison, shipping_address: a ? formaterAdresse(a) : "", adresse: a ?? undefined, notes: E.notes.trim(), promo_code: E.promo.trim() }; };

  /* ---------- sauvegarde automatique ---------- */
  let minuteur = 0, sale = false;
  E.garder = () => { if (!sale || !stock) return; clearTimeout(minuteur); sale = false;
    const a = lire(stock, CLE) ?? {}; try {
      stock.setItem(CLE, JSON.stringify({ v: 1, t: Date.now(), dernier: P.code ?? P.id, dessins: { ...a.dessins, [P.code ?? P.id]: { objet, cfg: E.cfg, saisi: E.saisi, choisi: E.choisi, perso: E.perso, qte: E.qte, addons: E.addons, essai: E.essai, ancien: E.ancien } },
        livraison: E.livraison, client: E.client, adresse: E.adresse, promo: E.promo, notes: E.notes }));
    } catch { /* stockage refusé ou plein : la page continue sans */ } };
  function dire(quoi) { sale = true; clearTimeout(minuteur); minuteur = setTimeout(E.garder, 250); abonnes.forEach((f) => f(quoi)); }
  E.abonner = (f) => { abonnes.add(f); return () => abonnes.delete(f); }; E.dire = dire;
  E.garderImage = (id, x) => { if (id) E.images[id] = x; if (stock) try { const utiles = [E.cfg?.logoId, E.cfg?.contact.profil.photoId, E.cfg?.contact.profil.couvertureId, id], g = {}; for (const k of utiles) if (k && E.images[k]?.url?.startsWith("data:")) g[k] = { url: E.images[k].url, nom: E.images[k].nom }; stock.setItem(CLE_LOGO, JSON.stringify(g)); } catch { /* trop lourd : l'image est déjà chez nous, seul l'aperçu manquera */ } };
  /** Repartir de zéro garde l'ancien dessin sur l'appareil : on peut le reprendre, même demain. */
  E.reprendreAncien = () => { if (!E.ancien) return; noter("dessin", "ancien"); ETAPE.dessin[1](copie(E.ancien)); E.ancien = null; textes(); dire("dessin"); };
  E.recommencer = () => { noter("dessin", "zero"); E.ancien = photo(); E.saisi = {}; E.choisi = {}; E.perso = ""; if (objet) { E.cfg = neuf(); E.fiche?.(); textes(); } E.repris = false; dire("dessin"); };

  /* ---------- au départ : ce qui est gardé, puis ce que demande l'adresse ---------- */
  let garderVite = false; const g = lire(stock, CLE), memo = g?.dessins?.[P.code ?? P.id];
  if (g && g.v === 1) { if (g.livraison === "pickup") E.livraison = "pickup"; for (const k of ["promo", "notes"]) if (typeof g[k] === "string") E[k] = g[k];
    for (const k of ["nom", "email", "tel"]) if (typeof g.client?.[k] === "string") E.client[k] = g.client[k]; if (g.adresse?.m) E.adresse = { ...E.adresse, ...g.adresse, m: { ...E.adresse.m, ...g.adresse.m } }; Object.assign(E.images, lire(stock, CLE_LOGO)); }
  if (/^[0-9a-f-]{36}$/.test(memo?.essai ?? "")) E.essai = memo.essai;
  if (objet) {
    const connu = (k) => modelesDe(objet).some(([x]) => x === k);          // ni modèle d'une autre gamme, ni modèle de réglage des imprimantes
    E.cfg = neuf(); const propre = (x) => { const r = nfcConfigSchema.safeParse({ ...E.cfg, ...x, nom: x.nom || E.cfg.nom }); return r.success && r.data.objet === objet ? regles(r.data) : null; };
    const m = params.get("m"), v = params.get("v"), metier = METIER_VERS_MODELE[params.get("metier")], autre = !memo && g?.dessins?.[g.dernier];
    // brouillon : on ne valide que ce qui compte pour le dessin, une page de contact à moitié remplie ne le fait pas perdre
    const reprendre = (x) => { const { contact, noms, lien, lienVerso, ...c } = x.cfg ?? {}; if ((!connu(c.modele) && c.modele !== modeleOutil) || !E.stylePossible(c.modele)) c.modele = E.cfg.modele; const ok = propre(c); if (!ok) return false; E.cfg = { ...ok, ...(typeof lien === "string" ? { lien } : {}), ...(typeof lienVerso === "string" ? { lienVerso } : {}), noms: Array.isArray(noms) ? noms.filter((n) => typeof n === "string").slice(0, 50) : [], contact: { mode: contact?.mode === "lien" ? "lien" : "carte", profil: { ...profilSchema.parse({}), ...contact?.profil } } }; return true; };
    const texteSur = (s) => Object.fromEntries(LIGNES.filter((k) => typeof s?.[k] === "string").map((k) => [k, s[k]]));
    if (memo && reprendre(memo)) { E.saisi = texteSur(memo.saisi); E.choisi = { ...memo.choisi }; E.qte = Math.min(500, Math.max(1, memo.qte | 0 || 1)); E.addons = (memo.addons ?? []).filter((i) => P.addons.some((a) => a.id === i)); E.repris = Boolean((E.saisi.nom ?? "").trim()); if (memo.ancien?.cfg && nfcConfigSchema.safeParse({ ...E.cfg, ...memo.ancien.cfg, nom: memo.ancien.cfg.nom || "x" }).success) E.ancien = memo.ancien; }
    else if (autre && autre.objet !== "souvenir" && !souvenir) {           // déjà dessiné un autre objet : le nom et le style suivent
      const s = texteSur(autre.saisi), deuxPres = presentoir || autre.objet === "presentoir"; E.saisi = deuxPres ? { ...(s.nom ? { nom: s.nom } : {}) } : s;
      const ch = autre.choisi ?? {}, mod = autre.cfg?.modele; if (!estOutil && ch.modele && mod && connu(mod)) { E.cfg = neuf(mod); E.choisi.modele = true; }
      if (ch.couleurs && couleurParId(autre.cfg.fond) && couleurParId(autre.cfg.accent)) { E.cfg.fond = autre.cfg.fond; E.cfg.accent = autre.cfg.accent; E.choisi.couleurs = true; }
      if (P.logo_client && autre.cfg?.logoId) Object.assign(E.cfg, { logoId: autre.cfg.logoId, logoMethode: autre.cfg.logoMethode, logoInverse: autre.cfg.logoInverse }); 
      // la page de contact suit ; « Un lien de mon choix » seulement si un vrai lien a été donné, et jamais celui d'un présentoir (une page d'avis)
      if (autre.cfg?.contact && !presentoir) { const l = normaliserLien(autre.cfg.lien ?? ""), lien = autre.cfg.contact.mode === "lien" && autre.objet !== "presentoir" && lienOk(l) && l !== LIEN_VIDE; E.cfg.contact = { mode: lien ? "lien" : "carte", profil: { ...E.cfg.contact.profil, ...autre.cfg.contact.profil } }; if (lien) E.cfg.lien = l; }
    } else if (!g && P.code === "carte-nfc-pro") {                        // brouillon de l'ancien configurateur de la vitrine
      const a = lire(stockSession, "shw-commande") ?? lire(stock, "shw-carte"), r = a && carteVersCommande(a), t = a?.touche;
      if (r) { E.cfg = regles(r.cfg); E.qte = r.quantite; E.choisi = { modele: true, dessin: true, police: true, couleurs: true }; for (const [k, b, n] of [["nom", "nom", 0], ["l2", "ligne2", 1], ["l3", "ligne3", 2]]) if (typeof a[k] === "string" && (t ? t[k] : n === 0)) E.saisi[b] = a[k]; E.repris = Boolean(E.saisi.nom); }
    }
    // venu d'une fiche (« ouvrir ») ou avec un modèle dans le lien : l'objet s'ouvre comme sur la photo regardée
    const vues = FICHES[P.code] ?? {}, fiche = params.has("ouvrir"), seule = fiche && !m && !v && !metier, vue = [v, m, "souvenir_" + m].filter((k) => k && Object.hasOwn(vues, k)).map((k) => vues[k])[0] ?? (seule ? Object.values(vues)[0] : undefined);
    const veut = [m, "souvenir_" + m, metier, vue?.[0]].find((k) => k && (estOutil ? k === modeleOutil : connu(k))), teinte = (k) => { const x = params.get(k) ?? ""; return Object.hasOwn(COULEUR_COURTE, x) ? COULEUR_COURTE[x] : couleurParId(x) ? x : null; }, f = teinte("fond"), a = teinte("deco");
    const lien = () => {
      if (veut && (veut !== E.cfg.modele || (!estOutil && !E.choisi.modele))) { E.choisi = { ...E.choisi, couleurs: false, dessin: false, police: false, forme: false, modele: !estOutil }; E.cfg = applyModele(E.cfg, veut); }
      if (presentoir && (seule || (v && Object.hasOwn(VARIANTES, v)))) E.cfg = applyVariante(E.cfg, seule ? Object.keys(vues)[0] : v);
      if (f) { E.cfg.fond = f; if (a) E.cfg.accent = a; E.choisi.couleurs = true; } else if (vue && vue[0] === E.cfg.modele) { [, E.cfg.fond, E.cfg.accent] = vue; E.choisi.couleurs = false; }
    };
    if (fiche && vue) E.fiche = lien;
    // un dessin déjà commencé n'est jamais remplacé sans qu'une vue ait été touchée sur la fiche ; sinon « Annuler » le rend
    if ((veut || v || f) && !(seule && E.repris)) { if (memo && Object.values(E.choisi).concat(E.repris).some(Boolean)) noter("dessin", "fiche"); lien(); garderVite = true; }
    textes();
  } else if (memo) { E.perso = String(memo.perso ?? ""); E.qte = Math.max(1, memo.qte | 0 || 1); }
  const x = { parrain: "promo", name: "nom", email: "email", phone: "tel" }; for (const k in x) { const val = (params.get(k) ?? "").slice(0, 100); if (val) { garderVite = true; if (k === "parrain") E.promo = val.slice(0, 40).toUpperCase(); else E.client[x[k]] = val; } }
  if (garderVite) { sale = true; E.garder(); }                              // l'adresse est nettoyée aussitôt : sans cela, un rechargement perdrait le parrainage et le modèle de la fiche
  E.lignes = () => (E.cfg ? lignesImprimees(E.cfg) : 0);
  return E;
}
