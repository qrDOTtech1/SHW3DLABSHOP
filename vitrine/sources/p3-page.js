// Page de la proposition 3 : formulaire, aperçu 2D immédiat, prix, récapitulatif. Fonctionne entièrement sans la 3D.
import pictos from "modele:pictos";
import { METIERS, contraste, POLICES, COULEURS, FONDS, DECOS, composer, svg } from "./p3-carte.js";
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], R = document.documentElement;
const choisi = new URLSearchParams(location.search).get("metier"), cle0 = METIERS[choisi] ? choisi : "restaurant", m0 = METIERS[cle0], e = { metier: cle0, carbone: false, grattoir: false, braille: false, nom: m0.l[0], l2: m0.l[1], l3: m0.l[2], picto: m0.picto, police: m0.police, fond: m0.fond, deco: m0.deco, nb: 1 }, touche = { nom: false, l2: false, l3: false };
const TARIF = window.SHW_TARIF || { base: 25, groupe: 19, des: 4, cadeau: 99 }, euros = (n) => (Number.isInteger(n) ? n : n.toFixed(2).replace(".", ","));
let agi = false; const CH = ["nom", "l2", "l3"], Q = new URLSearchParams(location.search);
try { const g = JSON.parse(localStorage.getItem("shw-carte") || "null"); if (g && METIERS[g.metier] && COULEURS[g.fond] && COULEURS[g.deco] && POLICES[g.police] && pictos[g.picto]) { for (const k in e) if (typeof g[k] === typeof e[k]) e[k] = g[k]; e.nb = Math.min(50, Math.max(1, e.nb | 0)); CH.forEach((n, i) => { touche[n] = g.touche ? !!g.touche[n] : g[n] !== METIERS[g.metier].l[i]; }); agi = true; } } catch { /* stockage refusé */ }
// un métier ou des couleurs choisis sur l'accueil changent le dessin, jamais ce que la personne a déjà écrit
if (METIERS[choisi]) { Object.assign(e, { metier: cle0, picto: m0.picto, police: m0.police, fond: m0.fond, deco: m0.deco }); CH.forEach((n, i) => { if (!touche[n]) e[n] = m0.l[i]; }); }
if (COULEURS[Q.get("fond")] && COULEURS[Q.get("deco")]) { e.fond = Q.get("fond"); e.deco = Q.get("deco"); } if ([...Q.keys()].some((k) => /^(metier|fond|deco)$/.test(k))) try { history.replaceState(null, "", location.pathname + location.hash); } catch { /* ouvert sans serveur */ }
window.SHW.carte = { etat: e, composer: () => composer(e), couleurs: () => [COULEURS[e.fond], COULEURS[e.deco]] };

const puces = (ids, champ) => ids.map((k) => `<button type="button" role="radio" data-c="${champ}" data-v="${k}" title="${COULEURS[k].nom}${COULEURS[k].plus ? " (+3 €)" : ""}" aria-label="${COULEURS[k].nom}${COULEURS[k].plus ? ", supplément 3 €" : ""}" style="--t:${COULEURS[k].hex}" class="${COULEURS[k].fin === "soie" ? "soie" : ""}"></button>`).join("");
$$("[data-liste=fond]").forEach((n) => { n.innerHTML = puces(FONDS, "fond"); }); $$("[data-liste=deco]").forEach((n) => { n.innerHTML = puces(DECOS, "deco"); });
$$("[data-liste=metier]").forEach((n) => { n.innerHTML = Object.entries(METIERS).map(([k, m]) => `<button type="button" role="radio" data-c="metier" data-v="${k}">${m.nom}</button>`).join(""); });
$$("[data-liste=police]").forEach((n) => { n.innerHTML = Object.entries(POLICES).map(([k, v]) => `<button type="button" role="radio" data-c="police" data-v="${k}" style="font-family:'Carte ${k}'">${v}</button>`).join(""); });

