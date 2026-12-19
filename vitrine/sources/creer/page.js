// Page « créer » : les questions, le plein écran, les photos, la livraison et le paiement. Un seul état (etat.js) pour tout ; marche entièrement sans la 3D.
import * as C from "./catalogue.js";
import { creerEtat, adapter, normaliserLien, LIEN_VIDE, LIEN_EXEMPLE, MOTS_METIER } from "./etat.js";
import { suiviPhotos, reduire, enAdresse, depuisAdresse, preparerLogo, envoyer, rechercheAdresse, commander, TYPES_LOGO } from "./reseau.js";
import * as Compose from "./compose.js";
import { vectoriser } from "./logo.js";

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], R = document.documentElement, euros = C.formatCents, court = C.formatEuros;
const donnees = JSON.parse($("#donnees").textContent), ouvre = (n) => { try { return window[n]; } catch { return null; } };   // stockage refusé : on continue sans
const Q = new URLSearchParams(location.search), E = creerEtat({ donnees, params: Q, stock: ouvre("localStorage"), stockSession: ouvre("sessionStorage") }), P = E.P, objet = E.objet;
const large = matchMedia("(min-width:821px) and (orientation:landscape)"), etroit = matchMedia("(max-width:820px),(orientation:portrait)"), calme = matchMedia("(prefers-reduced-motion: reduce)"), doigt = matchMedia("(pointer: coarse)");
const MOTS = { carte: ["la carte", "ma carte", "Votre carte"], porte_cle: ["le porte-clé", "mon porte-clé", "Votre porte-clé"], support: ["le support", "mon support", "Votre support"], presentoir: ["le présentoir", "mon présentoir", "Votre présentoir"], souvenir: ["la carte souvenir", "ma carte souvenir", "Votre carte souvenir"] };
/** Porte-clé Bi Tag : l'atelier n'y imprime que les deux phrases. Carte Bi Tag : pas de dessin tout prêt, seulement le logo. Rien de ce qui ne s'imprime pas n'est demandé. */
const sansNom = Boolean(P.bi_tag && objet === "porte_cle"), sansDessin = Boolean(P.bi_tag);
const [LA, MA, VOTRE] = MOTS[objet] ?? ["l'objet", "mon objet", "Votre objet"], DE_LA = LA.startsWith("le ") ? "du " + LA.slice(3) : "de " + LA;
const pack = P.category === "pack", presentoir = objet === "presentoir", souvenir = objet === "souvenir", unicolore = () => E.cfg.unicolore, champsSouvenir = () => C.SOUVENIRS[C.cleSouvenir(E.cfg.modele)].champs;

/* ---------- petit atelier : fabriquer des éléments, et les tenir à jour quand l'état change ---------- */
const insecable = (t) => t.replace(/ (?=[:;?!»€])/g, "\u00a0");                // jamais un « : » ou un « ? » seul au début d'une ligne
const ATTRIBUTS = /^(list|style|role|class|aria-|data-)/;
function h(quoi, p, ...enfants) {
  const [t, ...cl] = quoi.split("."), n = document.createElement(t); if (cl.length) n.className = cl.join(" ");
  for (const [k, v] of Object.entries(p ?? {})) {
    if (v === undefined || v === null) continue;
    if (k === "maj") { n._maj = v; n.dataset.vif = ""; } else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else if (k === "html") n.innerHTML = v;
    else if (k.startsWith("aria-")) n.setAttribute(k, String(v)); else if (k in n && !ATTRIBUTS.test(k)) n[k] = v; else if (v !== false) n.setAttribute(k, v === true ? "" : v);
  }
  n.append(...enfants.flat(9).filter((x) => x || x === 0).map((x) => (typeof x === "string" ? insecable(x) : x))); if (p?.maj) p.maj(n); return n;
}
const vif = () => $$("[data-vif]").forEach((n) => n._maj(n)), texte = (n, v) => { v = insecable(v); if (n.textContent !== v) n.textContent = v; };
let numero = 0; const unique = () => "c" + ++numero;
const suivre = (type, detail) => C.track(type, { produit: P.id, objet: objet ?? undefined, modele: E.cfg?.modele, ...detail });

/* ---------- ce qui bloque : calculé une fois par changement, dit à côté du champ ---------- */
let pbs = [], avis = []; const compter = () => { const vus = new Set(); pbs = [...["dessin", "scan", "adresse", "client"].flatMap((q) => E.manque(q)), ...avis].filter((p) => !vus.has(p.champ) && vus.add(p.champ)); };   // avis : remarques du dessin (texte serré, accent absent de l'aperçu), dites sans jamais bloquer
const ICI = /trop long|illisible|trop grande|couleurs claires|coupée au bord|se ressemblent|incomplète|pouvons imprimer|est un exemple|trop longue/;   // ce qui est faux se dit tout de suite ; ce qui manque, seulement quand on veut continuer
const faute = (champ) => pbs.find((p) => p.champ === champ && (p.avis || E.montrer.has(champ) || (ICI.test(p.texte) && !(/^(p-|email)/.test(champ) && document.activeElement?.dataset.champ === champ))));
const alerte = (champ, id, court) => h("span.alerte", { id, "data-alerte": champ, role: "status", maj: (n) => { const p = faute(champ), dit = (court && p?.bref) || p?.texte, t = dit ?? ""; if (n._t === t) return; n._t = t; n.classList.toggle("doux", Boolean(p?.avis)); n.replaceChildren(...(p ? [dit, p.remede && h("button.bout", { type: "button", onclick: () => p.remede.faire() }, p.remede.texte)].filter(Boolean) : [])); } });

/** Un champ de texte : libellé toujours visible, erreur dessous, touche « Entrée » qui avance. */
function champ({ id, libelle, aide, lire, ecrire, grand, lignes, fin, gris, ...p }) {
  const c = unique(), a = unique();
  const n = h(lignes ? "textarea" : "input", { ...(lignes ? { rows: lignes } : { type: "text" }), autocomplete: "off", enterkeyhint: "next", ...p, id: c, "data-champ": id, "aria-describedby": a, oninput: () => ecrire(n.value), onblur: () => { fin?.(n.value); setTimeout(vif); },
    maj: (x) => { if (gris) x.placeholder = gris(); const v = lire() ?? ""; if (x !== document.activeElement && x.value !== v) x.value = v; x.setAttribute("aria-invalid", Boolean(faute(id))); } });
  return h("div.ch" + (grand ? ".grand" : ""), null, h("label", { htmlFor: c }, libelle, aide && h("small", null, " " + aide)), n, alerte(id, a));
}
const ligne = (k, x) => champ({ id: k, lire: () => E.valeur(k), ecrire: (v) => E.ecrire(k, v), maxlength: k === "nom" ? 40 : 48, spellcheck: false, ...x });
const reglage = (k, x) => champ({ id: k, lire: () => E.cfg[k], ecrire: (v) => E.mettre(k, v), maxlength: 40, ...x });
const reponses = (g) => [...g.children].filter((n) => n.matches("[role=radio]"));
/** Un seul choix parmi plusieurs : flèches au clavier, un bouton écrit par réponse. */
function choix(nom, items, lire, faire, classe = "choix", bouton = (l) => [l]) {
  return h("div." + classe.replace(/ /g, "."), { role: "radiogroup", "aria-label": nom, maj: (g) => { const v = String(lire()), l = reponses(g); l.forEach((b) => { const o = b.dataset.v === v; b.setAttribute("aria-checked", o); b.tabIndex = o ? 0 : -1; }); if (l.length && !l.some((b) => !b.tabIndex)) l[0].tabIndex = 0; } },
    items.map(([v, l, plus]) => h("button", { type: "button", role: "radio", "data-v": v, title: plus?.titre, "aria-label": plus?.dit, style: plus?.style, onclick: () => faire(v) }, bouton(l, plus, v))));
}
const avecDetail = (l, p) => [l, p?.sous && h("small", null, p.sous)];
const ouiNon = (titre, detail, lire, faire) => h("button.oui", { type: "button", role: "switch", onclick: () => faire(!lire()), maj: (n) => { n.setAttribute("aria-checked", Boolean(lire())); texte(n.lastChild, lire() ? "Oui" : "Non"); } }, h("span", null, titre, detail && h("small", null, detail)), h("b", { "aria-hidden": "true" }, "Non"));
/** Une partie repliée : construite seulement quand on l'ouvre. */
const repli = (classe, titre, valeur, fabrique, ouvert = false) => { const remplir = () => { if (d._plein) return; d._plein = true; d.append(h("div.dedans", null, fabrique())); }, d = h("details." + classe, { ontoggle: () => { if (d.open) { remplir(); vif(); } } }, h("summary", null, titre, valeur && h("span", { maj: (n) => texte(n, valeur()) }))); if (ouvert) { d.open = true; remplir(); } return d; };
const bout = (t, f, cl = "bout", p) => h("button." + cl, { type: "button", onclick: f, ...p }, t), plusPrix = (c) => (c ? ` +${court(c)}` : "");

