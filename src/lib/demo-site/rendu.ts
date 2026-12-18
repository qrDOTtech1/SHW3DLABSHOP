import { CONTENUS } from "./metiers";

/** Données publiques d'une entreprise : de quoi remplir une démo. Ni logo, ni photo, ni texte repris de son site. */
export type Fiche = { nom: string; metier: string; ville: string; telephone?: string | null; jeton: string; expire?: string | null };

const e = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const joli = (s: string) => (s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()).replace(/([- ])(Sur|Sous|De|Du|Des|La|Le|Les|Et|En)(?=[- ])/g, (_, a, b) => a + b.toLowerCase()) : s);
/** « à Vannes », « au Mans », « aux Sables-d'Olonne ». */
const aVille = (v: string) => (/^Le /i.test(v) ? `au ${v.slice(3)}` : /^Les /i.test(v) ? `aux ${v.slice(4)}` : `à ${v}`);
export const tel = (t?: string | null) => {
  const n = (t ?? "").replace(/[^\d+]/g, "").replace(/^(\+33|0033)/, "0");
  return /^0[1-9]\d{8}$/.test(n) ? n : null;
};

/** Page complète et autonome. Fonction pure : aucune IA, aucun appel réseau. */
export function rendreSite(f: Fiche, base = ""): string {
  const c = CONTENUS[f.metier] ?? CONTENUS.finitions;
  const nom = e(joli(f.nom)), ville = e(joli(f.ville)), n = tel(f.telephone), numero = n?.replace(/(\d\d)(?=\d)/g, "$1 ");
  const appel = n ? `<a class="b" href="tel:${n}">Appeler le ${numero}</a>` : `<a class="b" href="#contact">Demander un devis</a>`;
  const action = `${base}/proposition/${encodeURIComponent(f.jeton)}`;
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow,noarchive"><title>${nom} : proposition de site</title><style>
:root{--i:${c.encre};--f:${c.fond};--v:${c.vif}}*{box-sizing:border-box}html{scroll-behavior:smooth;scroll-padding-top:20px}
body{margin:0;background:var(--f);color:var(--i);font:400 18px/1.6 "Segoe UI",system-ui,-apple-system,Roboto,sans-serif}
h1,h2,h3,p{margin:0}h1,h2,.m{font-family:"Arial Narrow","Roboto Condensed","Helvetica Neue",Arial,sans-serif;font-stretch:condensed;font-weight:700;letter-spacing:-.01em;text-wrap:balance}
a{color:inherit}.w{max-width:1180px;margin:0 auto;padding:0 24px}:focus-visible{outline:3px solid var(--v);outline-offset:3px}
.avis{background:#111;color:#fff;font-size:15px;line-height:1.45}.avis .w{display:flex;gap:10px 24px;align-items:center;justify-content:space-between;flex-wrap:wrap;padding-block:12px}.avis a{color:#fff;font-weight:600;text-underline-offset:4px}
.haut{display:flex;justify-content:space-between;align-items:center;gap:20px;padding-block:26px}.m{font-size:25px;line-height:1.1}.haut nav{display:flex;gap:28px;font-size:16px}.haut nav a{text-decoration:none}.haut nav a:hover{text-decoration:underline;text-underline-offset:5px}
.hero{display:grid;grid-template-columns:1.25fr .85fr;gap:56px;align-items:center;padding-block:48px 88px}h1{font-size:clamp(44px,6.6vw,88px);line-height:.98}.hero p{font-size:21px;max-width:33em;margin:26px 0 34px}
.b{display:inline-block;background:var(--i);color:#fff;text-decoration:none;font-weight:600;padding:16px 26px;border-radius:5px}.b:hover{background:#000}
svg{width:100%;height:auto;fill:none;stroke:var(--i);stroke-width:5;stroke-linecap:round;stroke-linejoin:round}svg .v{stroke:var(--v);stroke-width:8}
.s{background:#fff;padding-block:88px}h2{font-size:clamp(32px,4vw,50px);line-height:1.05;max-width:16em}
.l{display:grid;grid-template-columns:1fr 1fr;gap:0 56px;margin-top:40px}.l div{border-top:2px solid var(--i);padding:22px 0 34px}h3{font-size:22px;line-height:1.3;margin-bottom:6px}
.e{padding-block:88px}.e ol{list-style:none;counter-reset:n;margin:40px 0 0;padding:0;display:grid;grid-template-columns:repeat(3,1fr);gap:40px}.e li{counter-increment:n}.e li:before{content:counter(n);display:block;font:700 54px/1 "Arial Narrow",Arial,sans-serif;color:var(--v);margin-bottom:14px}
.p{display:grid;grid-template-columns:2fr 1fr 1fr;gap:16px;margin-top:64px}.p div{border:2px dashed color-mix(in srgb,var(--i) 38%,transparent);border-radius:5px;min-height:210px;display:grid;place-items:center;text-align:center;padding:20px;font-size:16px}
.c{background:var(--i);color:#fff;padding-block:80px}.c .w{display:flex;justify-content:space-between;align-items:center;gap:36px;flex-wrap:wrap}.c p{max-width:32em;margin-top:14px}.c .b{background:#fff;color:var(--i)}
.o{background:#fff;padding-block:80px}.o form{display:flex;gap:14px;flex-wrap:wrap;margin-top:28px}.o p{max-width:38em;margin-top:16px}button{font:600 17px/1.2 inherit;font-family:inherit;border:2px solid var(--i);background:var(--i);color:#fff;border-radius:5px;padding:15px 24px;cursor:pointer}button.x{background:none;color:var(--i)}.o small{display:block;margin-top:22px;font-size:15px;max-width:46em}
@media(max-width:800px){body{font-size:17px}.haut nav{display:none}.hero{grid-template-columns:1fr;gap:36px;padding-block:20px 60px}.hero svg{max-width:250px}.l,.e ol{grid-template-columns:1fr}.p{grid-template-columns:1fr}.p div{min-height:120px}.s,.e,.c,.o{padding-block:60px}}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
</style></head><body>
<div class="avis"><div class="w"><span>Proposition réalisée par SHW3D pour ${nom}. Ce n'est pas son site officiel.</span><a href="#proposition">Ce site vous plaît ?</a></div></div>
<header class="w haut"><div class="m">${nom}</div><nav aria-label="Principale"><a href="#services">Services</a><a href="#deroule">Déroulé</a><a href="#contact">Contact</a></nav></header>
<main><section class="w hero"><div><h1>${c.titre}</h1><p>${c.accroche} ${aVille(ville)} et dans les communes voisines.</p>${appel}</div><svg viewBox="0 0 400 400" aria-hidden="true">${c.dessin}</svg></section>
<section class="s" id="services"><div class="w"><h2>${c.nom}</h2><div class="l">${c.services.map(([t, d]) => `<div><h3>${t}</h3><p>${d}</p></div>`).join("")}</div></div></section>
<section class="e w" id="deroule"><h2>Comment ça se passe</h2><ol>${c.etapes.map(([t, d]) => `<li><h3>${t}</h3><p>${d}</p></li>`).join("")}</ol>
<div class="p"><div>Ici, la photo de votre plus beau chantier</div><div>Votre équipe</div><div>Un avis de client, avec son accord</div></div></section>
<section class="c" id="contact"><div class="w"><div><h2>Un projet, une question ?</h2><p>${nom}, ${ville}</p></div>${n ? `<a class="b" href="tel:${n}">${numero}</a>` : `<span class="b">Votre numéro ici</span>`}</div></section>
<section class="o" id="proposition"><div class="w"><h2>Ce site peut devenir le vôtre</h2><p>Les textes, les couleurs et les services se changent. Votre logo, vos photos et votre nom de domaine prennent leur place.</p>
<form method="post" action="${action}"><button name="reponse" value="interesse">Ça m'intéresse</button><button class="x" name="reponse" value="retirer">Supprimer cette page</button></form>
<small>Page privée, absente des moteurs de recherche${f.expire ? `, supprimée automatiquement le ${e(f.expire)}` : ""}. Elle utilise seulement des informations professionnelles publiques : nom, activité, ville et téléphone. <a href="https://shw3d.pro/legal/confidentialite">Vos données</a></small></div></section></main></body></html>`;
}
