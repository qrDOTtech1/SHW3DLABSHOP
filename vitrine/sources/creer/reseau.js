// Tout ce qui parle au serveur : photos exactes, envoi des images, adresse, commande. Chaque appel dit quoi faire s'il échoue, jamais un code.
import { VUES, VUE_LABEL, depuisBan, urlRechercheBan, libraryPhotos, toEngineSettings } from "./catalogue.js";
import { enPng } from "./logo.js";

const CLE = "shw-creer-photos", HEURE = 3600e3, PAR_HEURE = 30, RESERVE = 8;   // 30 demandes par heure au serveur ; 8 gardées pour l'écran des photos
const lire = () => { try { return JSON.parse(localStorage.getItem(CLE) || "null") ?? {}; } catch { return {}; } };

/** Photos exactes du moteur : demandées pendant que la personne dessine, pour être prêtes quand elle arrive à l'écran des photos. */
export function suiviPhotos(E, dire) {
  const g = lire(), connues = new Map(Object.entries(g.c ?? {}).filter(([, x]) => Date.now() - x.t < 20 * HEURE)); let envois = (g.e ?? []).filter((t) => Date.now() - t < HEURE);
  const R = { etat: "repos", cle: "", vues: [], debut: 0, reste: "" }; let calme = 0, sonde = 0, tour = 0, enCours = [];   // enCours : photos demandées ici et pas encore faites ; la dernière passe devant les autres
  const garder = () => { try { localStorage.setItem(CLE, JSON.stringify({ c: Object.fromEntries([...connues].slice(-12)), e: envois })); } catch { /* stockage refusé */ } };
  const poser = (x) => { Object.assign(R, { reste: "" }, x); dire(R); };
  const duree = (s) => (!(s > 0) ? "" : s < 75 ? `${Math.max(10, Math.ceil(s / 10) * 10)} secondes` : `${Math.max(2, Math.round(s / 60))} minutes`);
  const pret = (hash, dos) => poser({ etat: "pret", vues: VUES.filter((v) => v !== "dos" || dos).map((v) => ({ id: v, nom: VUE_LABEL[v], src: `/api/nfc/render/${hash}/${v}` })) });
  const etat = async (hash) => (await fetch(`/api/nfc/render/${hash}`, { cache: "no-store" })).json();
  async function suivre(hash, cle, t) {
    if (t !== tour) return;
    try { const s = await etat(hash); if (t !== tour) return;
      if (s.status === "done") { connues.set(cle, { hash, dos: !!s.dos, fait: 1, t: Date.now() }); garder(); enCours = enCours.filter((h) => h !== hash); return pret(hash, s.dos); }
      if (s.status === "failed") return poser({ etat: "retard" });
    const d = duree(s.reste); if (R.etat === "attente" && d !== R.reste) poser({ reste: d });
    } catch { /* réseau coupé un instant : on réessaie */ }
    const age = Date.now() - R.debut; if (age > (R.reste ? 12 * 60e3 : 60e3) && R.etat === "attente") poser({ etat: "retard" }); if (age > 12 * 60e3) return;
    sonde = setTimeout(suivre, age > 150e3 ? 10e3 : 2500, hash, cle, t);
  }
  async function demander(cfg, cle, t) {
    const c = connues.get(cle); if (c?.fait) return pret(c.hash, c.dos); envois = envois.filter((x) => Date.now() - x < HEURE);
    if (c && (!enCours.length || enCours.at(-1) === c.hash || envois.length >= PAR_HEURE)) return suivre(c.hash, cle, t);       // revenu à un dessin cédé : on le redemande, il repasse devant
    if (envois.length >= PAR_HEURE) return poser({ etat: "retard" });
    envois.push(Date.now()); garder();
    try {
      const r = await fetch("/api/nfc/render", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...cfg, remplace: enCours.slice(-8) }) }), j = await r.json().catch(() => ({}));
      if (r.ok && j.hash && j.status !== "busy") { if (j.status !== "done") enCours = [...enCours.filter((h) => h !== j.hash), j.hash]; connues.set(cle, { hash: j.hash, t: Date.now() }); garder(); }
      if (t !== tour) return; if (c && (!r.ok || !j.hash || j.status === "busy")) return suivre(c.hash, cle, t);       // place pas reprise : la photo déjà demandée arrive quand même
      if (!r.ok || !j.hash || j.status === "busy" || j.status === "failed") return poser({ etat: "retard" });
      suivre(j.hash, cle, t);
    } catch { if (t === tour) { if (c) suivre(c.hash, cle, t); else poser({ etat: "retard" }); } }
  }
  /** À appeler à chaque changement. `presse` : la personne regarde l'écran des photos, on n'attend plus le calme. */
  R.planifier = ({ presse = false, occupe = false } = {}) => {
    if (!E.cfg || E.manque("dessin").length) { tour++; clearTimeout(calme); clearTimeout(sonde); if (R.etat !== "repos") poser({ etat: "repos", cle: "", vues: [] }); return; }
    const cfg = E.configPhoto(), cle = JSON.stringify(toEngineSettings(cfg));
    if (cle === R.cle && R.etat !== "repos") { if (!presse || R.lance) return; } else if (cle !== R.cle) { tour++; clearTimeout(sonde); R.lance = false; poser({ etat: "attente", cle, vues: [], debut: Date.now() }); }
    clearTimeout(calme); const t = tour, lib = libraryPhotos(cfg);
    if (lib) { R.lance = true; return poser({ etat: "pret", vues: VUES.filter((v) => lib[v]).map((v) => ({ id: v, nom: VUE_LABEL[v], src: lib[v] })) }); }
    const go = () => { if (t !== tour) return; if (!presse && !connues.has(cle) && envois.filter((x) => Date.now() - x < HEURE).length >= PAR_HEURE - RESERVE) return; R.lance = true; R.debut = Date.now(); demander(cfg, cle, t); };
    if (presse) go(); else calme = setTimeout(go, occupe ? 6000 : 2500);
  };
  return R;
}

