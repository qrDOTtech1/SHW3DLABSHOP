/** Règles de la recherche de sites faibles : fonctions pures, sans réseau ni base, sans aucune IA. Dans le doute, on écarte. */
import { casseTitre, nomIllisible, type ResultatSirene } from "@/lib/sirene";
import { choisirEmail, domaine, extraireEmails } from "@/lib/collecte";

/** Code NAF -> métier du moteur de démonstration. */
export const NAF_DEMO: [string, string][] = [
  ["43.22A", "plombier"], ["43.22B", "chauffagiste"], ["43.21A", "electricien"], ["43.32A", "menuisier"], ["43.32B", "serrurier"],
  ["43.34Z", "peintre"], ["43.91B", "couvreur"], ["43.33Z", "carreleur"], ["43.39Z", "finitions"], ["45.20A", "garage"],
];

export const norm = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[’‘]/g, "'").toLowerCase();
const compact = (s: string) => norm(s).replace(/[^a-z0-9]/g, "");

/** Réseaux, franchises, marques et grands groupes des métiers visés. */
const RESEAUX = `midas|speedy|norauto|feu vert|top garage|ad expert|garage ad|ad carrosserie|eurorepar|euromaster|carglass|bosch car|motrio|precisium|
renault|peugeot|citroen|dacia|toyota|volkswagen|audi|bmw|mercedes|ford|opel|fiat|nissan|hyundai|kia|skoda|volvo|honda|mazda|suzuki|tesla|
point s|first stop|best drive|bestdrive|roady|avatacar|profil plus|siligom|vulco|delko|carter cash|autofit|technicar|proximeca|five star|axial|eurotyre|garage premier|
mondial pare brise|rapid pare brise|france pare brise|a plus glass|mobivia|
engie|veolia|spie|vinci|eiffage|bouygues|equans|idex|dalkia|proxiserve|iserba|suez|axima|synerciel|homeserve|darty|iza|hellocasa|mesdepanneurs|
leroy merlin|castorama|brico depot|bricorama|mr bricolage|point p|lapeyre|k par k|kpark|tryba|illico|axeo|la maison des travaux|camif habitat|avenir renovations|
repar stores|repar'stores|storistes de france|art et fenetres|grosfillex|oknoplast|komilfo|monsieur store|isofrance|huis clos|technal|k line|fichet|picard serrures|
attila|technitoit|daikin|vaillant|viessmann|schmidt|cuisinella|mobalpa|ixina|artipole`.split("|").map((x) => x.trim()).filter(Boolean);
const RESEAUX_MOTS = new RegExp(`(?<![a-z0-9])(${RESEAUX.map((r) => r.replace(/ /g, "[ .&-]?")).join("|")})(?![a-z0-9])`);
const RESEAUX_COLLES = RESEAUX.map(compact).filter((r) => r.length >= 7 && r !== "garagead");

/** Nom, enseigne ou domaine appartenant à un réseau connu. */
export function estReseau(...textes: (string | null | undefined)[]): boolean {
  return textes.some((t) => { if (!t) return false; const c = compact(t); return RESEAUX_MOTS.test(norm(t)) || RESEAUX_COLLES.some((r) => c.includes(r)); });
}

/** Le site lui-même dit appartenir à un réseau ou à une franchise. */
export const annonceReseau = (texte: string) =>
  /devenir franchise|devenez franchise|reseau de franchise|nos franchises|franchiseur|rejoindre (le|notre) reseau|rejoignez (le|notre) reseau|(membre|adherent) du reseau|nos \d+ (agences|garages|magasins|centres|succursales)/.test(norm(texte));