/* ---------- l'objet en petit : chaque style est montré avec les mots du client ---------- */
let file = Promise.resolve();
/** Le QR code imprimé contient toujours un lien court de cette longueur : avec un autre lien, sa taille change et l'aperçu pouvait le faire disparaître du dos. */
const commeImprime = (c) => ({ ...c, lien: LIEN_EXEMPLE, lienVerso: c.biTag ? LIEN_EXEMPLE : c.lienVerso });
function miniature(img, cfg, garde) {
  cfg = commeImprime(cfg);
  const cle = JSON.stringify({ ...cfg, contact: 0, lien: 0 }) + (logo?.cle ?? ""); if (img._cle === cle) return; img._cle = cle;
  file = file.then(async () => {
    if (!img.isConnected || img._cle !== cle) { if (img._cle === cle) img._cle = ""; return; }
    try { await Compose.charger(cfg); const s = Compose.svg(cfg, { logo: logoDe(cfg), face: "recto" }); img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(/xmlns=/.test(s) ? s : s.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"')); img.className = ""; }
    catch { if (garde) { img.src = garde; img.className = "photo"; } }
    await new Promise((ok) => setTimeout(ok));                         // une à la fois : la page répond toujours au doigt
  });
}
let tMini = 0; const miniatures = () => { clearTimeout(tMini); tMini = setTimeout(() => $$("[data-mini]").forEach((n) => n._mini()), 350); };
const image = (cfg, garde) => { const n = h("img", { alt: "", src: garde ?? "data:,", class: garde ? "photo" : "", "data-mini": true }); n._mini = () => miniature(n, cfg(), garde); setTimeout(n._mini, 30); return n; };

/** Certains porte-clés portent le nom au dos : la page montre la bonne face, et le dit. */
const faceDe = (zone) => (zone && dernier && !dernier.recto.zones.some((z) => z.id === zone) && dernier.verso.zones.some((z) => z.id === zone) ? "verso" : "recto"), nomAuDos = () => Boolean(objet) && !sansNom && C.MODELES[E.cfg.modele][objet].texte_face === "verso";

/* ---------- logo ---------- */
let logo = null, source = null, etatLogo = "";                          // logo affiché : { id, cle, polys, url, nom }
const logoDe = (cfg) => (P.logo_client && cfg.logoId ? logo?.polys ?? null : null), cleLogo = () => E.cfg.logoId + E.cfg.logoMethode + E.cfg.logoInverse;
const large3 = (l) => { const p = l.flat(2); if (!p.length) return false; const e = (i) => { let a = Infinity, b = -Infinity; for (const q of p) { if (q[i] < a) a = q[i]; if (q[i] > b) b = q[i]; } return b - a; }; return e(0) > 2.2 * e(1); };   // plus de deux fois plus large que haut
async function tracerLogo() {
  if (!source || !E.cfg.logoId) return; const cle = cleLogo(); logo = { ...logo, enCours: cle };
  try { const r = await vectoriser(source, { methode: E.cfg.logoMethode, inverse: E.cfg.logoInverse }); if (!E.cfg.logoId || cleLogo() !== cle) return; logo = { ...logo, polys: r.polys, cle }; etatLogo = [r["avertissement"], large3(r.polys) && "Ce logo est large : sa taille peut changer un peu à l'impression. La photo exacte fait foi."].filter(Boolean).join(" "); }
  catch { logo = { ...logo, polys: null, cle }; etatLogo = "L'aperçu de ce logo n'est pas possible ici, mais nous l'avons bien reçu : vous verrez le résultat sur la photo."; }
  peindre(); vif(); miniatures();
}
async function prendreLogo(f) {
  if (!f) return; etatLogo = "Votre logo arrive…"; vif(); const url = URL.createObjectURL(f);
  try {
    const p = await preparerLogo(f), id = await envoyer(p), tenu = document.activeElement === document.body || document.activeElement?.type === "file"; let data = url; try { data = await enAdresse(p.size > 5e5 ? await reduire(p, 700, "image/png") : p); } catch { /* l'aperçu du jour suffit */ }
    etatLogo = ""; source = p; logo = { id, url, nom: f.name, polys: null, enCours: id + "autofalse" }; E.images[id] = { url: data, nom: f.name };
    E.modifier("logo", (c) => Object.assign(c, { logoId: id, logoMethode: "auto", logoInverse: false })); if (tenu) $$(".logo-vu input").find((n) => n.offsetParent)?.focus({ preventScroll: true }); E.garderImage(id, E.images[id]); suivre("picto", { detail: "logo" }); await tracerLogo();
  } catch (e) { etatLogo = e.message; vif(); }
}
/** Après un rechargement ou un « Annuler » : l'aperçu du logo se relit sur l'appareil. Le logo, lui, est déjà chez nous. */
async function accorderLogo() {
  const id = E.cfg?.logoId; if (!id) { if (logo) { logo = null; source = null; } return; }
  const x = E.images[id], cle = cleLogo(); if (logo?.enCours === cle || !x) return;
  if (logo?.id !== id) { source = null; logo = { id, url: x.url, nom: x.nom, polys: null }; } logo.enCours = cle;
  try { source ??= await depuisAdresse(x.url); await tracerLogo(); } catch { /* aperçu impossible, le logo reste commandé */ }
}
const CONSEILS = ["Le mieux : une image PNG au fond transparent, ou un logo sur un fond blanc uni.", "Un logo simple, en une ou deux couleurs bien contrastées, rend le plus net.", "Évitez les dégradés, les ombres et les photos : le relief ne garde que des formes pleines.", "Les traits très fins disparaissent une fois imprimés : choisissez une version plus épaisse.", "Une image d'au moins 500 points de large. Un logo flou donne des bords irréguliers.", "Un doute ? Envoyez-le tel quel : nous vérifions la photo avant de fabriquer et une retouche est offerte."];
const boutonFichier = (t, types, f, cl = "bout") => h("label." + cl, null, t, h("input.vh", { type: "file", accept: types, onchange: (e) => { f(e.target.files?.[0]); e.target.value = ""; } }));
const ecrivez = (t) => h("a", { href: "/services#contact-carte" }, t);

/* ---------- les blocs : les mêmes servent aux questions, au plein écran et à « Plus de réglages » ---------- */
const vignette = (cfg, garde) => h("i", null, image(cfg, garde), h("em.coche", null, "Choisi"));
const B = {
  nom: () => ligne("nom", { libelle: souvenir ? champsSouvenir()[0] : presentoir ? "Le nom de votre établissement" : sansNom ? "Votre nom" : "Le nom écrit en grand", grand: true, gris: () => "Ex. : " + E.nomExemple(), autocomplete: presentoir ? "organization" : souvenir ? "off" : "name", autocapitalize: "words" }),
  ligne2: () => E.lignes() >= 2 && ligne("ligne2", { libelle: souvenir ? champsSouvenir()[1] : presentoir ? "La phrase d'invitation" : "Sous votre nom", aide: souvenir || presentoir ? "" : "(facultatif)", gris: () => "Ex. : " + (souvenir ? C.MODELES[E.cfg.modele].exemple.ligne2 : presentoir ? C.VARIANTES[E.cfg.variante].phrase : E.lignes() === 2 && P.outil ? "06 12 34 56 78" : E.mots()[0]?.toLowerCase() ?? "plomberie, dépannage") }),
  ligne3: () => E.lignes() >= 3 && ligne("ligne3", { libelle: souvenir ? champsSouvenir()[2] : "Votre numéro ou votre site", aide: souvenir ? "" : "(facultatif)", placeholder: "Ex. : " + (souvenir ? C.MODELES[E.cfg.modele].exemple.ligne3 : "06 12 34 56 78"), autocomplete: souvenir ? "off" : "tel" }),
  appel: () => reglage("appel", { libelle: "La phrase sous le symbole sans contact" }),
  faces: () => [reglage("appelRecto", { libelle: "Phrase de la première face" }), reglage("appelVerso", { libelle: "Phrase de la deuxième face" })],
  usage: () => choix("Usage du présentoir", Object.entries(C.VARIANTES).map(([k, v]) => [k, v.nom, { sous: "« " + v.phrase + " »" }]), () => E.cfg.variante, (k) => { E.variante(k); suivre("modele", { modele: k }); }, "choix larges", avecDetail),
  etoiles: () => ouiNon("Cinq étoiles en relief", "", () => E.cfg.etoiles, (v) => E.mettre("etoiles", v)),
  qrDevant: () => ouiNon("QR code de secours", "Pour les téléphones sans lecture sans contact.", () => E.cfg.qr, (v) => E.mettre("qr", v)),
  style: () => {
    const l = C.modelesDe(objet).filter(([k]) => E.stylePossible(k)).map(([k, m]) => [k, m.nom.split(" · ")[0]]); if (E.modeleOutil) l.unshift([E.modeleOutil, "D'origine"]);
    return choix(souvenir ? "Le souvenir" : "Le style", l, () => (E.choisi.modele || souvenir || E.cfg.modele === E.modeleOutil ? E.cfg.modele : ""), (k) => { E.modele(k); suivre("modele", { modele: k }); }, "images", (nom, _p, k) => [vignette(() => styleDe(k), C.vignetteModele(objet, k)), h("span", null, nom, h("b", { maj: (n) => { const c = styleDe(k); texte(n, E.choisi.couleurs ? "" : plusPrix(C.supplementCouleurs(c.fond, unicolore() ? c.fond : c.accent))); } }))]);
  },
  /** Le métier touché donne le style et le dessin ; le mot, lui, ne s'écrit que si on le touche. La proposition s'ouvre sous la vignette choisie, là où est le doigt. */
  metiers: () => {
    const g = B.style(), boite = h("div.mots", { role: "group", "aria-label": "Écrire votre métier" }), poser = () => {
      const l = E.mots(), ecrit = (E.saisi.ligne2 ?? "").trim(), v = reponses(g).find((b) => b.dataset.v === E.cfg.modele), tous = Object.values(MOTS_METIER).flat(), o = l.length > 0 && v && (!ecrit || tous.includes(ecrit)), cle = o && v.dataset.v + ecrit + l; if (boite._c === cle) return; const tenu = boite.contains(document.activeElement); boite._c = cle;
      if (!o) return boite.remove(); const ouvre = v.nextSibling !== boite; if (ouvre) v.after(boite);
      const ecrire = (m) => { E.ecrire("ligne2", m); }, libre = (t) => bout(t, () => { const n = cherche("ligne2"); n?.focus({ preventScroll: true }); n?.select(); n?.closest(".ch").scrollIntoView({ block: "center", behavior: calme.matches ? "auto" : "smooth" }); }, "lien");
      boite.replaceChildren(...(ecrit ? [h("p", { role: "status" }, "Écrit sous votre nom : ", h("b", null, "« " + ecrit + " »")), h("div.rang", null, ...l.filter((m) => m !== ecrit).map((m) => bout("Écrire : " + m, () => ecrire(m))), bout("Ne rien écrire", () => ecrire("")), !plein && libre("Écrire un autre mot"))]
        : [h("p", null, "Rien n'est écrit sous votre nom. Touchez un mot pour l'ajouter :"), h("div.rang", null, l.map((m) => bout("Écrire : " + m, () => ecrire(m))), !plein && libre("Écrire un autre mot"))])); if (tenu) boite.querySelector("button")?.focus({ preventScroll: true }); if (ouvre && g.contains(document.activeElement)) requestAnimationFrame(() => montrer(boite)); };
    g._avant = g._maj; g._maj = (n) => { g._avant(n); poser(); }; return g;
  },
  dessins: () => {
    // « monogramme » (appelé « Initiales » dans l'ancien écran) grave en réalité le sigle SHW, pas les initiales du client : montré seulement si une ancienne carte l'a déjà
    const l = [["aucun", "Aucun"], ...Object.entries(C.PICTOS).filter(([k]) => k !== "aucun" && k !== "monogramme"), ["monogramme", "Sigle SHW"]], boite = h("div"), sansSigle = (x) => x.filter(([k]) => k !== "monogramme" || E.cfg.picto === k);
    const mettre = (tous) => {
      const vu = sansSigle(tous ? l : l.slice(0, 16)), cache = !vu.some(([k]) => k === E.cfg.picto) && l.find(([k]) => k === E.cfg.picto);
      boite.replaceChildren(...[choix("Le dessin", (cache ? [...vu, cache] : vu).map(([k, n]) => [k, n, { dit: n, titre: n }]), () => E.cfg.picto, (k) => { E.mettre("picto", k); suivre("picto", { detail: k }); }, "pictos", (nom, _p, k) => (k === "aucun" || k === "monogramme" ? nom : h("img", { src: `/nfc-apercus/picto-${k}.png`, alt: "" }))), !tous && bout("Voir tous les dessins", () => { mettre(true); vif(); }, "lien")].filter(Boolean));
      for (const b of boite.firstChild.children) if (/^(aucun|monogramme)$/.test(b.dataset.v)) b.classList.add("mot");
    };
    mettre(false); return [h("p.aide", { maj: (n) => texte(n, "Choisi : " + l.find(([k]) => k === E.cfg.picto)[1].toLowerCase()) }), boite];
  },
  logo: () => P.logo_client && h("div", { maj: (n) => {
    const cle = (E.cfg.logoId ?? "") + (logo?.url ?? ""); if (n._c === cle) return; n._c = cle;
    n.replaceChildren(...(E.cfg.logoId ? [
      h("div.logo-vu", null, logo?.url && h("img", { src: logo.url, alt: "Votre logo" }), h("div.rang", null, boutonFichier("Changer de logo", TYPES_LOGO.join(), prendreLogo, "bout.doux"), bout("Retirer le logo", () => { etatLogo = ""; E.modifier("logo", (c) => { delete c.logoId; }); }))),
      repli("sous", "Votre logo ne rend pas bien ?", null, () => [h("p.aide", null, "Essayez une autre façon de le lire. L'aperçu change tout de suite."),
        choix("Façon de lire le logo", Object.entries(C.METHODES_LOGO).map(([k, m]) => [k, m.nom, { sous: m.aide }]), () => E.cfg.logoMethode, (k) => { E.mettre("logoMethode", k); suivre("logo_methode", { detail: k }); }, "choix larges", avecDetail),
        ouiNon("Inverser", "Le fond devient le dessin. Utile si votre logo est clair sur un fond foncé.", () => E.cfg.logoInverse, (v) => E.mettre("logoInverse", v)), h("ul.conseils", null, CONSEILS.map((c) => h("li", null, c)))]),
    ] : [boutonFichier("Ajouter mon logo", "image/*,.svg", prendreLogo), h("p.aide", null, "Une image de votre téléphone suffit. Pas sous la main ? ", ecrivez("Envoyez votre logo, on s'occupe du reste"), ".")])); vif();
  } }),
  etatLogo: () => P.logo_client && h("p.aide", { role: "status", maj: (n) => { texte(n, etatLogo); n.hidden = !etatLogo; } }),
  paires: () => {
    const vus = new Set(), l = [], d = C.defaultConfig(objet, E.cfg.modele), ajoute = (f, a) => { const k = unicolore() ? f : f + "/" + a; if (!vus.has(k)) { vus.add(k); l.push([k, f, a]); } };
    ajoute(d.fond, d.accent); if (souvenir) { ajoute(d.accent, d.fond); C.modelesDe(objet).forEach(([k]) => { const x = C.defaultConfig(objet, k); ajoute(x.fond, x.accent); }); }
    for (const x of souvenir ? [["noir", "or-soie"], ["blanc", "bleu-nuit"], ["creme", "bordeaux"], ["rose-pastel", "bordeaux"]] : [["creme", "bordeaux"], ["noir", "orange"], ["blanc", "bleu-nuit"], ["bleu-nuit", "creme"], ["noir", "or-soie"], ["vert-sapin", "creme"], ["rouge", "blanc"], ["gris-anthracite", "jaune-chantier"], ["blanc", "vert-eau"], ["noir", "blanc"], ["sable-mat", "noir"]]) ajoute(...x);
    return choix("Idées de couleurs", l.slice(0, 12).map(([k, f, a]) => [k, unicolore() ? C.couleurParId(f).nom : `${C.couleurParId(f).nom} et ${C.couleurParId(a).nom.toLowerCase()}`, { f, a, plus: C.supplementCouleurs(f, unicolore() ? f : a) }]), () => (unicolore() ? E.cfg.fond : E.cfg.fond + "/" + E.cfg.accent), (k) => { const [f, a] = k.split("/"); E.teintes(f, a); suivre("couleur", { detail: f }); }, "images paires",
      (nom, p) => [vignette(() => ({ ...E.cfg, fond: p.f, accent: p.a })), h("span", null, nom, p.plus ? h("b", null, plusPrix(p.plus)) : "")]);
  },
  teintes: (k) => {
    const courantes = ["blanc", "noir", "gris-anthracite", "beige", "bleu-nuit", "bleu-roi", "vert-sapin", "rouge", "bordeaux", "orange", "jaune", "rose", "bois"], boite = h("div"); let fam = C.couleurParId(E.cfg[k]).finition;
    const dessiner = (tout) => {
      const l = C.COULEURS.filter((c) => c.finition === fam), o = fam === "unie" ? [...l].sort((x, y) => (courantes.indexOf(x.id) + 1 || 99) - (courantes.indexOf(y.id) + 1 || 99)) : l, vu = tout ? o : o.filter((c, i) => i < 14 || c.id === E.cfg[k]);
      boite.replaceChildren(...[choix("Sorte de couleur", Object.entries(C.FINITIONS).map(([f, x]) => [f, x.nom.replace("&", "et") + plusPrix(x.supplement)]), () => fam, (f) => { fam = f; dessiner(false); vif(); boite.querySelector("[aria-checked=true]")?.focus({ preventScroll: true }); }),
        choix("Couleur", vu.map((c) => [c.id, "", { dit: c.nom, titre: c.nom, style: "--t:" + C.pastilleCss(c) }]), () => E.cfg[k], (id) => { E.mettre(k, id); suivre("couleur", { detail: id }); }, "teintes"), vu.length < o.length && bout(`Voir les ${o.length} couleurs`, () => { dessiner(true); vif(); }, "lien")].filter(Boolean));
    }; dessiner(false);
    return h("div.ch", null, h("span.titre", null, k === "accent" ? "La couleur du relief" : unicolore() ? "La couleur" : "La couleur " + DE_LA, h("small", { maj: (n) => { const c = C.couleurParId(E.cfg[k]); texte(n, ` : ${c.nom}${plusPrix(C.FINITIONS[c.finition].supplement)}`); } })), boite);
  },
  ecriture: () => choix("L'écriture", Object.entries(C.POLICES).map(([k, p]) => [k, C.ECRITURES[k] ?? p.nom, { dit: C.ECRITURES[k] ?? p.nom, titre: C.ECRITURES[k] ?? p.nom }]), () => E.cfg.police, (k) => { E.modifier("police", (c) => { c.police = k; E.choisi.police = true; }); suivre("police", { detail: k }); }, "ecritures", (_l, _p, k) => h("img", { src: `/nfc-apercus/police-${k}.png`, alt: "", loading: "lazy" })),
  forme: () => choix("La forme", Object.entries(C.FORMES).map(([k, f]) => [k, f.nom]), () => E.cfg.forme, (k) => E.mettre("forme", k), "images paires", (nom, _p, k) => [vignette(() => adapter({ ...E.cfg, forme: k }, E.choisi)), h("span", null, nom)]),
  format: () => choix("La taille", Object.entries(presentoir ? C.PLAQUES : C.FORMATS).map(([k, f]) => [k, (presentoir ? C.HAUTEURS : C.TAILLES)[k] ?? f.nom + " mm"]), () => E.cfg[presentoir ? "plaque" : "format"], (k) => E.mettre(presentoir ? "plaque" : "format", k)),
  surface: () => choix("La surface", Object.entries(C.SURFACES).filter(([k]) => k !== "carbone" || objet === "carte").map(([k, s]) => [k, s.nom + plusPrix(k === "carbone" && C.SUPPLEMENT_CARBONE), { sous: s.detail }]), () => E.cfg.surface, (k) => E.mettre("surface", k), "choix larges", avecDetail),
  lumiere: () => [choix("La puce lumineuse", [["aucune", "Sans lumière"], ["fine", "Lueur à travers " + LA, { sous: "Elle se voit à travers une couleur claire : " + LA + " passe en blanc." }], ["ajouree", "Ondes ajourées", { sous: "Les ondes sont ouvertes : la lumière passe directement." }]], () => E.cfg.lumiere, (k) => E.mettre("lumiere", k), "choix larges", avecDetail), h("p.aide", null, "Une petite lumière s'allume quand un téléphone s'approche. Sans pile."), alerte("couleurs")],
  braille: () => [ouiNon("Nom en braille", "Offert.", () => E.cfg.braille, (v) => E.mettre("braille", v)), h("div", { maj: (n) => { if (n._v === E.cfg.braille) return; n._v = E.cfg.braille; n.replaceChildren(...(E.cfg.braille ? [reglage("brailleTexte", { libelle: "Texte en braille", aide: "(sinon : votre nom)", maxlength: 30 })] : [])); } })],
  puce: () => { const id = unique(); return h("div.ch", null, h("label", { htmlFor: id }, "Taille de la puce sans contact"), h("select", { id, onchange: (e) => E.mettre("pastille", e.target.value), maj: (n) => { n.value = E.cfg.pastille; } }, Object.entries(C.PASTILLES).filter(([k]) => k !== "led").map(([k, p]) => h("option", { value: k }, C.PUCES[k] ?? p.nom))), alerte("pastille")); },
  qrDos: () => ouiNon("QR code au dos", "Pour les téléphones sans lecture sans contact.", () => E.cfg.qr, (v) => E.mettre("qr", v)),
  grattoir: () => ouiNon("Bord gratte-givre" + plusPrix(C.SUPPLEMENT_GRATTOIR), "Un bord biseauté pour le pare-brise.", () => E.cfg.grattoir, (v) => E.mettre("grattoir", v)),
};
/** Le même dessin dans un autre style, avec les mots déjà écrits. */
function styleDe(k) {
  const c = C.applyModele(E.cfg, k), ex = C.MODELES[k].exemple, ecrit = (E.saisi.nom ?? "").trim(); if (E.choisi.couleurs || k === E.cfg.modele) { c.fond = E.cfg.fond; c.accent = E.cfg.accent; }
  if (!ecrit) { c.nom = C.nomExemple(objet, k); if (!presentoir && E.saisi.ligne2 === undefined) { c.ligne2 = ex.ligne2; c.ligne3 = ex.ligne3; } } return adapter(c, E.choisi);
}
const A = { led: P.option_led && !souvenir && P.with_nfc && !P.bi_tag, braille: P.option_braille && !souvenir && objet !== "support" && !presentoir, grattoir: P.option_grattoir && objet === "carte", surface: !P.surface_imposee && objet && !souvenir, puce: P.with_nfc && objet, qrDos: P.with_nfc && objet === "carte" && !C.sansQrAuDos(P.outil) };
const nomTaille = () => (objet === "porte_cle" ? C.FORMES[E.cfg.forme].nom : presentoir ? C.HAUTEURS[E.cfg.plaque] ?? C.PLAQUES[E.cfg.plaque].nom : C.TAILLES[E.cfg.format] ?? C.FORMATS[E.cfg.format].nom);
/** Les réglages rares : tout est là, rangé, jamais supprimé. */
const reglages = () => repli("plus", "Plus de réglages", null, () => [
  repli("sous", "Écriture", () => C.ECRITURES[E.cfg.police] ?? C.POLICES[E.cfg.police].nom, B.ecriture), presentoir && repli("sous", "Phrase, étoiles, QR code", null, () => [B.appel(), B.etoiles(), B.qrDevant()]),
  !souvenir && repli("sous", objet === "porte_cle" ? "Forme" : presentoir ? "Taille de la plaque" : "Taille", nomTaille, objet === "porte_cle" ? B.forme : B.format),
  A.surface && repli("sous", "Surface", () => C.SURFACES[E.cfg.surface].nom, B.surface), A.led && repli("sous", "Puce lumineuse" + plusPrix(C.SUPPLEMENT_LED), () => ({ aucune: "Non", fine: "Lueur", ajouree: "Ondes ajourées" })[E.cfg.lumiere], B.lumiere),
  (A.braille || A.grattoir || A.qrDos) && repli("sous", "Options", () => [A.braille && E.cfg.braille && "braille", A.grattoir && E.cfg.grattoir && "gratte-givre", A.qrDos && E.cfg.qr && "QR code"].filter(Boolean).join(", ") || "Aucune", () => [A.braille && B.braille(), A.grattoir && B.grattoir(), A.qrDos && B.qrDos()]),
  A.puce && repli("sous", "Puce sans contact", () => (C.PUCES[E.cfg.pastille] ?? C.PASTILLES[E.cfg.pastille].nom).split(" (")[0], B.puce), (objet === "porte_cle" || objet === "support") && P.with_nfc && h("p.aide", null, "Pas de QR code sur cet objet : la puce suffit."),
]);

/* ---------- les questions ---------- */
const hasard = () => { const t = (l) => l[Math.random() * l.length | 0], l = C.COULEURS.filter((c) => c.finition === "unie" || c.finition === "mate"); let f, a; do { f = t(l); a = t(l); } while (C.contrasteCouleurs(f.hex, a.hex) < 3 || f.id === E.cfg.fond); E.teintes(f.id, a.id); };
const auDos = () => objet === "porte_cle" && h("p.aide", { maj: (n) => { n.hidden = !nomAuDos(); texte(n, "Avec ce style, votre nom est écrit au dos. Touchez « Voir le dos » pour le voir."); } });
const ECRANS = {
  perso: { titre: "Que voulez-vous ?", champs: ["perso"], corps: () => champ({ id: "perso", libelle: "Votre demande", aide: "(nom, texte, couleur, lien…)", lignes: 4, maxlength: 500, enterkeyhint: "enter", lire: () => E.perso, ecrire: (v) => E.modifier("perso", () => { E.perso = v; }), placeholder: "Ex. : Garage Martin, fond noir" }) },
  usage: { titre: "À quoi servira-t-il ?", corps: () => [B.usage(), h("p.aide", null, "Aucun logo de marque n'est imprimé (Google, Instagram…) : des étoiles et votre phrase, en relief.")] },
  souvenir: { titre: "Quel souvenir ?", corps: () => B.style() },
  nom: { aide: () => sansNom && "Il n'est pas imprimé : ce porte-clé porte une phrase par face. Votre nom sert pour votre page de contact et pour l'envoi.", titre: () => (souvenir ? "Que voulez-vous écrire ?" : presentoir ? "Votre établissement ?" : "Votre nom ?"), champs: ["nom", "ligne2", "ligne3"], corps: () => [B.nom(), !sansNom && P.logo_client && h("div.logo-tot", null, h("p.titre-logo", null, h("b", null, "Votre logo"), " (facultatif, compris dans le prix)"), B.logo(), B.etatLogo()), (souvenir || presentoir) && B.ligne2(), !presentoir && B.ligne3(), pack && h("p.aide", null, `Vous le dessinez une seule fois : il est décliné sur tout le pack (${(P.pack_contents ?? []).map((x) => x.libelle ?? `${x.quantite} × ${C.OBJETS[x.objet]}`).join(", ")}).`)] },
  faces: { titre: "Que dit chaque face ?", champs: ["appelRecto", "appelVerso"], aide: "Deux puces, deux gestes. Ces phrases conviennent le plus souvent : vous pouvez les garder.", corps: B.faces },
  forme: { titre: "Quelle forme ?", champs: ["pastille", "nom"], corps: () => [alerte("nom"), alerte("pastille"), B.forme()] },
  metier: { titre: () => (E.modeleOutil || sansNom ? "Quel style ?" : presentoir ? "Votre activité ?" : "Votre métier ?"), champs: presentoir ? [] : ["ligne2", "nom", "style"], aide: () => (E.modeleOutil ? "Le style d'origine convient très bien. Vous pouvez en prendre un autre." : sansNom ? "Il donne la forme et les couleurs." : `${C.modelesDe(objet).filter(([m]) => E.stylePossible(m)).length} choix, faites défiler. ${LA[0].toUpperCase() + LA.slice(1)} se dessine autour de vos mots.`), corps: () => [!presentoir && B.ligne2(), !presentoir && alerte("nom"), alerte("style"), auDos(), B.metiers()] },
  dessin: { titre: () => (P.logo_client && E.cfg.logoId ? "Votre logo" : "Quel dessin ?"), aide: () => (P.logo_client && E.cfg.logoId ? "Il est déjà en place. S'il vous convient, touchez Suivant." : P.logo_client ? "Il accompagne votre nom. Pour un logo, revenez à l'écran du nom." : "Il accompagne votre nom."), corps: () => [h("div", { maj: (n) => { const s = !E.cfg.logoId; if (n._s === s) return; n._s = s; n.replaceChildren(...(s ? B.dessins() : [B.logo(), B.etatLogo()]).filter(Boolean)); vif(); } })] },
  couleurs: { titre: () => (unicolore() ? "Votre couleur ?" : "Vos couleurs ?"), champs: ["couleurs"], aide: "Faites défiler pour voir toutes les idées.", corps: () => [alerte("couleurs"), B.paires(), h("div.rang", null, bout("Surprenez-moi", hasard)), repli("plus", unicolore() ? "Toutes les couleurs" : "Choisir chaque couleur", () => { const { fond, accent } = C.couleurs(E.cfg); return unicolore() ? fond.nom : `${fond.nom} et ${accent.nom.toLowerCase()}`; }, () => [B.teintes("fond"), !unicolore() && B.teintes("accent")])] },
  photos: { titre: () => (!objet ? "Combien ?" : P.with_nfc ? "Et quand on approche un téléphone ?" : "Et quand on vise le QR code ?"), champs: ["lien", "lienVerso", "noms"], corps: ecranPhotos },
  ou: { titre: "Où l'envoyer ?", champs: ["adresse", "rue", "cp", "ville", "pays"], corps: ecranOu },
  vous: { titre: "Et pour finir, vous ?", champs: ["email", "client-nom", "client-tel"], corps: ecranVous },
};
const questions = (!objet ? ["perso"] : presentoir ? ["usage", "metier", "nom", "dessin", "couleurs"] : souvenir ? ["souvenir", "nom", "couleurs"] : ["nom", P.bi_tag && "faces", objet === "porte_cle" && "forme", "metier", !sansNom && !sansDessin && "dessin", "couleurs"]).filter(Boolean);
const SUITE = [...questions, "photos", "ou", "vous"], etapeDe = (k) => (questions.includes(k) ? "dessin" : k === "photos" ? "photos" : "livraison"), ETAPES = [["dessin", "1. Dessin"], ["photos", objet ? "2. Au scan" : "2. Quantité"], ["livraison", "3. Livraison"]];
let ecran = SUITE[0], photosVues = true;

/* ---------- photos exactes et scan ---------- */
const photos = suiviPhotos(E, () => { peindrePhotos(); placer(); vif(); });
function ecranPhotos() {
  const instagram = presentoir && E.cfg.variante === "instagram", url = { type: "url", inputmode: "url", maxlength: 2000, autocapitalize: "none", spellcheck: false };
  const lien = () => champ({ id: "lien", libelle: souvenir ? "Le lien de votre chanson, vidéo ou album" : P.bi_tag ? "Lien de la première face" : "Le lien à ouvrir", ...url, lire: () => (E.cfg.lien === LIEN_VIDE ? "" : E.cfg.lien), ecrire: (v) => E.scan({ lien: v }), fin: (v) => E.scan({ lien: normaliserLien(v, instagram) }, true), placeholder: souvenir ? "Collez ici le lien de partage" : instagram ? "Ex. : @votrecompte" : "Ex. : www.votre-site.fr" });
  const selonMode = (n) => {
    const m = E.cfg.contact.mode; if (n._m === m) return; n._m = m;
    n.replaceChildren(...(m === "lien" ? [lien(), presentoir && repli("sous", "Où trouver ce lien ?", null, () => h("p.aide", null, "Avis Google : ouvrez votre fiche d'établissement sur Google, touchez « Demander des avis », puis copiez le lien. Vous ne le trouvez pas ? ", ecrivez("Écrivez-nous"), ", nous vous aidons."))].filter(Boolean)
      : [repli("plus", P.contact_mois ? "Remplir ma page maintenant" : "Compléter ma page", () => "facultatif", formulaireContact)])); vif();
  };
  return !objet ? quantite() : [
    h("p.aide", null, souvenir ? "Une notification s'affiche, on la touche, et votre souvenir s'ouvre." : P.with_nfc ? "Une notification s'affiche, on la touche, et ceci s'ouvre :" : "On touche le lien qui s'affiche, et ceci s'ouvre :"),
    !souvenir && choix("Ce qui s'ouvre", [["carte", "Ma page de contact", { sous: P.contact_mois ? "Vous la remplissez quand vous voulez, même après la commande." : presentoir ? "Le nom de votre établissement, votre numéro, votre site : remplissez-les ci-dessous." : "Votre nom, votre métier et votre numéro, comme sur " + LA + "." }], ["lien", "Un lien de mon choix", { sous: presentoir ? "Votre page d'avis Google, votre Instagram, vos rendez-vous…" : "Votre site, votre page d'avis Google, votre Instagram…" }]], () => E.cfg.contact.mode, (m) => { E.montrer.delete("lien"); E.scan({ mode: m }); }, "choix larges", avecDetail),
    h("div", { maj: selonMode }), mention(), souvenir && h("p.aide", null, "Le contenu reste chez le service choisi : s'il y est supprimé, il ne s'ouvrira plus. Le lien se change ensuite dans votre espace client."),
    P.bi_tag && h("div", null, h("h2", null, "Et de l'autre côté ?"), champ({ id: "lienVerso", libelle: "Lien de la deuxième face", aide: "(souvent votre page d'avis Google)", ...url, lire: () => E.cfg.lienVerso, ecrire: (v) => E.scan({ lienVerso: v }), fin: (v) => E.scan({ lienVerso: normaliserLien(v) }, true), placeholder: "Ex. : g.page/r/votre-code/review" })),
    h("div.rang", null, bout("Essayer sur un téléphone", essayer)),
    h("div.etat", { maj: (n) => n.classList.toggle("pret", photos.etat === "pret") },
      h("div", { role: "status", maj: (n) => { const r = photos.etat; if (n._e === r) return; n._e = r; n.replaceChildren(...(r === "pret" ? [h("b", null, "Vos photos exactes sont prêtes."), "Touchez une photo pour la voir en grand."] : [h("b", null, r === "attente" ? "Vos photos exactes se préparent." : "La photo prend plus de temps que prévu."), h("div.barre", null, h("i")), "Photo en retard ? Vous pouvez commander : nous vous envoyons la photo avant de fabriquer."])); } }),
      h("p.reste", { maj: (n) => { n.hidden = !photos.reste; texte(n, photos.reste ? `Encore ${photos.reste} environ.` : ""); } })),      // hors de la zone lue à voix haute : un compte à rebours y serait répété sans arrêt
    h("h2", null, "Combien ?"), quantite(),
  ];
}
/** Abonnement : dit là où on choisit ce qui s'ouvre, et encore avant de payer. */
const mention = () => donnees.mention && h("p.aide", null, donnees.mention.sans ? donnees.mention.texte + "." : `${donnees.mention.texte}. ${donnees.mention.precision}`);
const TEINTES_PAGE = [["#1d1d1f", "Noir"], ["#3a3d42", "Anthracite"], ["#1f2a44", "Bleu nuit"], ["#2541b2", "Bleu roi"], ["#0f766e", "Vert d'eau foncé"], ["#2f5d3a", "Vert sapin"], ["#7a1f2b", "Bordeaux"], ["#c2410c", "Orange brûlé"], ["#b8860b", "Doré"], ["#9d174d", "Framboise"], ["#6d28d9", "Violet"], ["#8b5e3c", "Marron"]];
function formulaireContact() {
  E.preparerContact(); const p = () => E.cfg.contact.profil, c = (k, libelle, x) => champ({ id: "p-" + k, libelle, maxlength: 80, lire: () => p()[k], ecrire: (v) => E.contact(k, v), ...x }), url = { type: "url", inputmode: "url", autocapitalize: "none", spellcheck: false, maxlength: 290 };
  const img = (k, titre, aide, max, rond) => { let etat = ""; return h("div", { maj: (n) => {
    const cle = (p()[k] ?? "") + etat; if (n._c === cle) return; n._c = cle; const u = E.images[p()[k]]?.url;
    n.replaceChildren(...[u && h("img" + (rond ? ".rond" : ""), { src: u, alt: "" }), h("div", null, h("b", null, titre), h("p.aide", { role: "status" }, etat || aide)), boutonFichier(p()[k] ? "Changer" : "Ajouter une image", "image/*", async (f) => {
      if (!f) return; etat = "Envoi…"; vif(); try { const id = await envoyer(await reduire(f, max)); E.garderImage(id, { url: await enAdresse(await reduire(f, rond ? 240 : 480)) }); etat = ""; E.contact(k, id); E.garderImage(); } catch (e) { etat = /[.!]$/.test(e.message) ? e.message : "Nous n'arrivons pas à lire cette image. Essayez une photo JPG ou PNG."; } vif(); }, "bout.doux"), p()[k] && bout("Retirer", () => E.contact(k, undefined), "lien")].filter(Boolean));
  } }); };
  return [h("p.aide", null, P.contact_mois ? "Ce que vous remplissez ici sera déjà en place à la livraison. Tout se change ensuite dans votre espace client." : "Cette page est enregistrée telle quelle à la commande. Pour la modifier plus tard, prenez la carte NFC Pro ou un pack."),
    c("nom", "Nom"), c("metier", "Métier ou titre"), c("entreprise", "Entreprise"), c("telephone", "Téléphone", { type: "tel", autocomplete: "tel", maxlength: 30 }), c("email", "Email", { type: "email", inputmode: "email", autocapitalize: "none", autocomplete: "email", maxlength: 120 }), c("site", "Site internet", url), c("adresse", "Adresse", { maxlength: 200 }), c("avis", "Lien de vos avis Google", url), c("rdv", "Lien de prise de rendez-vous", url), c("instagram", "Instagram", { maxlength: 120, autocapitalize: "none" }), c("message", "Quelques mots sur vous", { lignes: 3, maxlength: 240, enterkeyhint: "enter" }),
    repli("sous", "Autres réseaux", null, () => [["facebook", "Facebook", 200], ["linkedin", "LinkedIn", 200], ["tiktok", "TikTok", 120]].map(([k, l, n]) => c(k, l, { maxlength: n, autocapitalize: "none" }))),
    h("div.images-contact", null, img("photoId", "Votre photo", "Votre visage ou votre logo.", 600, true), img("couvertureId", "L'image du haut", "Votre salon, votre atelier, une réalisation.", 1400)),
    h("div.ch", null, h("span.titre", null, "La couleur de la page"), h("div.rang", null, bout("Comme " + MA, () => E.contact("couleur", ""), "bout", { maj: (n) => { n.setAttribute("aria-pressed", !p().couleur); } })), choix("La couleur de la page", TEINTES_PAGE.map(([v, dit]) => [v, "", { dit, titre: dit, style: "--t:" + v }]), () => p().couleur, (v) => E.contact("couleur", v), "teintes"))];
}
function quantite() {
  const mettre = (n) => E.changer({ qte: Math.max(1, Math.min(500, n | 0 || 1)) });
  return [h("div.nb", null, h("button", { type: "button", "aria-label": "Un de moins", onclick: () => mettre(E.qte - 1) }, "−"), h("input", { type: "text", inputmode: "numeric", "aria-label": "Quantité", maxlength: 3, oninput: (e) => { const n = parseInt(e.target.value, 10); if (n) mettre(n); }, onblur: () => setTimeout(vif), maj: (n) => { if (n !== document.activeElement) n.value = E.qte; } }), h("button", { type: "button", "aria-label": "Un de plus", onclick: () => mettre(E.qte + 1) }, "+"), h("span", { maj: (n) => texte(n, E.qte > 1 ? `${euros(E.prix().unit)} l'unité` : "") })),
    h("p.aide", { maj: (n) => { const x = E.prix(); texte(n, [x.palier, ...x.off.next].filter(Boolean).join(". ")); n.hidden = !n.textContent; } }),
    P.noms_multiples && objet && h("div", { maj: (n) => { const o = E.qte > 1; if (n._o === o) return; n._o = o; n.replaceChildren(...(o ? [champ({ id: "noms", libelle: "Un nom par carte", aide: "(facultatif, un par ligne ; sinon le même nom partout)", lignes: 3, maxlength: 2200, enterkeyhint: "enter", lire: () => E.cfg.noms.join("\n"), ecrire: (v) => E.scan({ noms: v.split("\n").map((x) => x.slice(0, 40)).filter((x) => x.trim()).slice(0, 50) }) })] : [])); } }),
    P.addons.length > 0 && h("div", null, h("h2", null, "En plus ?"), P.addons.map((a) => ouiNon(a.name, "+" + euros(a.price_cents), () => E.addons.includes(a.id), (v) => E.changer({ addons: v ? [...E.addons, a.id] : E.addons.filter((i) => i !== a.id) }))))];
}

/* ---------- livraison ---------- */
function ecranOu() {
  return [choix("Livraison ou retrait", [["ship", "Livraison", { sous: "Chez vous ou à votre travail." }], ["pickup", "Retrait à l'atelier", { sous: "Vous venez chercher votre commande." }]], () => E.livraison, (v) => E.changer({ livraison: v }), "choix duo", avecDetail),
    h("div", { maj: (n) => { const a = E.adresse, cle = E.livraison + a.manuel + (a.choix?.label ?? ""); if (n._c === cle) return; n._c = cle; n.replaceChildren(...(E.livraison === "ship" ? adresse() : [])); vif(); } })];
}
function adresse() {
  const a = E.adresse, met = (o) => E.changer({ adresse: { ...E.adresse, ...o } }), complement = () => champ({ id: "complement", libelle: "Étage, bâtiment, interphone", aide: "(facultatif)", maxlength: 120, autocomplete: "address-line2", lire: () => E.adresse.complement, ecrire: (v) => met({ complement: v }) });
  if (a.manuel) { const m = (k, libelle, p) => champ({ id: k, libelle, lire: () => E.adresse.m[k], ecrire: (v) => met({ m: { ...E.adresse.m, [k]: v } }), ...p });
    return [m("rue", "Numéro et rue", { maxlength: 150, autocomplete: "address-line1" }), complement(), m("cp", "Code postal", { maxlength: 12, autocomplete: "postal-code", inputmode: /^france$/i.test(a.m.pays.trim()) ? "numeric" : "text" }), m("ville", "Ville", { maxlength: 80, autocomplete: "address-level2" }), m("pays", "Pays", { maxlength: 60, autocomplete: "country-name" }), bout("Chercher l'adresse automatiquement", () => { met({ manuel: false }); viserChamp("adresse"); }, "lien")]; }
  const manuel = bout("Remplir l'adresse à la main", () => { const c = E.adresse.choix; met({ manuel: true, ...(c ? { m: { rue: c.rue, cp: c.cp, ville: c.ville, pays: c.pays } } : {}) }); viserChamp("rue"); }, "lien");
  if (a.choix) return [h("div.choisie", { role: "status" }, h("span", null, `${a.choix.rue}, ${a.choix.cp} ${a.choix.ville}`), bout("Modifier", () => { met({ q: a.choix.label ?? "", choix: null }); viserChamp("adresse"); }, "lien")), complement(), manuel];
  let l = [], i = 0; const DEBUT = "Écrivez le début, puis touchez la bonne adresse dans la liste.", liste = h("ul", { id: "adresses", role: "listbox", "aria-label": "Adresses proposées", hidden: true }), info = h("p.aide", { role: "status" }, DEBUT);
  const prendre = (x) => { document.activeElement?.blur?.(); met({ choix: x, q: "" }); setTimeout(() => $("#suite").focus({ preventScroll: true }), 50); };
  const peindreListe = () => { liste.hidden = !l.length; liste.replaceChildren(...l.map((x, k) => h("li", { id: "adr-" + k, role: "option", "aria-selected": k === i, onmousedown: (e) => e.preventDefault(), onclick: () => prendre(x) }, x.label))); n.setAttribute("aria-expanded", l.length > 0); if (l.length) n.setAttribute("aria-activedescendant", "adr-" + i); else n.removeAttribute("aria-activedescendant"); };
  const chercher = rechercheAdresse((s, r) => { l = r; i = 0; peindreListe(); texte(info, s === "charge" ? "Recherche…" : s === "vide" ? "Aucune adresse trouvée. Vérifiez, ou remplissez-la à la main." : s === "erreur" ? "La recherche ne répond pas. Remplissez l'adresse à la main." : r.length ? "Touchez la bonne adresse." : DEBUT); if (r.length && n.isConnected && (etroit.matches || couche())) scrollBy({ top: (couche() ? n : b).getBoundingClientRect().top - hautLibre() - 6, behavior: "instant" }); });
  const b = champ({ id: "adresse", libelle: "Votre adresse", role: "combobox", "aria-autocomplete": "list", "aria-expanded": false, "aria-controls": "adresses", placeholder: "Ex. : 8 rue des Lilas, Vannes", lire: () => E.adresse.q, ecrire: (v) => { met({ q: v }); chercher(v); },
    onkeydown: (e) => { if (!l.length) return; if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); i = (i + (e.key === "ArrowDown" ? 1 : -1) + l.length) % l.length; peindreListe(); } else if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); prendre(l[i]); } else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); l = []; peindreListe(); } } }), n = b.querySelector("input");
  if (a.q.trim().length > 2) chercher(a.q); return [h("div.adr", null, b, liste, info), manuel];
}