/** Réduit une image dans le navigateur : un logo de téléphone de 8 Mo passe sans que personne ait à s'en occuper. */
export async function reduire(f, max, type = "image/jpeg", qualite = .85) {
  const img = await createImageBitmap(f, { imageOrientation: "from-image" }), k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); const b = await new Promise((ok) => c.toBlob(ok, type, qualite)); if (!b) throw Error("image");
  return new File([b], type === "image/jpeg" ? "image.jpg" : "image.png", { type });
}
export const enAdresse = (f) => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = ko; r.readAsDataURL(f); });
export const depuisAdresse = async (u) => (await fetch(u)).blob();

export const TYPES_LOGO = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];
/** Logo prêt à envoyer : les formats et les tailles du serveur sont respectés ici, pas par la personne. */
export async function preparerLogo(f) {
  try { f = await enPng(f); } catch { throw Error("Ce fichier SVG ne s'ouvre pas. Envoyez-nous plutôt une image PNG ou JPG."); }
  if (TYPES_LOGO.includes(f.type) && f.size < 1.2e6) return f;
  try { const p = await reduire(f, 1400, "image/png"); return p.size < 1.9e6 ? p : await reduire(f, 1400, "image/jpeg", .92); }
  catch { throw Error("Nous n'arrivons pas à lire ce fichier. Essayez une image PNG ou JPG, ou envoyez-le-nous : nous nous en occupons."); }
}
export async function envoyer(f) {
  const fd = new FormData(); fd.append("fichier", f, f.name || "logo"); let r, j;
  try { r = await fetch("/api/upload", { method: "POST", body: fd }); j = await r.json().catch(() => ({})); } catch { throw Error("La connexion a été coupée. Réessayez dans un instant."); }
  if (!r.ok || !j.id) throw Error(r.status === 429 ? "Beaucoup d'images envoyées d'un coup. Réessayez dans un moment." : j.error || "L'image n'est pas partie. Réessayez.");
  return j.id;
}

/** Base Adresse Nationale : 250 ms après la frappe, 3 lettres au moins, la demande précédente est annulée. */
export function rechercheAdresse(dire) {
  let t = 0, c = null;
  return (q) => {
    clearTimeout(t); c?.abort(); q = q.trim(); if (q.length < 3) return dire("", []);
    t = setTimeout(async () => { c = new AbortController(); dire("charge", []);
      try { const r = await fetch(urlRechercheBan(q), { signal: c.signal }); if (!r.ok) throw Error(r.status); const l = ((await r.json()).features ?? []).map(depuisBan).filter(Boolean); dire(l.length ? "" : "vide", l); }
      catch (e) { if (e.name !== "AbortError") dire("erreur", []); } }, 250);
  };
}

/** Envoie la commande ; le serveur revérifie tout et répond par l'adresse du paiement. Avec la clé d'essai, l'envoyer deux fois ne fait jamais deux commandes :
 *  une connexion coupée est donc retentée une fois toute seule. */
export async function commander(corps) {
  const envoi = () => fetch("/api/commande", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps), signal: AbortSignal.timeout?.(75e3) });
  const lire = async (p) => { const r = await p; try { return await r.json(); } catch (e) { if (r.ok) throw e; return {}; } };                 // coupée au milieu de la réponse : même traitement qu'avant
  let j; try { j = await lire(envoi()).catch((e) => { if (!corps.essai || e.name === "TimeoutError") throw e; return new Promise((ok) => setTimeout(ok, 1500)).then(() => lire(envoi())); }); }
  catch { throw Error(`La connexion a été coupée. Rien n'a été débité. Réessayez dans un instant${corps.essai ? " : votre commande ne partira pas deux fois." : "."}`); }
  if (!j.url) throw Error(j.erreur || "La commande n'est pas partie. Rien n'a été débité. Réessayez, ou écrivez-nous.");
  return j.url;
}