/** Le site demande à ne pas être démarché : on le respecte. */
export const refuseDemarchage = (texte: string) =>
  /(pas de|aucun|refus\w* (de |du |le |tout )*|stop (au )?|non au )\s*demarchage|demarchage (commercial )?(interdit|refuse|s'abstenir)|demarcheurs? s'abstenir/.test(norm(texte));

type Etab = NonNullable<ResultatSirene["matching_etablissements"]>[number] & { commune?: string | null; nom_commercial?: string | null; statut_diffusion_etablissement?: string | null };
export type EntrepriseSirene = Omit<ResultatSirene, "matching_etablissements"> & {
  etat_administratif?: string | null; categorie_entreprise?: string | null; tranche_effectif_salarie?: string | null; nombre_etablissements_ouverts?: number | null;
  statut_diffusion?: string | null; opposition_diffusion_commerciale?: boolean | null; matching_etablissements?: Etab[];
};
export type Candidat = { siren: string; nom: string; raison: string; metier: string; codePostal: string; ville: string; commune: string };

/** Effectifs INSEE de moins de 50 salariés (NN et 00 : aucun ou non renseigné). Tout autre code est écarté. */
const PETITS_EFFECTIFS = new Set(["NN", "00", "01", "02", "03", "11", "12"]);
const FORMES = /(?<![a-z0-9])(sarl|sasu|sas|eurl|snc|sa|societe|ste|ets|etablissements|entreprise)(?![a-z0-9])/g;

/** Entreprise SIRENE -> candidat, ou la raison de l'écarter. */
export function filtrerEntreprise(r: EntrepriseSirene, metier: string): { candidat: Candidat } | { exclu: "fermee" | "diffusion" | "reseau" | "taille" | "particulier" | "nom" } {
  const e = (r.matching_etablissements ?? []).find((x) => x.etat_administratif === "A");
  if (!e || !/^\d{9}$/.test(r.siren ?? "") || (r.etat_administratif && r.etat_administratif !== "A")) return { exclu: "fermee" };
  if (r.statut_diffusion !== "O" || (e.statut_diffusion_etablissement ?? "O") !== "O" || r.opposition_diffusion_commerciale === true) return { exclu: "diffusion" };
  const enseigne = (e.liste_enseignes ?? []).map((x) => x?.trim()).find(Boolean) ?? e.nom_commercial?.trim() ?? "";
  const brut = (r.nom_complet ?? r.nom_raison_sociale ?? "").replace(/\s*\([^)]*\)/g, "").trim();
  if (estReseau(r.nom_complet, r.nom_raison_sociale, ...(e.liste_enseignes ?? []), e.nom_commercial)) return { exclu: "reseau" };
  if (r.categorie_entreprise === "GE" || r.categorie_entreprise === "ETI" || !PETITS_EFFECTIFS.has(r.tranche_effectif_salarie ?? "NN")
    || (r.nombre_etablissements_ouverts ?? 1) > 3) return { exclu: "taille" };
  const nj = String(r.nature_juridique ?? "");
  const individuel = nj.startsWith("1") || r.complements?.est_entrepreneur_individuel === true;
  if (individuel && !enseigne) return { exclu: "particulier" };
  // Le code 43.34Z réunit peintres et vitriers : un miroitier recevait une démo de peintre (19/12). « Peinture et vitrerie » reste un peintre.
  const tousNoms = norm([enseigne, brut].join(" "));
  if (metier === "peintre" && /miroit|vitrer(ie|ies)|vitriers?|vitrages?/.test(tousNoms) && !/peint|decor|ravalement/.test(tousNoms)) return { exclu: "nom" };
  const nom = (enseigne || brut).split(/\s*[;/|]\s*/)[0].replace(/^(sarl|sasu|sas|eurl|snc|sa)\s+|\s+(sarl|sasu|sas|eurl|snc|sa)$/gi, "").trim();
  if (!nom || nj.startsWith("7") || nj.startsWith("8") || nj.startsWith("92") || (!enseigne && nomIllisible(brut))) return { exclu: "nom" };
  return { candidat: { siren: r.siren!, nom: nomPropre(nom), raison: brut, metier, codePostal: e.code_postal ?? "", ville: e.libelle_commune ?? "", commune: e.commune ?? "" } };
}

/** Casse lisible ; un sigle sans voyelle reste en capitales (« BC Compagnon Couvreur »). */
export const nomPropre = (n: string) => casseTitre(n).replace(/(?<![\p{L}'’-])\p{L}{2,4}(?![\p{L}'’-])/gu, (w) => (/[aeiouyàâéèêëîïôöùûü]/i.test(w) || /^(st|ste|mr|dr)$/i.test(w) ? w : w.toUpperCase()));

const mots = (nom: string) => norm(nom).replace(FORMES, " ").match(/[a-z0-9]+/g) ?? [];