/* ---------- coordonnées, récapitulatif, paiement ---------- */
function ecranVous() {
  const c = (k, id, libelle, p) => champ({ id, libelle, lire: () => (k === "nom" ? E.nomClient() : k === "tel" ? E.telClient() : E.client[k]), ecrire: (v) => E.changer({ client: { ...E.client, [k]: v } }), ...p });
  return [h("p.aide", { maj: imprimeBref }), c("email", "email", "Votre email", { aide: "(pour la photo et le suivi)", type: "email", inputmode: "email", autocomplete: "email", autocapitalize: "none", spellcheck: false, maxlength: 120 }), c("nom", "client-nom", "Votre nom", { aide: E.livraison === "ship" ? "(sur le colis)" : "", autocomplete: "name", maxlength: 100 }), c("tel", "client-tel", "Votre téléphone", { aide: "(facultatif)", type: "tel", autocomplete: "tel", maxlength: 30, enterkeyhint: "done" }),
    h("div.recap.imprime", { maj: imprimes }), h("div.recap", { maj: recap }), cadeau(), repli("plus", "Un code ou un message ?", () => E.promo, () => [champ({ id: "promo", libelle: "Code promo ou parrainage", maxlength: 40, autocapitalize: "characters", lire: () => E.promo, ecrire: (v) => E.changer({ promo: v.toUpperCase() }) }), champ({ id: "notes", libelle: "Votre message pour l'atelier", lignes: 3, maxlength: 1000, enterkeyhint: "enter", lire: () => E.notes, ecrire: (v) => E.changer({ notes: v }) })], Boolean(E.promo || E.notes)),
    mention(), donnees.politique && h("p.aide", null, donnees.politique), donnees.stripe && $("#t-payer").content.cloneNode(true), mentionCgv()];
}
const mentionCgv = () => h("p.cgv", null, donnees.stripe ? "En payant, vous acceptez nos " : "En validant, vous acceptez nos ", h("a", { href: "/legal/cgv", target: "_blank", rel: "noopener" }, "conditions de vente"), ".");
/** Mot pour mot ce qui sera imprimé, face par face : c'est la dernière relecture avant de payer. */
const NOMS_FACES = { carte: ["Devant", "Au dos"], porte_cle: ["Devant", "Au dos"], support: ["Devant", "Au dos"], presentoir: ["Sur la plaque", "Au dos"], souvenir: ["Devant", "Au dos"] };
function imprimes(n) {
  n.hidden = !objet && !E.perso.trim(); if (!objet) return n.replaceChildren(h("h2", null, "Votre demande"), h("p", null, h("b", null, E.perso.trim())));
  const c = E.cfg, noms = E.noms(), reste = E.qte - noms.length, ecrit = (t) => h("b", null, "«\u00a0" + t + "\u00a0»"), zones = (f) => dernier?.[f].zones ?? (f === "recto" ? ["nom", "ligne2", "ligne3"].slice(0, E.lignes()).map((id) => ({ id })) : []);
  const face = (f, i) => { const z = zones(f), a = (id) => z.some((x) => x.id === id), t = (k) => (c[k] ?? "").trim(), appel = (dernier?.[f].appel ?? "").trim();
    const l = [a("nom") && reste > 0 && t("nom") && ecrit(t("nom")), ...["ligne2", "ligne3"].map((k) => a(k) && t(k) && ecrit(t(k))), a("appel") && appel && ecrit(appel), a("dessin") && !c.logoId && c.picto !== "aucun" && `un dessin (${c.picto === "monogramme" ? "sigle SHW" : (C.PICTOS[c.picto] ?? "").toLowerCase()})`,
      c.logoId && (a("logo") || (i === 0 && !zones("verso").some((x) => x.id === "logo"))) && "votre logo", a("etoiles") && "cinq étoiles", i === 0 && c.braille && `en braille « ${c.brailleTexte.trim() || (noms.length ? "le nom de chacun" : t("nom"))} »`, a("onde") && "le symbole sans contact", a("qr") && "un QR code"].filter(Boolean);
    return l.length > 0 && h("p", null, NOMS_FACES[objet][i] + " : ", l.flatMap((x, k) => (k ? [", ", x] : [x])), "."); };
  const doute = [...new Set(avis.filter((x) => /^(nom|ligne)/.test(x.champ)).map((x) => x.texte.trim()))];
  n.replaceChildren(...[h("h2", null, "Ce qui sera imprimé"), face("recto", 0), noms.length > 0 && h("p", null, (reste > 0 ? `Sur ${noms.length} des ${E.qte} exemplaires, un autre nom : ` : "Un nom par exemplaire : "), noms.flatMap((x, k) => (k ? [", ", ecrit(x)] : [ecrit(x)])), "."), face("verso", 1), ...doute.map((t) => h("p.alerte", null, t)),
    pack && h("p.aide", null, "Les mêmes mots sont repris sur tout le pack ; sur les plus petits objets, seulement le nom."), bout("Corriger", () => aller(questions.includes("nom") ? "nom" : questions[0]), "lien")].filter(Boolean));
}
/** En haut du dernier écran, juste les mots imprimés ; le détail face par face est sous les champs à remplir. */
function imprimeBref(n) { const d = h("div"); imprimes(d); const l = [...d.querySelectorAll("b")].map((b) => b.textContent).filter((t) => !/approchez votre téléphone/i.test(t)); n.hidden = !objet || !l.length; n.replaceChildren("Imprimé : ", h("b", null, l.slice(0, 3).join(", ")), l.length > 3 ? "…" : ""); }
function recap(n) {
  const x = E.prix(), l = (a, b, cl) => h("div" + (cl ? "." + cl : ""), null, h("span", null, a), h("span", null, b)), c = E.cfg && C.couleurs(E.cfg);
  n.replaceChildren(...[l((E.qte > 1 ? E.qte + " × " : "") + P.name, [x.base < x.avant && h("s", null, euros(x.avant * E.qte)), euros(x.base * E.qte)]),
    c && h("p.aide", null, [unicolore() ? c.fond.nom : `${c.fond.nom} et ${c.accent.nom.toLowerCase()}`, E.cfg.contact.mode === "lien" ? "ouvre votre lien" : "ouvre votre page de contact"].filter(Boolean).join(", ") + "."),
    x.opt > 0 && l("En plus", "+" + euros(x.opt * E.qte)), x.supp > 0 && l("Couleur spéciale et options", "+" + euros(x.supp * E.qte)), x.off.discountCents > 0 && l(x.off.offerLabel, "−" + euros(x.off.discountCents), "gain"), ...x.off.gifts.map((g) => l(g, "offert", "gain")), l("Total", euros(x.total), "tot"), E.promo.trim() && h("p.code", { role: "status" }, `Code ${E.promo.trim()} : la réduction est calculée à l'étape suivante, avant de payer.`),
    h("p.aide", null, `Fabrication à la commande, en ${P.lead_days} jour${P.lead_days > 1 ? "s" : ""} environ. ${donnees.stripe ? "Paiement sécurisé" : "Paiement à la remise"}. Satisfait ou refait.`)].filter(Boolean));
}
const cadeau = () => h("div", { maj: (n) => { const x = E.prix(), p = x.off.paliersCadeau.find((y) => !y.atteint); n.hidden = !p; if (p) n.replaceChildren(h("p.aide", null, `${p.label} dès ${court(p.minTotalCents)} : encore ${court(p.minTotalCents - x.brut)}.`), h("div.jauge", null, h("i", { style: `width:${Math.min(100, x.brut * 100 / p.minTotalCents)}%` }))); } });
let envoi = false, refus = "";
async function payer() {
  if (envoi) return; envoi = true; refus = ""; barre(); E.garder(); suivre("commande_debut", { valeur: E.prix().total });
  try { const url = await commander(E.commande()); if (/\/confirmed\//.test(url)) E.nouvelEssai();   // commande terminée (payée, ou paiement à la remise) : la prochaine en sera une nouvelle
    if (/[?&]paid=1/.test(url)) { envoi = false; barre(); return dejaPayee(url); } S3?.etape("merci"); setTimeout(() => { location.href = url; }, S3 && !calme.matches ? 350 : 0); }
  catch (e) { envoi = false; refus = e.message; if (/\bcode\b|parrain/i.test(refus)) $$("#ecran details.plus").forEach((d) => { d.open = true; }); barre(); }
}
/** Même dessin déjà réglé : on le dit, et racheter reste possible en un toucher. */
const dejaPayee = (url) => ouvrirDlg(h("div", null, h("h2", null, "Cette commande est déjà payée"), h("p.aide", null, "Vous n'avez rien à régler de plus. Vous pouvez aussi en commander une autre, identique."), h("div.rang", null, h("a.bout.plein2", { href: url }, "Voir ma commande"), bout("En commander une autre", () => { fermerDlg(); setTimeout(payer, 60); }))));
addEventListener("pageshow", (e) => { if (e.persisted) { envoi = false; barre(); } });

/* ---------- la barre du prix ---------- */
const totalN = $("#total"), detailN = h("span.info-paie"), alarme = h("p.alerte", { role: "alert" }), retour = bout("Retour", () => reculer(), "bt.vide"), suite = h("button.bt.go", { type: "button", id: "suite", onclick: () => avancer() }), cgv = mentionCgv();
$(".achat .prix").append(detailN); $("#payer").onclick = () => versPaiement();
/* sous « Payer 25 € », une petite ligne alterne : livraison, puis paiement sécurisé. Le mot « Payer » et le prix ne bougent jamais. */
let infoPrix = "", securise = false, survol = false; const direInfo = () => { const t = donnees.stripe && (securise || survol) ? "Paiement sécurisé par Stripe" : infoPrix; $$(".info-paie").forEach((n) => texte(n, t)); };
if (!calme.matches) setInterval(() => { if (!document.hidden) { securise = !securise; direInfo(); } }, 5000);
for (const [t, v] of [["pointerover", true], ["pointerout", false]]) document.addEventListener(t, (e) => { if (e.pointerType === "mouse" && e.target.closest?.("#payer,.payer-plein")) { survol = v; direInfo(); } }); $("#achat").prepend(alarme); $("#achat").append(retour, suite, cgv);
function barre() {
  const x = E.prix(), fin = ecran === "vous", c = E.cfg && Object.values(C.couleurs(E.cfg)).find((y) => C.FINITIONS[y.finition].supplement); texte(totalN, court(x.total));
  infoPrix = x.supp > 0 ? `dont ${court(x.supp * E.qte)} : ${c ? c.nom.toLowerCase() + (x.supp > C.FINITIONS[c.finition].supplement ? " et options" : "") : "options"}` : E.qte > 1 ? `les ${E.qte}, ` + (E.livraison === "ship" ? "livraison offerte" : "retrait à l'atelier") : [E.livraison === "ship" ? "Livraison offerte en France" : "Retrait à l'atelier", ...x.off.gifts].join(", "); direInfo();
  retour.hidden = ecran === SUITE[0]; $("#payer").hidden = fin; texte(suite, envoi ? "Un instant…" : fin ? (donnees.stripe ? "Payer " + court(x.total) : "Valider ma commande") : "Suivant"); suite.disabled = envoi; cgv.hidden = !fin; texte(alarme, refus);
}

/* ---------- avancer, reculer, historique du navigateur ---------- */
const champsDe = (k) => ECRANS[k].champs ?? [], ecranDe = (ch) => (ch.startsWith("p-") ? "photos" : ch === "ligne2" && !presentoir && !souvenir ? "metier" : SUITE.find((k) => champsDe(k).includes(ch)) ?? questions.at(-1));
const cherche = (ch) => { const z = plein ? $("#plein") : $("#ecran"); return z.querySelector(`[data-champ="${ch}"]`) ?? z.querySelector(`[data-alerte="${ch}"]`); };
function viserChamp(ch) { requestAnimationFrame(() => { const pli = ch.startsWith("p-") || ch === "pastille" ? $$("#ecran details.plus") : []; pli.forEach((d) => { d.open = true; }); setTimeout(() => { const n = cherche(ch); if (!n) return; n.focus?.({ preventScroll: true }); n.scrollIntoView({ block: "center", behavior: calme.matches ? "auto" : "smooth" }); }, pli.length ? 60 : 0); }); }
const AVANT = { photos: ["dessin"], ou: ["dessin", "scan"], vous: ["dessin", "scan", "adresse"], payer: ["dessin", "scan", "adresse", "client"] };
/** Vrai si on peut passer ; sinon la page dit quoi faire et y conduit. */
function verifier(vers) {
  compter(); const l = AVANT[vers] ? [...AVANT[vers].flatMap((q) => E.manque(q)), ...avis.filter((p) => !p.avis)] : pbs.filter((p) => !p.avis && champsDe(ecran).includes(p.champ)); if (!l.length) return true;
  const p = l[0], k = ecranDe(p.champ); E.montrer.add(p.champ); if (k !== ecran) aller(k); vif(); viserChamp(p.champ); refus = cherche(p.champ) ? "" : p.texte; barre(); return false;
}
/** Logo déjà donné : on ne le redemande pas. */
const ecranApres = (k) => { const s = SUITE[SUITE.indexOf(k) + 1]; return s === "dessin" && P.logo_client && E.cfg.logoId ? ecranApres(s) : s; };
function avancer() { if (ecran === "vous") { if (verifier("payer")) payer(); return; } const k = ecranApres(ecran); if (verifier(k)) aller(k); }
/** « Payer 25 € » : toujours là, mène à la prochaine étape qui manque (photos, livraison, coordonnées). Une vraie personne touchait le prix pour continuer (19/12). */
const versPaiement = () => { const k = etapeDe(ecran) === "dessin" ? "photos" : SUITE[SUITE.indexOf(ecran) + 1]; if (k && verifier(k)) aller(k); };
/** Même chose depuis le plein écran : on en sort d'abord, l'historique reste juste. */
const quitterPleinVers = () => { addEventListener("popstate", () => setTimeout(versPaiement, 0), { once: true }); history.back(); };
let profondeur = 0; const sensVers = (k) => (SUITE.indexOf(k) < SUITE.indexOf(ecran) ? -1 : 1);
const empiler = (x) => { profondeur++; history.pushState({ shw: 1, k: ecran, n: profondeur, ...(plein ? { plein: 1 } : {}), ...x }, ""); };
function aller(k) { if (k === ecran) return; const s = sensVers(k); empiler({ k }); changer(k, s); }
/** Retour : la question d'avant, même quand on est venu tout droit par un raccourci. */
function reculer() { if (profondeur > 0) return history.back(); const k = SUITE[Math.max(0, SUITE.indexOf(ecran) - 1)]; history.replaceState({ shw: 1, k, n: 0 }, ""); changer(k, -1); }
addEventListener("popstate", (e) => { const s = e.state?.shw ? e.state : { k: SUITE[0], n: 0 }; profondeur = s.n; if (!$("#tel").hidden && !s.tel) rangerTel(); if ($("#dlg").open && !s.dlg) $("#dlg").close(); if (Boolean(s.plein) !== plein) basculer(Boolean(s.plein)); if (s.k !== ecran && SUITE.includes(s.k)) changer(s.k, sensVers(s.k)); });

/** Un défaut du dessin qui se règle à une autre question (deux couleurs trop proches choisies en plein écran…) : dit ici, avec le chemin. */
const ailleurs = () => h("div", { maj: (n) => { const p = pbs.find((x) => !x.avis && ICI.test(x.texte) && SUITE.includes(ecranDe(x.champ)) && etapeDe(ecranDe(x.champ)) === "dessin" && !$("#ecran")?.querySelector(`[data-champ="${x.champ}"],[data-alerte="${x.champ}"]`)), cle = p?.texte ?? ""; if (n._c === cle) return; n._c = cle; n.hidden = !p; n.replaceChildren(...(p ? [h("p.alerte", { role: "status" }, p.bref ?? p.texte), p.champ === "style" ? bout(p.remede.texte, p.remede.faire) : bout("Corriger maintenant", () => { E.montrer.add(p.champ); aller(ecranDe(p.champ)); viserChamp(p.champ); })] : [])); } });
function changer(k, sens = 1, premier) {
  ecran = k; refus = ""; const e = ECRANS[k], et = etapeDe(k), val = (x) => (typeof x === "function" ? x() : x), dessin = et === "dessin" && objet; document.body.dataset.etape = et; document.body.dataset.ecran = k; photosVues = true; verso = false;
  const titre = h("h2.question", { tabindex: -1 }, val(e.titre).replace(" ?", "\u00a0?")), aide = val(e.aide), n = $("#ecran");
  n.replaceChildren(h("div.entre", { style: `--sens:${sens}` }, k !== SUITE[0] && bout("Retour", () => reculer(), "lien retour2"), titre, aide && h("p.aide", null, aide), dessin && ailleurs(), val(e.corps),
    dessin && k !== questions.at(-1) && h("div.rang", { maj: (x) => { x.hidden = !(E.saisi.nom ?? "").trim() || E.manque("dessin").length > 0; } }, bout("C'est fini, voir mes photos", () => { if (verifier("photos")) aller("photos"); })),
    dessin && h("div.rang.mobile", null, bout("Modifier en touchant " + LA, () => entrer())), dessin && reglages()));
  const j = ETAPES.findIndex(([x]) => x === et); $("#etapes").replaceChildren(...ETAPES.map(([c, l], i) => h("li", null, h("button" + (i < j ? ".fait" : ""), { type: "button", "aria-current": c === et ? "step" : undefined, onclick: () => { const cible = c === "dessin" ? questions[0] : c === "photos" ? "photos" : "ou"; if (c !== et && (i < j || verifier(cible))) aller(cible); } }, l))));
  compter(); barre(); if (S3) { S3.etape(et); S3.viser(null); S3.face("recto"); } photos.planifier({ presse: et !== "dessin" }); peindrePhotos(); vif(); placer(); peindre();
  if (premier) return; scrollTo({ top: $("#creer").offsetTop, behavior: "instant" }); const vide = { ou: "adresse", vous: "email" }[k] ?? (k === "nom" && !doigt.matches ? "nom" : ""), c = vide ? cherche(vide) : null;
  if (c?.matches("input") && !c.value && c.getBoundingClientRect().bottom < $("#achat").getBoundingClientRect().top) c.focus({ preventScroll: true }); else titre.focus({ preventScroll: true });
}
document.addEventListener("keydown", (e) => {
  const g = e.target.closest?.("[role=radiogroup]"), d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (g && d) { e.preventDefault(); const b = reponses(g), n = b[(b.indexOf(e.target.closest("[role=radio]")) + d + b.length) % b.length]; n.focus(); n.click(); return; }
  if (e.key === "Enter" && e.target.matches?.("input[data-champ]")) { e.preventDefault(); const l = [...e.target.closest("#ecran,.tiroir").querySelectorAll("input[data-champ],textarea[data-champ]")].filter((x) => x.offsetParent), s = l[l.indexOf(e.target) + 1]; if (s) s.focus(); else if (plein) fermerTiroir(); else { e.target.blur(); avancer(); } return; }
  if (e.key === "Escape" && !e.defaultPrevented && !$("#dlg").open) { if (!$("#tel").hidden) { e.preventDefault(); history.back(); } else if (plein) { e.preventDefault(); if (element) fermerTiroir(); else history.back(); } return; }
  if ((e.ctrlKey || e.metaKey) && /^[zy]$/i.test(e.key) && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) { e.preventDefault(); if (e.key.toLowerCase() === "y" || e.shiftKey) E.retablir(); else E.annuler(); }
});

/* ---------- la scène : 2D tout de suite, 3D si elle est prête ---------- */
const scene = $("#scene"), plat = $("#plat"), dedans = h("div"); plat.append(dedans); let S3 = null, F = null /* « Comment il est fait » */, bouge = false, verso = false, zoom2 = 1, cible = null, dernier = null, tour = 0; window.SHW = window.SHW_SCENE(scene);
async function peindre() {
  if (!E.cfg) { const src = C.productImage(P.category, P.image_url, P.code); if (!dedans.firstChild && src) dedans.append(h("img", { src, alt: "", style: "width:100%;height:100%;object-fit:contain" })); return; }
  const t = ++tour, c = commeImprime(JSON.parse(JSON.stringify(E.cfg))), cs = C.couleurs(c), neutre = (x) => /^#(f4f2ee|1d1d1f|ffffff|efe6d2|ecebe6)$/i.test(x.hex); R.style.setProperty("--teinte", neutre(cs.accent) ? cs.fond.hex : cs.accent.hex);
  plat.setAttribute("aria-label", `${VOTRE} : ${[c.nom, c.ligne2, c.ligne3].filter(Boolean).join(", ")}. ${cs.fond.nom}${c.unicolore ? "" : " et " + cs.accent.nom.toLowerCase()}.`);
  try {
    await Compose.charger(c); if (t !== tour) return; const o = { logo: logoDe(c) };
    dernier = { recto: Compose.composer(c, { ...o, face: "recto" }), verso: Compose.composer(c, { ...o, face: "verso" }), couleurs: cs };
    const ou = document.activeElement, ecrit = ou?.value ? ZONE[ou.dataset?.champ] : undefined;      // à l'ouverture, l'objet garde la face montrée sur la fiche ; il se tourne quand on écrit
    if (ecrit && etapeDe(ecran) === "dessin" && verso !== (faceDe(ecrit) === "verso")) { verso = !verso; S3?.face(verso ? "verso" : "recto"); }
    else if (ecrit && bouge && !plein && S3) { S3.viser(null); S3.recentrer(); }      // l'objet a pu rester sur la tranche : on écrit en le voyant de face
    remarquer(c, o);
    if (S3) S3.montrer(dernier); else { dedans.innerHTML = Compose.svg(c, { ...o, face: verso ? "verso" : "recto" }); viser2(); }
    F?.montrer(dernier, c, o.logo);
    if (ecran === "vous") vif();
  } catch (e) { console.error("[créer] dessin", e); }
}
/** Ce que le dessin signale : dit à côté du texte concerné, avec la solution quand une écriture étroite suffit. L'atelier relit de toute façon la photo. */
function remarquer(c, o) {
  const lire = (x) => x.recto.alertes.concat(x.verso.alertes), l = (E.saisi.nom ?? "").trim() ? lire(dernier) : [], cle = l.map((x) => x.champ + x.texte).join(); if (remarquer.cle === cle) return; remarquer.cle = cle;
  const dos = (x) => x.coupe && x.champ === "appel" && !presentoir && E.modeleOutil;      // carte-outil (dénudeur) : avec certains styles et couleurs, la phrase du dos tombe sur l'outil ; le style d'origine convient toujours
  avis = l.map((x) => (dos(x) ? { champ: "style", avis: false, texte: "Avec ce style et ces couleurs, la phrase du dos serait coupée au bord.", remede: { texte: "Reprendre le style d'origine", faire: () => E.modele(E.modeleOutil) } } : { champ: x.champ, avis: !x.coupe, texte: x.texte, ...(x.coupe ? { remede: { texte: "Nous écrire : on s'en occupe", faire: () => { location.href = "/services#contact-carte"; } } } : {}) })); compter(); vif(); const t = tour, a = avis.find((x) => /trop long/.test(x.texte) && /^(nom|ligne)/.test(x.champ)); if (!a || c.police === "bebas") return;
  setTimeout(async () => { const n = { ...c, police: "bebas" }; try { await Compose.charger(n); if (t !== tour || lire({ recto: Compose.composer(n, { ...o, face: "recto" }), verso: Compose.composer(n, { ...o, face: "verso" }) }).some((x) => x.champ === a.champ && x.bloquant)) return; a.texte += " "; a.remede = { texte: "Prendre une écriture plus étroite", faire: () => E.modifier("police", (y) => { y.police = "bebas"; E.choisi.police = true; }) }; vif(); } catch { /* la phrase seule suffit */ } }, 400);
}
let glisse = [0, 0], tire = false;
/** Sans 3D : agrandir, c'est rapprocher le dessin de l'élément choisi. Zones en mm, coin bas gauche ; dessin en centièmes de mm, Y vers le bas. */
function viser2() {
  const g = dedans.querySelector("svg"); if (S3 || !dernier || !g) return; const v = g.viewBox.baseVal, z = cible && dernier[verso ? "verso" : "recto"].zones.find((x) => x.id === cible), k = zoom2 * (z ? Math.min(2, Math.max(1.15, .62 * v.width / Math.max(z.w * 100, 800))) : 1), e = Math.min(dedans.clientWidth / v.width, dedans.clientHeight / v.height) * k;
  const dx = z ? v.x + v.width / 2 - (z.x + z.w / 2) * 100 : 0, dy = z ? v.y + v.height / 2 + (z.y + z.h / 2) * 100 : 0; const bx = dedans.clientWidth * (k - 1) / 2 + Math.abs(dx * e), by = dedans.clientHeight * (k - 1) / 2 + Math.abs(dy * e); glisse = [Math.max(-bx, Math.min(bx, glisse[0])), Math.max(-by, Math.min(by, glisse[1]))];
  dedans.style.transform = k === 1 ? "" : `translate(${dx * e + glisse[0]}px,${dy * e + glisse[1]}px) scale(${k})`;
}
/** La page dit à l'objet où il y a de la place. */
let imagePlacer = 0, enteteVu = true; const couvert = () => $("#barre").getBoundingClientRect().bottom - Math.max(0, scene.getBoundingClientRect().top) > 30, entete = () => (enteteVu = couvert());   // sur téléphone l'en-tête part avec la page : l'objet prend sa place
function placer() {
  cancelAnimationFrame(imagePlacer); imagePlacer = requestAnimationFrame(() => {
    const b = scene.getBoundingClientRect(), boite = (s) => { const n = $(s); return n && n.offsetParent !== null && getComputedStyle(n).visibility !== "hidden" ? n.getBoundingClientRect() : null; }; let x0 = 0, x1 = b.width, y0 = 0, y1 = b.height;
    if (plein) { const d = boite(".vue.dessus"), v = boite(".vue.zoom"), t = boite(".tiroir"); if (d) y0 = d.bottom - b.top; if (t && t.left > b.width * .35) x1 = t.left - b.left; else if (t) y1 = t.top - b.top; if (v) y1 = Math.min(y1, v.top - b.top); }
    else { const g = boite("#gestes"), fixe = getComputedStyle(scene).position === "fixed"; if (fixe) x1 = $("#feuille").getBoundingClientRect().left; y0 = R.classList.contains("clavier") && !fixe ? 0 : innerHeight < 560 && fixe ? 0 : fixe ? 80 : entete() ? 60 : 8; const a = boite("#attente"); if (a) y0 = Math.max(y0, a.bottom - b.top); if (g) y1 = g.top - b.top; if (fixe && R.classList.contains("clavier")) y1 = Math.min(y1, vv.offsetTop + vv.height); }
    const m = Math.min(22, b.width * .03), r = { x: x0 + m, y: y0 + 4, w: Math.max(40, x1 - x0 - 2 * m), h: Math.max(40, y1 - y0 - 10) };
    for (const n of [plat, $("#photos"), $(".fab-coupe")]) if (n) Object.assign(n.style, { left: r.x + "px", top: r.y + "px", width: r.w + "px", height: r.h + "px" }); plat.style.padding = `${Math.min(r.h * .08, 60)}px ${Math.min(r.w * .07, 70)}px`; viser2();
    S3?.cadrer({ x: r.x / b.width, y: r.y / b.height, w: r.w / b.width, h: r.h / b.height });
  });
}
const G = { annuler: (d) => bout("Annuler", () => E.annuler(d), "g", { maj: (n) => { n.disabled = !E.peutAnnuler(d); n.hidden = n.disabled && !E.peutRetablir(d); } }), retablir: (d) => bout("Rétablir", () => E.retablir(d), "g", { maj: (n) => { n.disabled = !E.peutRetablir(d); n.hidden = n.disabled; } }), retourner: () => bout("Voir le dos", retourner, "g", { maj: (n) => texte(n, verso ? "Voir le devant" : "Voir le dos") }) };
function retourner() { verso = !verso; cible = null; if (S3) { S3.viser(null); S3.face(verso ? "verso" : "recto"); } else peindre(); vif(); placer(); }
function gestes() {
  const et = etapeDe(ecran), g = $("#gestes"), pretes = ecran === "photos" && photos.etat === "pret", cle = et + pretes + photosVues + bouge; if (g._c === cle || !objet) return; g._c = cle;
  g.replaceChildren(...(et === "dessin" ? [bout("Modifier en touchant " + LA, () => entrer(), "fort"), bouge && bout("Recentrer", recentrer), G.retourner(), G.annuler(), G.retablir()].filter(Boolean) : [pretes && bout(photosVues ? "Voir en 3D" : "Voir les photos", () => { photosVues = !photosVues; peindrePhotos(); placer(); }), !(pretes && photosVues) && G.retourner(), G.annuler(et), G.retablir(et)].filter(Boolean))); $("#attente").hidden = ecran !== "photos" || pretes;
}
let vueId = "trois_quarts";
function peindrePhotos() {
  gestes(); const n = $("#photos"), ok = ecran === "photos" && photosVues && !F?.actif() && photos.etat === "pret" && photos.vues.length > 0; n.hidden = !ok; scene.toggleAttribute("data-photos", ok); S3?.cacher?.(ok); if (!ok) return;   // la photo exacte remplace l'objet dessiné, qui dépasserait derrière
  const l = photos.vues, v = l.find((x) => x.id === vueId) ?? l[0], cle = l.map((x) => x.src).join() + v.id; if (n._c === cle) return; n._c = cle;
  n.replaceChildren(h("button.grande", { type: "button", "aria-label": `Agrandir la photo : ${v.nom}`, onclick: () => agrandir(v.id) }, h("img", { src: v.src, alt: `${VOTRE}, photo exacte, ${v.nom.toLowerCase()}`, onerror: () => { photosVues = false; peindrePhotos(); placer(); } }), h("span", null, v.nom)),
    choix("Les photos", l.map((x) => [x.id, x.nom, { dit: x.nom, src: x.src }]), () => v.id, (k) => { const tenu = n.contains(document.activeElement); vueId = k; suivre("vue_photo", { detail: k }); peindrePhotos(); if (tenu) $(`#photos [data-v="${k}"]`)?.focus(); }, "mini", (_l, p) => h("img", { src: p.src, alt: "" })));
}
function agrandir(id) {
  const l = photos.vues, boite = h("div"), mettre = (p) => { const i = (l.findIndex((x) => x.id === id) + p + l.length) % l.length, v = l[i]; id = v.id; boite.replaceChildren(h("h2", null, v.nom), h("img.photo-large", { src: v.src, alt: `${VOTRE}, ${v.nom.toLowerCase()}` }), h("div.rang", null, bout("Photo précédente", () => mettre(-1)), bout("Photo suivante", () => mettre(1)), bout("Fermer", fermerDlg, "bout.plein2"))); };
  suivre("zoom"); mettre(0); ouvrirDlg(boite, true); $("#dlg").onkeydown = (e) => { if (e.key === "ArrowRight") mettre(1); if (e.key === "ArrowLeft") mettre(-1); };
}
function ouvrirDlg(n, vaste) { const d = $("#dlg"); d.onkeydown = null; d.className = vaste ? "vaste" : ""; d.replaceChildren(n); d.setAttribute("aria-label", n.querySelector("h2")?.textContent ?? ""); empiler({ dlg: 1 }); d.showModal(); }
const fermerDlg = () => { if (history.state?.dlg) history.back(); else $("#dlg").close(); }; $("#dlg").addEventListener("cancel", (e) => { e.preventDefault(); fermerDlg(); }); $("#dlg").addEventListener("click", (e) => { if (e.target === e.currentTarget) fermerDlg(); });

/* ---------- plein écran : toucher un élément, le régler sous le pouce ---------- */
let plein = false, element = null, rendre = null, replie = false;
const ZONE = { nom: "nom", ligne2: "ligne2", ligne3: "ligne3", dessin: "dessin", appel: "appel", usage: "etoiles", puce: "onde", qr: "qr" }, VERS = { nom: "nom", ligne2: "ligne2", ligne3: "ligne3", dessin: "dessin", logo: "dessin", qr: "qr", onde: "puce", etoiles: "usage", appel: P.bi_tag ? "faces" : "appel", decor: "accent", fond: "fond" };
function elements() {
  const n = E.lignes(), c = souvenir ? champsSouvenir() : null; return [
    !sansNom && ["nom", c?.[0] ?? (presentoir ? "Le nom" : "Votre nom"), B.nom], n >= 2 && ["ligne2", c?.[1] ?? (presentoir ? "La phrase" : "Sous le nom"), B.ligne2], n >= 3 && !presentoir && ["ligne3", c?.[2] ?? "Numéro ou site", B.ligne3],
    !souvenir && !sansNom && ["dessin", sansDessin ? "Votre logo" : P.logo_client ? "Logo ou dessin" : "Dessin", () => [B.logo(), B.etatLogo(), !E.cfg.logoId && !sansDessin && B.dessins()]], ["fond", unicolore() ? "Couleur" : "Couleur " + DE_LA, () => B.teintes("fond")], !unicolore() && ["accent", "Couleur du relief", () => B.teintes("accent")],
    ["style", souvenir ? "Le souvenir" : "Style", B.metiers], presentoir && ["usage", "Usage et étoiles", () => [B.etoiles(), B.usage()]], presentoir && ["appel", "Phrase du bas", B.appel], P.bi_tag && ["faces", "Phrases des faces", B.faces], ["police", "Écriture", B.ecriture], !souvenir && ["taille", objet === "porte_cle" ? "Forme" : "Taille", () => (objet === "porte_cle" ? B.forme() : B.format())],
    A.surface && ["surface", "Surface", B.surface], (A.led || A.braille || A.grattoir) && ["options", "Options", () => [A.braille && B.braille(), A.grattoir && B.grattoir(), A.led && h("h2", null, "Puce lumineuse" + plusPrix(C.SUPPLEMENT_LED)), A.led && B.lumiere()]], (A.qrDos || presentoir) && ["qr", "QR code", presentoir ? B.qrDevant : B.qrDos], A.puce && ["puce", "Puce", B.puce]].filter(Boolean);
}
function entrer(id) { if (plein || !objet) return; rendre = document.activeElement; plein = true; empiler(); plein = false; basculer(true); if (id) choisirElement(id); }
function basculer(o) {
  plein = o; element = null; cible = null; zoom2 = 1; glisse = [0, 0]; replie = false; const p = $("#plein"); R.toggleAttribute("data-plein", o); p.hidden = !o; for (const n of [$("#barre"), $("#feuille")]) n.inert = o; S3?.plein(o); S3?.reperes(o); F?.suspendre(o);
  if (o) { p.replaceChildren(h("div.vue.dessus", null, bout("Fermer", () => history.back(), "g"), G.annuler(), G.retablir()), h("div.vue.zoom", null, bout("Agrandir", () => zoomer(1.3), "g"), bout("Réduire", () => zoomer(1 / 1.3), "g"), G.retourner(), bout("Recentrer", recentrer, "g")), h("div.tiroir", { role: "region", "aria-label": "Réglage" })); listeElements(); p.querySelector("button").focus({ preventScroll: true }); suivre("zoom", { detail: "plein" }); }
  else { p.replaceChildren(); R.style.removeProperty("--tiroir"); S3?.viser(null); S3?.eclairer(null); S3?.recentrer(); if (rendre?.isConnected) rendre.focus({ preventScroll: true }); setTimeout(direAuRetour, 120); }
  compter(); vif(); placer();
}
/** Sorti du plein écran avec un défaut : son message est amené juste sous l'objet. */
function direAuRetour() { const n = $$("#ecran .alerte:not(.doux)").find((x) => x.textContent && x.offsetParent); if (plein || !n) return; const r = n.getBoundingClientRect(), haut = hautLibre(), bas = $("#achat").getBoundingClientRect().top; if (r.top < haut || r.bottom + 70 > bas) scrollBy({ top: r.top - haut - 12, behavior: "instant" }); }
const zoomer = (f) => { if (S3) S3.zoom(f); else { zoom2 = Math.min(3, Math.max(1, zoom2 * f)); if (zoom2 === 1) glisse = [0, 0]; viser2(); } }, recentrer = () => { zoom2 = 1; glisse = [0, 0]; cible = null; if (S3) { S3.viser(null); S3.recentrer(); } else viser2(); };
/** Dans le tiroir, le défaut se dit sous le titre, hors de la partie qui défile : il reste visible pendant le choix. */
const TETE = { fond: "couleurs", accent: "couleurs", taille: "pastille" };
function tiroir(titre, bouton, corps) { $("#plein").classList.toggle("regle", Boolean(element)); const t = $(".tiroir"), c = h("div.corps", null, corps); t.replaceChildren(h("button.poignee", { type: "button", "aria-hidden": "true", tabindex: -1, onclick: () => { if (!t._tire) fermerTiroir(); } }), h("div.titre", null, h("h2", null, titre), bouton), ...(!element || TETE[element] ? [alerte(TETE[element] ?? "couleurs", undefined, true)] : []), c, h("div.continuer", null, h("button.bt.vide.payer-plein", { type: "button", onclick: quitterPleinVers }, h("b", { maj: (n) => texte(n, "Payer " + court(E.prix().total)) }), h("span.info-paie", null, infoPrix)), h("button.bt.go", { type: "button", onclick: quitterPleinVers }, "Étape suivante"))); tirer(t); vif(); mesurerTiroir(); }
function listeElements() { element = null; cible = null; tiroir("Que changer\u00a0?", bout(replie ? "Montrer la liste" : "Cacher la liste", () => { replie = !replie; listeElements(); }, "lien"), replie ? [] : h("div.choix", null, elements().map(([id, l]) => bout(l, () => choisirElement(id))))); }
function choisirElement(id) {
  const l = elements(), e = l.find(([k]) => k === id) ?? l.find(([k]) => k === "fond"); element = e[0]; const z = ZONE[element] ?? null;
  const f = faceDe(z); if (z && verso !== (f === "verso")) { verso = f === "verso"; S3?.face(f); if (!S3) peindre(); } cible = z; glisse = [0, 0]; if (!z || !dernier?.[f].zones.some((x) => x.id === z)) zoom2 = 1; tiroir(e[1], bout("Terminé", fermerTiroir, "bout.plein2"), e[2]()); S3?.viser(z); S3?.eclairer(z); placer();
  const c = $(".tiroir .corps [data-champ]"); if (c && /^(nom|ligne|appel|faces)/.test(element)) c.focus({ preventScroll: true });
}
function fermerTiroir() { document.activeElement?.blur?.(); S3?.viser(null); S3?.eclairer(null); if (!element) replie = true; listeElements(); placer(); }
function mesurerTiroir() { const t = $(".tiroir"); if (t) R.style.setProperty("--tiroir", (t.getBoundingClientRect().left > innerWidth * .35 ? 0 : t.offsetHeight) + "px"); placer(); }
/** Le tiroir se tire vers le bas pour se fermer ; le bouton écrit fait la même chose. */
function tirer(t) { const p = t.querySelector(".poignee"); let y = null; t._tire = false; p.onpointerdown = (e) => { y = e.clientY; t._tire = false; p.setPointerCapture(e.pointerId); }; p.onpointermove = (e) => { if (y !== null) { const d = Math.max(0, e.clientY - y); if (d > 6) t._tire = true; t.style.translate = `0 ${d}px`; } }; p.onpointerup = p.onpointercancel = (e) => { const d = y === null ? 0 : e.clientY - y; y = null; t.style.translate = ""; if (d > 60) fermerTiroir(); }; }
const toucher = (zone, f) => { if (f) verso = f === "verso"; const id = VERS[zone] ?? "fond"; if (plein) choisirElement(id); else if (etapeDe(ecran) === "dessin") entrer(id); };
/* sans 3D, le dessin agrandi se déplace au doigt ; un toucher sans bouger reste un choix */
{ let a = null; dedans.addEventListener("pointerdown", (e) => { tire = false; a = !S3 && plein ? [e.clientX - glisse[0], e.clientY - glisse[1], e.clientX, e.clientY] : null; }); addEventListener("pointermove", (e) => { if (!a || Math.hypot(e.clientX - a[2], e.clientY - a[3]) < 8 && !tire) return; tire = true; glisse = [e.clientX - a[0], e.clientY - a[1]]; dedans.style.transition = "none"; viser2(); });
  for (const t of ["pointerup", "pointercancel"]) addEventListener(t, () => { a = null; dedans.style.transition = ""; }); }
/* sans 3D, le dessin se touche aussi : l'élément sous le doigt, sinon le plus proche */
dedans.addEventListener("click", (e) => {
  const s = dedans.querySelector("svg"), m = s?.getScreenCTM(); if (S3 || !dernier || !m || tire) return; const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()), x = q.x / 100, y = -q.y / 100;
  const l = dernier[verso ? "verso" : "recto"].zones.filter((z) => z.id !== "fond" && z.id !== "decor").map((z) => [z.id, Math.hypot(Math.max(0, z.x - x, x - z.x - z.w), Math.max(0, z.y - y, y - z.y - z.h)), z.w * z.h]).filter((z) => z[1] < 5).sort((a, c) => a[1] - c[1] || a[2] - c[2]); toucher(l[0]?.[0] ?? "fond");
});