$$("[data-liste=picto]").forEach((n) => { n.innerHTML = Object.entries(METIERS).map(([, m]) => `<button type="button" role="radio" data-c="picto" data-v="${m.picto}" aria-label="Symbole ${m.nom.toLowerCase()}" title="${m.nom}"><svg viewBox="-6 -6 12 12" aria-hidden="true"><path fill-rule="evenodd" d="${pictos[m.picto].flat().map((a) => "M" + a.map(([x, y]) => `${x} ${-y}`).join("L") + "Z").join("")}"/></svg></button>`).join(""); });
/** Le grand champ suit la longueur du nom : jamais de lettre coupée. */
function ajuster() { const n = $("#nom"); n.style.fontSize = ""; const b = parseFloat(getComputedStyle(n).fontSize), k = n.clientWidth / Math.max(1, n.scrollWidth); if (k < 1) n.style.fontSize = Math.max(24, b * k * .96) + "px"; }
addEventListener("resize", ajuster);
function prix() { const u = (e.nb >= TARIF.des ? TARIF.groupe : TARIF.base) + Math.max(COULEURS[e.fond].plus, COULEURS[e.deco].plus) + (e.carbone ? 3 : 0) + (e.grattoir ? 2 : 0); return { u, total: u * e.nb }; }
function maj() {
  const k = composer(e), p = prix(); $("#plat").innerHTML = svg(e);
  $$("[data-champ]").forEach((i) => { if (i !== document.activeElement) i.value = e[i.dataset.champ]; }); $("#nom").style.fontFamily = `'Carte ${e.police}',sans-serif`; $$("[data-option]").forEach((b) => b.setAttribute("aria-pressed", e[b.dataset.option]));
  $$("[data-c]").forEach((b) => { const o = e[b.dataset.c] === b.dataset.v; b.setAttribute("aria-checked", o); b.tabIndex = o ? 0 : -1; });
  $$("[role=radiogroup]").forEach((g) => { if (!g.querySelector("[aria-checked=true]")) g.querySelector("button").tabIndex = 0; });
  $$(".alerte").forEach((a) => { a.textContent = k.alertes[0] || ""; });
  ajuster(); $$("[data-nom-couleur]").forEach((n) => { const k = COULEURS[e[n.dataset.nomCouleur]]; n.textContent = k.nom + (k.plus ? ", +3 €" : ""); });
  $$(".px").forEach((n) => { n.textContent = euros(p.total) + " €"; }); $$(".pu").forEach((n) => { n.textContent = e.nb > 1 ? `${e.nb} cartes à ${euros(p.u)} €, livraison offerte` : "la carte, livraison offerte en France"; if (TARIF.cadeau && p.total >= TARIF.cadeau) n.textContent += ", porte-clé NFC offert"; }); $$("[data-noms]").forEach((n) => { n.hidden = e.nb < 2; }); $("#nb").textContent = e.nb;
  const sombre = COULEURS[e.deco].hex === "#f4f2ee" || COULEURS[e.deco].hex === "#1d1d1f" ? COULEURS[e.fond].hex : COULEURS[e.deco].hex; R.style.setProperty("--teinte", sombre); window.SHW.refaire && window.SHW.refaire(); if (agi) try { localStorage.setItem("shw-carte", JSON.stringify({ ...e, touche })); } catch { /* stockage refusé */ }
  const c1 = [COULEURS[e.deco].hex, COULEURS[e.fond].hex].find((h) => contraste(h, "#ffffff") > 1.6) || "#1d1d1f", c2 = COULEURS[e.fond].hex, tl = $("#contact").style; tl.setProperty("--c1", c1); tl.setProperty("--c2", c2 === c1 ? "#1d1d1f" : c2); tl.setProperty("--ct", contraste(c1, "#ffffff") >= 4 ? "#fff" : "#161618");
  $("#k-nom").textContent = e.nom.trim() || "Votre nom"; $("#k-l2").textContent = e.l2; $("#k-l3").textContent = e.l3 || "À compléter"; $("#k-ini").textContent = (e.nom.trim() || "?").split(/\s+/).map((m) => m[0]).join("").slice(0, 2).toUpperCase();
}
document.addEventListener("input", (v) => { const c = v.target.dataset.champ; if (!c) return; agi = true; e[c] = v.target.value; touche[c] = true; maj(); });
$("#nom").addEventListener("focus", (v) => { if (!touche.nom) v.target.select(); });
document.addEventListener("click", (v) => {
  if (v.target.closest("[data-c],[data-option],[data-nb],#hasard")) agi = true;
  const b = v.target.closest("[data-c]"); if (b) { const { c, v: x } = b.dataset; e[c] = x; if (c === "metier") { const m = METIERS[x]; Object.assign(e, { picto: m.picto, police: m.police, fond: m.fond, deco: m.deco }); ["nom", "l2", "l3"].forEach((n, i) => { if (!touche[n]) e[n] = m.l[i]; }); } maj(); return; }
  const o = v.target.closest("[data-option]"); if (o) { e[o.dataset.option] = !e[o.dataset.option]; maj(); return; }
  const q = v.target.closest("[data-nb]"); if (q) { e.nb = Math.min(50, Math.max(1, e.nb + +q.dataset.nb)); maj(); }
});
document.addEventListener("keydown", (v) => { const g = v.target.closest && v.target.closest("[role=radiogroup]"), d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[v.key]; if (!g || !d) return; v.preventDefault(); const b = [...g.querySelectorAll("button")], n = b[(b.indexOf(v.target) + d + b.length) % b.length]; n.click(); n.focus(); });
const dlg = $("#recap");
$$("[data-commander]").forEach((b) => b.addEventListener("click", () => {
  const k = composer(e); if (k.alertes.length) { window.SHW.zone(k.faute); $$(".alerte").forEach((a) => { a.textContent = ""; requestAnimationFrame(() => { a.textContent = k.alertes[0]; }); }); return; }
  $("#recap-carte").innerHTML = svg(e); $("#recap-txt").textContent = `Carte NFC Pro « ${e.nom.trim()} », ${COULEURS[e.fond].nom.toLowerCase()} et ${COULEURS[e.deco].nom.toLowerCase()}, police ${POLICES[e.police]}${e.carbone ? ", face carbone" : ""}${e.grattoir ? ", bord gratte-givre" : ""}${e.braille ? ", nom en braille" : ""}.`; dlg.showModal();
  const suite = $("#continuer"); if (suite) { let garde = false; try { sessionStorage.setItem("shw-commande", JSON.stringify(e)); garde = true; } catch { /* stockage refusé : la carte voyage dans l'adresse, après #, jamais envoyée au serveur */ } suite.hash = garde ? "" : "carte=" + encodeURIComponent(JSON.stringify(e)); }
}));
$$("[data-fermer]").forEach((b) => b.addEventListener("click", () => dlg.close())); dlg.addEventListener("click", (v) => { if (v.target === dlg) dlg.close(); });
/* les gestes */
const tel = $("#tel"); let mins = [], rend = null; const plusTard = (f, d) => mins.push(setTimeout(f, d));
let yTel = 0; addEventListener("scroll", () => { if (tel.classList.contains("ouvert") && (R.dataset.vue === "suite" || Math.abs(scrollY - yTel) > 80)) { rend = null; ranger(); } }, { passive: true });
document.addEventListener("pointerdown", (v) => { if (tel.classList.contains("ouvert") && !v.target.closest("#tel,.gestes")) { rend = null; ranger(); } });
function ranger() { mins.forEach(clearTimeout); mins = []; tel.className = "tel"; if (rend) { rend.focus({ preventScroll: true }); rend = null; } }
$("#essayer").addEventListener("click", (v) => { mins.forEach(clearTimeout); mins = []; rend = v.currentTarget; yTel = scrollY; tel.className = "tel ouvert"; window.SHW.onde && window.SHW.onde(); plusTard(() => { tel.classList.add("lu"); $("#notif").focus({ preventScroll: true }); }, 850); });
$("#notif").addEventListener("click", () => { tel.classList.add("page"); $("#fermer").focus({ preventScroll: true }); }); $("#fermer").addEventListener("click", ranger); addEventListener("keydown", (v) => { if (v.key === "Escape" && tel.classList.contains("ouvert")) ranger(); });
$("#retourner").addEventListener("click", (v) => { const r = v.currentTarget.getAttribute("aria-pressed") !== "true"; v.currentTarget.setAttribute("aria-pressed", r); v.currentTarget.textContent = r ? "Voir le recto" : "Retourner"; window.SHW.dos && window.SHW.dos(r); });
$("#hasard").addEventListener("click", () => { const t = (l) => l[Math.random() * l.length | 0]; let f, d; do { f = t(FONDS); d = t(DECOS); } while (contraste(COULEURS[f].hex, COULEURS[d].hex) < 3 || (f === e.fond && d === e.deco)); const p = Object.keys(POLICES).filter((k) => !composer({ ...e, fond: f, deco: d, police: k }).alertes.length); e.fond = f; e.deco = d; if (p.length) e.police = t(p); maj(); window.SHW.pirouette && window.SHW.pirouette(); });
/** La carte 3D dit quelle zone a été touchée : on ouvre le bon réglage. */
window.SHW.zone = (z) => { $("#astuce").classList.add("vu"); const n = z === "picto" ? $("[data-liste=picto] [aria-checked=true]") || $("[data-liste=picto] button") : z === "fond" || z === "deco" ? $(`[data-liste=${z}] [aria-checked=true]`) : z === "nom" ? $("#nom") : $(`.lignes [data-champ=${z}]`); if (!n) return; const c = z === "picto" || z === "fond" || z === "deco" ? n.closest(".liste") : n; delete c.dataset.flash; void c.offsetWidth; c.dataset.flash = ""; n.focus({ preventScroll: true }); n.scrollIntoView({ block: "center", behavior: "smooth" }); };
const vue = () => { R.dataset.vue = $("#fiche").getBoundingClientRect().bottom > innerHeight * .6 ? "fiche" : "suite"; };
addEventListener("scroll", vue, { passive: true }); vue(); maj(); $$("[data-liste=metier]").forEach((l) => { const b = l.querySelector("[aria-checked=true]"); l.scrollLeft = b.offsetLeft - l.offsetLeft - 18; }); document.fonts.ready.then(maj);