/** Domaines plausibles d'une entreprise, à partir de son enseigne et de son nom. */
export function domainesPossibles(c: Pick<Candidat, "nom" | "raison"> & Partial<Pick<Candidat, "codePostal" | "ville">>): string[] {
  const surs: string[] = [], larges: string[] = [], dep = (c.codePostal ?? "").slice(0, 2), ville = norm(c.ville ?? "").replace(/[^a-z0-9]+/g, "");
  for (const n of [c.nom, c.raison]) {
    const m = mots(n), colle = m.join("");
    if (colle.length < 5) continue;
    const ajouter = (l: string[], x: string[]) => { for (const b of new Set([x.join(""), x.join("-")])) if (b.length >= 5 && b.length < 50) l.push(`${b}.fr`, `${b}.com`); };
    ajouter(surs, m);
    // Noms longs : souvent raccourcis dans l'adresse. Noms courants : souvent suivis du département ou de la ville.
    if (m.length >= 3) { ajouter(larges, m.slice(0, 2)); ajouter(larges, m.slice(0, -1)); }
    if (dep) larges.push(`${colle}${dep}.fr`);
    if (ville && !colle.includes(ville)) larges.push(`${colle}-${ville}.fr`, `${colle}${ville}.fr`);
  }
  return [...new Set([...surs, ...larges])].slice(0, 18);       // une adresse devinée ne vaut rien sans preuve : SIREN ou nom et commune
}

