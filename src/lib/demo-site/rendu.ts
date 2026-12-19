import { PRIX_SITE } from "@/lib/offre-site";
import gabarits from "./gabarits.json";

/** Données publiques d'une entreprise : de quoi remplir une démo. Ni logo, ni photo, ni texte repris de son site. */
export type Fiche = { nom: string; metier: string; ville: string; telephone?: string | null; jeton: string; expire?: string | null; mesure?: boolean };
type Gabarit = { nom: string; titre: string; html: string };
export const GABARITS = gabarits as Record<string, Gabarit>;

const e = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const joli = (s: string) => (s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()).replace(/([- ])(Sur|Sous|De|Du|Des|La|Le|Les|Et|En)(?=[- ])/g, (_, a, b) => a + b.toLowerCase()) : s);
/** « à Vannes », « au Mans », « aux Sables-d'Olonne ». */
const aVille = (v: string) => (/^Le /i.test(v) ? `au ${v.slice(3)}` : /^Les /i.test(v) ? `aux ${v.slice(4)}` : `à ${v}`);
export const tel = (t?: string | null) => {
  const n = (t ?? "").replace(/[^\d+]/g, "").replace(/^(\+33|0033)/, "0");
  return /^0[1-9]\d{8}$/.test(n) ? n : null;
};

/** Deux entreprises du même métier ne reçoivent pas la même page : couleur d'accent et ordre des parties, tirés du jeton. */
const ACCENTS = [null, "#ffc533", "#7fd1ae", "#ff9e7a", "#9cc3ff"];
function varier(html: string, jeton: string) {
  let n = 0; for (const c of jeton) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  const accent = ACCENTS[n % ACCENTS.length];
  if (accent) html = html.replace(/--v:#[0-9a-f]{3,6}/i, `--v:${accent}`);
  if ((n >>> 4) % 2) html = html.replace(/(<section class="ph">[\s\S]*?<\/section>)(\s*)(<section class="faq">[\s\S]*?<\/section>)/, "$3$2$1");
  return html;
}

const remplir = (html: string, v: Record<string, string>) => html.replace(/\{\{([A-Z_]+)\}\}/g, (_, c: string) => v[c] ?? "");
function page(g: Gabarit, d: { nom: string; aVille: string; telephone: string | null; avis: string; fin: string; donnees: string }) {
  let h = g.html;
  if (!d.telephone) h = h.replaceAll("Appeler le {{TEL}}", "Être rappelé").replaceAll('href="tel:{{TELN}}"', 'href="#fin"').replaceAll('href="sms:{{TELN}}"', 'href="#fin"').replaceAll("{{TEL}}", "Votre numéro ici");
  return remplir(h, { NOM: d.nom, A_VILLE: d.aVille, TEL: d.telephone?.replace(/(\d\d)(?=\d)/g, "$1 ") ?? "", TELN: d.telephone ?? "", AVIS: d.avis, FIN: d.fin, DONNEES: `${d.telephone ? ` data-tel="${d.telephone}"` : ""}${d.donnees}` });
}

/** Page privée d'une entreprise. Fonction pure : aucune IA, aucun appel réseau. */
export function rendreSite(f: Fiche): string {
  const g = GABARITS[f.metier] ?? GABARITS.finitions, nom = e(joli(f.nom)), adresse = `/proposition/${encodeURIComponent(f.jeton)}`;
  return page({ ...g, html: varier(g.html, f.jeton) }, {
    nom, aVille: e(aVille(joli(f.ville))), telephone: tel(f.telephone), donnees: f.mesure ? ` data-mesure="${adresse}/mesure"` : "",
    avis: `Proposition réalisée par SHW3D pour ${nom}. Ce n'est pas son site officiel.`,
    fin: `<section class="fin" id="fin"><div class="w"><h2>Ce site peut devenir le vôtre.</h2><p>Les textes, les couleurs et les services se changent. Votre logo, vos photos et votre nom de domaine prennent leur place. ${PRIX_SITE}.</p>
<form method="post" action="${adresse}"><button class="b" name="reponse" value="interesse">Ça m'intéresse</button> <button class="b x" name="reponse" value="retirer">Supprimer cette page</button></form>
<small>Page privée, absente des moteurs de recherche${f.expire ? `, supprimée automatiquement le ${e(f.expire)}` : ""}. Elle utilise seulement des informations professionnelles publiques : nom, activité, ville et téléphone. <a href="https://shw3d.pro/legal/confidentialite">Vos données</a></small></div></section>`,
  });
}

/** Exemple public, au nom d'une entreprise inventée et avec un numéro réservé à la fiction. */
export function rendreExemple(metier: string): string | null {
  const g = Object.hasOwn(GABARITS, metier) ? GABARITS[metier] : null;
  return g && page(g, { nom: g.nom, aVille: "à Vincennes", telephone: "0199001234", donnees: "", avis: "Exemple réalisé par SHW3D. Entreprise fictive.",
    fin: `<section class="fin" id="fin"><div class="w"><h2>Votre métier, votre site.</h2><p>Vos couleurs, vos photos, vos services et votre nom de domaine prennent la place de cet exemple. ${PRIX_SITE}.</p><a class="b" href="/creation-site">Voir l'offre</a> <a class="b x" href="/exemples-sites">Voir les autres métiers</a></div></section>` });
}