/* ---------- l'essai du scan sur un téléphone dessiné ---------- */
let rendreTel = null;
function essayer() {
  rendreTel = document.activeElement?.matches("button") ? document.activeElement : $$("#ecran .bout").find((n) => /^Essayer/.test(n.textContent));
  const t = $("#tel"), c = E.config(), e = C.profilEffectif(c), page = c.contact.mode === "carte", nom = e.nom || "Votre nom", cl = C.contrasteCouleurs(e.couleur, "#ffffff") > 1.7 ? e.couleur : "#1d1d1f", ct = C.contrasteCouleurs(cl, "#ffffff") >= 4.2 ? "#fff" : "#161618", src = (k) => E.images[k]?.url, photo = src(e.photoId) ?? (e.logoId && logo?.url), adr = c.lien === LIEN_VIDE ? "l'adresse que vous donnez" : c.lien.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
  const lignes = [["Téléphone", e.telephone], ["Email", e.email], ["Site internet", e.site.replace(/^https?:\/\//, "")], ["Adresse", e.adresse], ["Avis", e.avis && "Laisser un avis Google"], ["Rendez-vous", e.rdv && "Prendre rendez-vous"], ["Instagram", e.instagram], ["Facebook", e.facebook], ["LinkedIn", e.linkedin], ["TikTok", e.tiktok]].filter(([, v]) => v), ban = () => h("div.ban", { style: src(e.couvertureId) && `background-image:url("${src(e.couvertureId)}")` });
  const boite = h("div", null, h("p.heure", { "aria-hidden": "true" }, "10:24"), h("button.notif", { type: "button", onclick: () => {
    boite.append(h("div.contact", { style: `--c1:${cl};--ct:${ct}`, tabindex: -1 }, ban(), page ? [h("div.bloc", null, h("div.rond", { style: photo && `background-image:url("${photo}");background-color:#fff` }, photo ? "" : nom.split(/\s+/).map((m) => m[0]).join("").slice(0, 2).toUpperCase()), h("h2", null, nom), e.metier && h("p", null, e.metier), e.entreprise && h("p", null, e.entreprise), e.message && h("p", null, e.message), h("div.ajout", null, "Ajouter aux contacts")), lignes.map(([a, b]) => h("div.ligne", null, h("small", null, a), b))] : h("div.bloc", null, h("h2", { style: "padding-top:1rem" }, souvenir ? "Votre souvenir s'ouvre" : "Votre lien s'ouvre"), h("p", null, adr)))); boite.querySelector(".notif").remove(); boite.lastChild.focus(); } },
    h("i", { html: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round"><path d="M6 9.2a5 5 0 0 1 0 5.6M10.2 6.6a9.6 9.6 0 0 1 0 10.8M14.4 4a14 14 0 0 1 0 16"/></svg>' }), h("span", null, h("b", null, P.with_nfc ? "Puce détectée" : "QR code lu"), page ? "Toucher pour ouvrir la page" : "Toucher pour ouvrir le lien")));
  t.replaceChildren(h("div", null, h("div.boitier", null, boite), h("div.dessous", null, page && P.contact_mois && !Object.values(c.contact.profil).some((x) => typeof x === "string" && /\S\s\S|@|\d{4}/.test(x)) && h("p", null, "Exemple : votre page est livrée vierge, à remplir quand vous voulez."), bout("Fermer", () => history.back(), "bt")))); t.hidden = false; empiler({ tel: 1 }); $("#creer").inert = $("#barre").inert = true; boite.querySelector(".notif").focus({ preventScroll: true });
}
function rangerTel() { $("#tel").hidden = true; $("#creer").inert = $("#barre").inert = false; $("#tel").replaceChildren(); if (rendreTel?.isConnected) rendreTel.focus({ preventScroll: true }); }
$("#tel").addEventListener("click", (e) => { if (e.target === e.currentTarget) history.back(); });

/* ---------- changer d'objet : le nom et les couleurs suivent ---------- */
const CARTES = { "carte-qr": "Pour distribuer en nombre. QR code imprimé, sans puce.", "carte-nfc-essentiel": "Pour démarrer avec le sans contact. Une couleur, QR code au dos.", "carte-nfc-pro": "La plus complète. Deux couleurs, votre logo, page de contact modifiable." };
function autres() {
  const l = [...donnees.famille].sort((a, b) => Boolean(CARTES[b.code]) - Boolean(CARTES[a.code])), tuile = (f) => h("a", { href: f.pret ? "/configurateur?produit=" + encodeURIComponent(f.code) : "/produits/" + encodeURIComponent(f.code) }, h("i", null, f.image && h("img" + (/\.jpe?g$/i.test(f.image) ? ".photo" : ""), { src: f.image, alt: "", loading: "lazy" })), h("span", null, f.nom, h("b", null, " " + court(f.prix)), CARTES[f.code] && h("small", null, CARTES[f.code])));
  ouvrirDlg(h("div", null, h("h2", null, "Créer un autre objet"), h("p.aide", null, "Votre nom et vos couleurs vous suivent. Ce dessin reste gardé."), h("div.images.famille", null, l.map(tuile)), h("div.rang.colle", null, bout("Fermer", fermerDlg, "bout.plein2"))), true);
}
$("#produit").replaceChildren(h("h1", null, P.name), donnees.famille?.length ? bout("Changer d'objet", autres, "lien") : "");
function repris(quoi) {
  $("#repris")?.remove(); const apres = (f, suite) => () => { f(); repris(suite); if (ecran === SUITE[0]) changer(ecran, -1); else aller(SUITE[0]); $("#repris button")?.focus({ preventScroll: true }); }; if (!quoi) return;
  $("#etapes").before(h("p.repris", { id: "repris", role: "status" }, quoi === "efface" ? "Dessin effacé. " : "Votre dessin vous attendait. ", quoi === "efface" ? bout("Le reprendre", apres(E.reprendreAncien, "garde"), "lien") : bout(E.fiche ? "Repartir du modèle de la fiche" : "Repartir de zéro", apres(E.recommencer, "efface"), "lien")));
}
if (E.repris) repris("garde"); else if (E.ancien && !(E.saisi.nom ?? "").trim()) repris("efface");

/* ---------- clavier du téléphone : la question et son champ restent à l'écran ---------- */
const vv = window.visualViewport, couche = () => innerHeight < 560 && innerWidth > innerHeight;      // couché : téléphone en paysage
/** Bas de ce qui couvre le haut de la page : l'objet collé (téléphone debout), sinon rien. */
const hautLibre = () => (getComputedStyle(scene).position === "sticky" ? Math.max(0, scene.getBoundingClientRect().bottom) : vv?.offsetTop ?? 0);
/** Un bloc qui vient de s'ouvrir sous le doigt ne doit pas rester caché derrière la barre du prix. */
function montrer(n) { const r = n.getBoundingClientRect(), t = n.closest(".corps"), bas = (t ?? $("#achat")).getBoundingClientRect()[t ? "bottom" : "top"], haut = t ? t.getBoundingClientRect().top : hautLibre(), d = Math.min(r.bottom - bas + 10, r.top - haut - 10); if (d > 0) (t ?? window).scrollBy({ top: d, behavior: calme.matches ? "auto" : "smooth" }); }
/** Amène le champ entre l'objet et la barre du prix, jamais dessous. */
function degager(n) { if (!n?.isConnected || !R.classList.contains("clavier") || plein) return; const haut = hautLibre(), bas = $("#achat").getBoundingClientRect().top; let r = n.closest(".ch,.nb")?.getBoundingClientRect();
  if (r && (r.height > bas - haut - 12 || couche())) r = n.getBoundingClientRect();      // pas la place du titre et du champ : le champ, entier
  if (r && (r.top < haut + 4 || r.bottom > bas - 4)) scrollBy({ top: r.top - haut - Math.max(6, (bas - haut - r.height) / 2), behavior: "instant" }); }
document.addEventListener("focusin", (e) => setTimeout(degager, 20, e.target));
function clavier() {
  if (!vv) return; const z = vv.scale > 1.05, n = document.activeElement, o = !z && vv.height < innerHeight * .78 && Boolean(n?.matches("input:not([type=file]),textarea")), avant = R.classList.contains("clavier");
  R.style.setProperty("--bas", (z ? 0 : Math.max(0, Math.round(R.clientHeight - vv.height - vv.offsetTop))) + "px"); R.style.setProperty("--haut", (z ? 0 : vv.offsetTop) + "px"); if (z) R.style.removeProperty("--vvh"); else R.style.setProperty("--vvh", vv.height + "px");
  R.classList.toggle("clavier", o); if (o && !plein) setTimeout(degager, avant ? 0 : 280, n); if (plein) mesurerTiroir(); placer();
}
vv?.addEventListener("resize", clavier); vv?.addEventListener("scroll", clavier); document.addEventListener("focusout", () => setTimeout(clavier, 60));

/* ---------- tout se met à jour ensemble ---------- */
let image1 = 0; const ecritEnCours = () => Boolean(document.activeElement?.matches("input[data-champ],textarea"));
E.abonner((quoi) => {
  refus = ""; cancelAnimationFrame(image1); image1 = requestAnimationFrame(() => { compter(); vif(); barre(); }); if (quoi === "dessin") { accorderLogo(); peindre(); miniatures(); }
  if (quoi !== "commande") photos.planifier({ presse: etapeDe(ecran) !== "dessin", occupe: ecritEnCours() });
});
addEventListener("pagehide", E.garder); document.addEventListener("visibilitychange", () => { if (document.hidden) E.garder(); });
new ResizeObserver(placer).observe(scene); new ResizeObserver(() => R.style.setProperty("--achat", $("#achat").offsetHeight + "px")).observe($("#achat")); addEventListener("resize", () => { placer(); if (plein) mesurerTiroir(); }); large.addEventListener("change", placer); addEventListener("scroll", () => { if (etroit.matches && enteteVu !== couvert()) placer(); }, { passive: true });
// l'adresse ne garde que le produit : un rechargement ne remet pas le modèle du lien par-dessus ce qui a été dessiné
const propre = new URLSearchParams(); for (const k of ["produit", "2d", "utm_source"]) if (Q.has(k)) propre.set(k, Q.get(k));
const s0 = history.state?.shw && SUITE.includes(history.state.k) ? history.state.k : SUITE[0], k0 = etapeDe(s0) === "dessin" || !E.manque("dessin").length ? s0 : SUITE[0];
history.replaceState({ shw: 1, k: k0, n: 0 }, "", location.pathname + (String(propre) ? "?" + propre : "")); changer(k0, 1, true); if (Q.has("ouvrir")) { scrollTo(0, 0); requestAnimationFrame(() => scrollTo(0, 0)); } if (k0 === "nom" && !doigt.matches && !E.repris) cherche("nom").focus({ preventScroll: true }); accorderLogo(); suivre("config_ouvert"); document.fonts?.ready.then(placer);
if (objet && $("#fabrique [data-pas]")) import("./fabrication.js").then(({ creerFabrication }) => {
  F = creerFabrication({ racine: $("#fabrique"), scene, produit: P, calme, Compose, pastille: (k) => C.PASTILLES[k], auChange: () => { peindrePhotos(); placer(); } }); F.suspendre(plein); placer(); if (dernier) F.montrer(dernier, JSON.parse(JSON.stringify(E.cfg)), logoDe(E.cfg)); F.scene(S3);
}).catch((e) => console.error("[créer] fabrication", e));   // les textes, eux, sont déjà dans la page
(async () => {
  const S = window.SHW; if (!objet) return S.abandon("pas de dessin"); if (S.mode !== "attente") return; S.partir(performance.now());
  try {
    const { creerScene } = await import("./scene.js"), s = await creerScene({ toile: $("#toile"), S, etroit }); if (S.mode === "2d") return; S3 = s; F?.scene(s);
    s.surChoix(toucher); s.surVue?.((v) => { if (Boolean(v?.bouge) !== bouge) { bouge = !bouge; gestes(); placer(); } if (v?.face && (v.face === "verso") !== verso) { verso = v.face === "verso"; vif(); } }); s.etape(etapeDe(ecran)); if (plein) { s.plein(true); s.reperes(true); } if (dernier) s.montrer(dernier); if (verso) s.face("verso"); dedans.style.transform = ""; placer(); if (S.mode === "attente") S.pret();
  } catch (e) { console.error("[créer] 3D", e); S.abandon("erreur 3D"); }
})();
window.SHW.quand((m) => { if (m === "2d") { S3 = null; F?.scene(null); peindre(); placer(); } });