// ── Pages lues
const ENTITES: Record<string, string> = { nbsp: " ", copy: "©", amp: "&", quot: '"', apos: "'", eacute: "é", egrave: "è", agrave: "à", ccedil: "ç", ecirc: "ê", ocirc: "ô", acirc: "â", icirc: "î", ucirc: "û", ugrave: "ù", commat: "@", period: ".", lt: "<", gt: ">" };
export const decoder = (t: string) => t.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, k: string) => {
  if (k[0] !== "#") return ENTITES[k.toLowerCase()] ?? m;
  const n = /^#x/i.test(k) ? parseInt(k.slice(2), 16) : Number(k.slice(1));
  return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m;
});
const sansCode = (html: string) => html.replace(/<!--[\s\S]*?-->/g, " ").replace(/<(script|style|noscript)\b[\s\S]*?<\/\1\s*>/gi, " ");
export const texteVisible = (html: string) => decoder(sansCode(html).replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ");

/** Page d'attente, domaine à vendre ou site en construction. */
export const pageVide = (html: string) => html.length < 400
  || /domain(e)? (is )?(for sale|a vendre)|parked|sedoparking|domaine.{0,30}(est|a) (a vendre|reserve|enregistre)|site en construction|parkingcrew|afternic|dan\.com|this domain/.test(norm(html.slice(0, 20_000)));

/** Un script écrit l'année courante dans la page : l'année lue dans le HTML n'est pas celle que voit le visiteur. */
const anneeParScript = (html: string) => /getFullYear/.test(html)
  && (/(innerHTML|textContent|innerText|\.text\(|\.html\(|write(ln)?\()[^;]{0,120}getFullYear/.test(html) || /(id|class)\s*=\s*["'][^"']*(year|annee|année)/i.test(html));

/** Année de copyright la plus récente affichée ; null si absente ou écrite par un script. Les licences de code (« Copyright 2015 » en commentaire) ne comptent pas. */
export function anneeCopyright(html: string): number | null {
  if (anneeParScript(html)) return null;
  let max: number | null = null;
  const sansBlocs = sansCode(html);
  for (const m of sansBlocs.matchAll(/©|&copy;|&#169;|&#xa9;|copyright/gi)) if (/<(span|time)\b[^>]*>\s*<\/\1>|\{\{/i.test(sansBlocs.slice(m.index, m.index + 120))) return null;
  const t = texteVisible(html);
  for (const m of t.matchAll(/©|copyright/gi)) {
    const autour = t.slice(Math.max(0, m.index - 14), m.index + 70);
    for (const a of autour.matchAll(/(?<!\d)(19[89]\d|20\d\d)(?!\d)/g)) max = Math.max(max ?? 0, Number(a[1]));
  }
  return max;
}

/** Trace d'activité depuis 2022 : date, avis, image ou fichier daté. Le site vit, même si son bas de page n'a pas suivi. */
export const siteVivant = (html: string) => /(?<!\d)(202[2-9]|20[3-9]\d)(?!\d)/.test(html);

/** Petits défauts, gênants pour un client ou pour Google. Un seul ne suffit jamais à retenir un site. */
export function petitsDefauts(html: string): string[] {
  const d: string[] = [], code = html.replace(/<!--[\s\S]*?-->/g, "");
  if (/(?<![\d+])0[1-9](?:[ .-]?\d\d){4}(?!\d)/.test(texteVisible(html)) && !/(tel:|callto:)/i.test(code)) d.push("Téléphone non cliquable");
  if (!/<meta\b[^>]*name\s*=\s*["']?description/i.test(code)) d.push("Pas de description pour Google");
  const titre = texteVisible(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(code)?.[1] ?? "").trim();
  if (titre.length < 12 || /^(accueil|home|bienvenue|index|mon site|untitled|sans titre)\b/i.test(titre)) d.push("Titre de page vague");
  if (!/<h1\b/i.test(code)) d.push("Pas de titre principal");
  return d;
}

/** Défauts objectifs et vérifiables, jamais un avis sur l'apparence. `sansHttps` n'est vrai que si l'échec https est certain. */
export function defauts(p: { sansHttps: boolean; accueil: string; autres?: string[] }): string[] {
  const d: string[] = [];
  if (p.sansHttps) d.push("Pas de https");
  if (!/<meta\b[^>]*name\s*=\s*["']?viewport/i.test(p.accueil)) d.push("Pas d'affichage mobile");
  // une seule page à jour suffit à lever le doute
  const annees = [p.accueil, ...(p.autres ?? [])].map(anneeCopyright).filter((a): a is number => a !== null);
  const annee = annees.length ? Math.max(...annees) : null;
  // Une vieille année en bas de page ne suffit pas si le site est adapté au mobile et montre une activité récente
  const vivant = [p.accueil, ...(p.autres ?? [])].some(siteVivant);
  if (annee !== null && !anneeParScript(p.accueil) && annee <= (d.length ? 2021 : 2019) && (d.length || !vivant)) d.push(`Copyright ${annee}`);
  // Sans défaut majeur : il faut un cumul, téléphone non cliquable et un autre, ou trois petits défauts
  const petits = petitsDefauts(p.accueil);
  if (d.length || petits.length >= 3 || (petits.length >= 2 && petits[0] === "Téléphone non cliquable")) d.push(...petits);
  return d;
}

/** Parcours mélangé : d'une étape à l'autre, on change de ville et de métier, et chaque couple est visité une seule fois. */
export const coupleDe = (etape: number, villes: number) => { const n = villes * NAF_DEMO.length, k = ((etape % n) * 1237) % n; return { ville: Math.floor(k / NAF_DEMO.length), naf: k % NAF_DEMO.length }; };

const CHIFFRES_SIREN = "(\\d{3}[\\s.]?\\d{3}[\\s.]?\\d{3})";

/** Preuve que le site est bien celui de l'entreprise : son SIREN, sinon son nom ET sa commune, sans autre SIREN affiché. */
export function preuveSite(texte: string, c: Pick<Candidat, "siren" | "nom" | "raison" | "codePostal" | "ville">): "siren" | "ville" | null {
  const t = norm(texte).replace(/\s+/g, " ");
  if (new RegExp(`(?:(?<!\\d)|fr ?\\d{2} ?)${c.siren.split("").join("[\\s.]?")}`).test(t)) return "siren";
  for (const m of t.matchAll(new RegExp(`(?:siren|siret|rcs|r\\.c\\.s)[^0-9]{0,40}${CHIFFRES_SIREN}`, "g")))
    if (!/heberg|ovh|ionos|1&1|o2switch|infomaniak|gandi|amen|online/.test(t.slice(Math.max(0, m.index - 200), m.index + m[0].length))) return null;
  const c0 = compact(t);
  const nomPresent = [c.nom, c.raison].some((n) => { const m = mots(n); return m.join("").length >= 5 && c0.includes(m.join("")); });
  if (!nomPresent) return null;
  const ville = (v: string) => ` ${norm(v).replace(/[^a-z0-9]+/g, " ").replace(/\bsainte?\b/g, "st").trim()} `;
  const lieu = (/^\d{5}$/.test(c.codePostal) && new RegExp(`(?<!\\d)${c.codePostal.slice(0, 2)} ?${c.codePostal.slice(2)}(?!\\d)`).test(t))
    || (c.ville.trim().length >= 3 && ville(t).includes(ville(c.ville)));
  return lieu ? "ville" : null;
}

// ── Contact publié sur le site
const FOURNISSEURS = new Set(["gmail.com", "orange.fr", "wanadoo.fr", "free.fr", "sfr.fr", "neuf.fr", "laposte.net", "hotmail.fr", "hotmail.com", "outlook.fr", "outlook.com", "live.fr", "yahoo.fr", "yahoo.com", "bbox.fr", "numericable.fr", "icloud.com", "club-internet.fr", "aol.com", "msn.com"]);
const NON_CONTACT = /^(no-?reply|ne-?pas-?repondre|dpo|rgpd|gdpr|privacy|abuse|webmaster|postmaster|hostmaster|admin|root|recrutement|emploi|rh|support|votre|nom|prenom|email|adresse|test)([._+-]|@)/;
const base = (d: string) => d.split(".").slice(-2)[0] ?? d;

/** Adresse de l'entreprise elle-même : son domaine (ou le même nom en .fr/.com), ou une boîte courante. Jamais celle d'un prestataire. */
export function emailAcceptable(email: string, site: string): boolean {
  const d = email.split("@")[1] ?? "", s = domaine(site);
  if (NON_CONTACT.test(email) || !/^[a-z0-9._%+-]{1,40}@[a-z0-9.-]+\.[a-z]{2,10}$/.test(email)) return false;
  return FOURNISSEURS.has(d) || d === s || d.endsWith(`.${s}`) || s.endsWith(`.${d}`) || (base(d) === base(s) && base(s).length >= 5);
}

export function choisirContact(pages: { url: string; html: string }[], site: string): { email: string; page: string } | null {
  const tous = pages.flatMap((p) => extraireEmails(decoder(p.html)).filter((e) => emailAcceptable(e, site)).map((email) => ({ email, page: p.url })));
  const choix = choisirEmail([...new Set(tous.map((x) => x.email))], site);
  return choix ? tous.find((x) => x.email === choix)! : null;
}

/** Premier numéro français publié (lien d'appel d'abord). Ni surtaxé, ni inventé : "" sinon. */
export function telephoneDuSite(htmls: string[]): string {
  const net = (t: string) => { const n = t.replace(/[^\d+]/g, "").replace(/^(\+33|0033)0?/, "0"); return /^0[1-79]\d{8}$/.test(n) ? n : ""; };
  for (const h of htmls) for (const m of h.matchAll(/href\s*=\s*["']tel:([^"']+)/gi)) { let v = m[1]; try { v = decodeURIComponent(v); } catch { /* tel quel */ } const n = net(v); if (n) return n; }
  for (const h of htmls) for (const m of texteVisible(h).matchAll(/(?<!\d)(?:\+33 ?(?:\(0\) ?)?|0)[1-79](?:[ .-]?\d{2}){4}(?!\d)/g)) { const n = net(m[0].replace("(0)", "")); if (n) return n; }
  return "";
}

/** robots.txt : le chemin est-il permis à notre robot ? (groupe à notre nom, sinon « * » ; règle la plus longue, Allow à égalité). */
export function robotsPermet(robots: string, chemin: string, agent = "shw3d"): boolean {
  const groupes: { agents: string[]; regles: { ok: boolean; motif: string }[] }[] = [];
  let finAgents = true;
  for (const brut of robots.replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const m = /^([a-z-]+)\s*:\s*(.*)$/i.exec(brut.replace(/#.*/, "").trim());
    if (!m) continue;
    const cle = m[1].toLowerCase(), val = m[2].trim();
    if (cle === "user-agent") {
      if (finAgents) groupes.push({ agents: [], regles: [] });
      finAgents = false; groupes[groupes.length - 1].agents.push(val.toLowerCase());
    } else if (cle === "allow" || cle === "disallow") {
      finAgents = true;
      if (val && groupes.length) groupes[groupes.length - 1].regles.push({ ok: cle === "allow", motif: val });
    }
  }
  const aNous = groupes.filter((g) => g.agents.some((a) => a !== "*" && a.startsWith(agent)));
  const regles = (aNous.length ? aNous : groupes.filter((g) => g.agents.includes("*"))).flatMap((g) => g.regles);
  let meilleure = { long: -1, ok: true };
  for (const r of regles) {
    const re = new RegExp("^" + r.motif.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/\*+/g, ".*").replace(/\$(?!$)/g, "\\$"));
    if (re.test(chemin) && (r.motif.length > meilleure.long || (r.motif.length === meilleure.long && r.ok))) meilleure = { long: r.motif.length, ok: r.ok };
  }
  return meilleure.ok;
}

// ── Parcours France entière : commune x code NAF x page
export const PAGES_MAX = 10, ESSAIS_MAX = 3;
export type Avancement = { etape: number; page: number; essais: number };
/** Position suivante ; une page en échec est retentée ESSAIS_MAX fois puis sautée. Après la dernière étape, on repart au début. */
export function avancer(a: Avancement, r: { ok: boolean; totalPages: number }, nbEtapes: number): Avancement {
  if (!r.ok && a.essais + 1 < ESSAIS_MAX) return { ...a, essais: a.essais + 1 };
  if (r.ok && a.page < Math.min(PAGES_MAX, r.totalPages)) return { etape: a.etape, page: a.page + 1, essais: 0 };
  return { etape: (a.etape + 1) % nbEtapes, page: 1, essais: 0 };
}
