import "server-only";
import { db } from "@/lib/db";
import { geocoder } from "@/lib/postal";
import { cleDoublon } from "@/lib/prospection";
import {
  changements, choisirEmail, codePostalFrancais, extraireEmails, lireTags, MAX_SITES_PAR_RUN, OVERPASS,
  avancerCycle, choisirRegleDue, ESSAIS_MAX_VILLE, etapesCycle, type EtatCycle,
  requeteRayon, requeteVille, robotsInterdit, USER_AGENT, versProspect, type ElementOsm, type ProspectOsm,
} from "@/lib/collecte";

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Requête Overpass : miroirs essayés dans l'ordre (échec réseau, 429 ou 5xx = miroir suivant). */
async function overpass(q: string): Promise<ElementOsm[]> {
  let derniere = "";
  // Les serveurs publics saturent souvent (429/502/503/504) : plusieurs essais espacés avant de passer au miroir suivant.
  for (const url of OVERPASS) {
    for (const attente of [0, 15_000, 45_000]) {
      if (attente) await pause(attente);
      try {
        const r = await fetch(url, {
          method: "POST", body: new URLSearchParams({ data: q }), signal: AbortSignal.timeout(75_000),
          headers: { "User-Agent": USER_AGENT, "Content-Type": "application/x-www-form-urlencoded" },
        });
        const texte = await r.text();
        if (r.ok && texte.trimStart().startsWith("{")) return (JSON.parse(texte) as { elements?: ElementOsm[] }).elements ?? [];
        derniere = `${new URL(url).hostname} : ${r.ok ? "réponse invalide" : `HTTP ${r.status}`}`;
        if (r.ok || ![429, 502, 503, 504].includes(r.status)) break;      // erreur durable : miroir suivant
      } catch (e) { derniere = `${new URL(url).hostname} : ${(e as Error).message}`; }
    }
    await pause(2000);
  }
  throw new Error(derniere || "Overpass injoignable");
}

/** Code postal via la Base Adresse Nationale (adresse + ville). */
async function codePostalBan(adresse: string, ville: string): Promise<string> {
  try {
    const r = await fetch(`https://api-adresse.data.gouv.fr/search/?q=${encodeURIComponent(`${adresse} ${ville}`)}&limit=1`, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) return "";
    const j = (await r.json()) as { features?: { properties?: { postcode?: string; score?: number } }[] };
    const p = j.features?.[0]?.properties;
    return p?.postcode && (p.score ?? 0) >= 0.5 ? p.postcode : "";
  } catch { return ""; }
}

/** Lit une page du même site : HTML seulement, 500 Ko maximum, 5 s. */
async function lirePage(url: string, origine: string): Promise<string | null> {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(5000), redirect: "follow", headers: { "User-Agent": USER_AGENT } });
    if (!r.ok || new URL(r.url || url).origin !== origine) return null;
    if (!(r.headers.get("content-type") ?? "").includes("text/html")) return null;
    if (Number(r.headers.get("content-length") ?? 0) > 500_000) return null;
    const reader = r.body?.getReader();
    if (!reader) return null;
    const morceaux: Uint8Array[] = []; let taille = 0;
    while (taille < 500_000) {
      const { done, value } = await reader.read();
      if (done) break;
      morceaux.push(value); taille += value.length;
    }
    await reader.cancel().catch(() => {});
    return new TextDecoder().decode(Buffer.concat(morceaux).subarray(0, 500_000));
  } catch { return null; }
}

/** Cherche un email sur le site (accueil, /contact, /mentions-legales) si robots.txt ne l'interdit pas. */
export async function emailDuSite(site: string): Promise<{ email: string; page: string } | null> {
  let base: URL;
  try { base = new URL(/^https?:\/\//i.test(site) ? site : "http://" + site); } catch { return null; }
  try {
    const r = await fetch(new URL("/robots.txt", base.origin), { signal: AbortSignal.timeout(5000), headers: { "User-Agent": USER_AGENT } });
    if (r.ok && robotsInterdit((await r.text()).slice(0, 100_000))) return null;
  } catch { /* pas de robots.txt lisible : autorisé */ }
  const trouves: { email: string; page: string }[] = [];
  for (const chemin of ["/", "/contact", "/nous-contacter", "/mentions-legales", "/mentions", "/legal"]) {
    const page = new URL(chemin, base.origin).toString();
    const html = await lirePage(page, base.origin);
    if (html) for (const e of extraireEmails(html)) trouves.push({ email: e, page });
    // une adresse du domaine du site suffit ; sinon on continue à chercher mieux sur les pages suivantes
    const choix = choisirEmail(trouves.map((t) => t.email), site);
    if (choix && choix.endsWith("@" + base.hostname.replace(/^www\./, ""))) return trouves.find((x) => x.email === choix)!;
  }
  const choix = choisirEmail(trouves.map((t) => t.email), site);
  return choix ? trouves.find((x) => x.email === choix)! : null;
}

export type ResultatRun = {
  ajouts: number; majs: number; archives: number; emails: number; erreur: string | null;
  ville: string; etape: number; nbEtapes: number; finCycle: boolean;
};

type Regle = NonNullable<Awaited<ReturnType<typeof db.regleCollecte.findUnique>>>;

/**
 * Traite UNE étape du cycle de la règle (une ville, ou la zone « rayon ») : collecte OSM, dédoublonnage, enregistrement
 * immédiat, emails (MAX_SITES_PAR_RUN), puis avance le cycle. Archivage seulement en fin de cycle complet sans étape sautée.
 * Un passage reste court : un redémarrage du serveur ne perd au plus qu'une ville, reprise au passage suivant.
 */
export async function lancerRegle(regle: Regle): Promise<ResultatRun> {
  const debut = new Date();
  const etapes = etapesCycle(regle);
  const nbEtapes = Math.max(1, etapes.length);
  const index = regle.prochaineVille < etapes.length ? regle.prochaineVille : 0;   // liste raccourcie entre-temps : on repart du début
  const etat: EtatCycle = index === regle.prochaineVille
    ? { prochaineVille: index, essaisVille: regle.essaisVille, echecsCycle: regle.echecsCycle }
    : { prochaineVille: 0, essaisVille: 0, echecsCycle: 0 };
  const nouveauCycle = etat.prochaineVille === 0 && etat.essaisVille === 0;
  const cycleDebut = nouveauCycle || !regle.cycleDebut ? debut : regle.cycleDebut;
  const ville = etapes[index] ?? "";
  const run = await db.runCollecte.create({ data: { regleId: regle.id, debut, ville: ville || (regle.zoneType === "rayon" ? regle.centre : null) } });
  if (cycleDebut !== regle.cycleDebut) await db.regleCollecte.update({ where: { id: regle.id }, data: { cycleDebut } });
  const res: ResultatRun = { ajouts: 0, majs: 0, archives: 0, emails: 0, erreur: null, ville, etape: index + 1, nbEtapes, finCycle: false };
  let erreur: string | null = null;
  // erreur de configuration (pas de filtre, pas de ville, centre introuvable) : pas d'avancée, rien à retenter
  let configInvalide = false;
  try {
    if (!lireTags(regle.tags).length) { configInvalide = true; throw new Error("Aucun filtre OSM valide (format cle=valeur)."); }
    if (!etapes.length) { configInvalide = true; throw new Error("Aucune ville."); }
    let elements: ElementOsm[];
    if (regle.zoneType === "rayon") {
      const c = await geocoder(regle.centre);
      if (!c) throw new Error(`Centre introuvable : « ${regle.centre} ».`);
      elements = await overpass(requeteRayon(regle.tags, c.lat, c.lon, regle.rayonKm ?? 5));
    } else elements = await overpass(requeteVille(regle.tags, ville));

    // clés existantes, puis enregistrement immédiat de chaque prospect
    const existants = await db.prospect.findMany({ where: { businessId: regle.businessId },
      select: { id: true, osmId: true, statut: true, telephone: true, email: true, site: true, horaires: true, adresse: true, entreprise: true, ville: true } });
    const parOsm = new Map(existants.filter((p) => p.osmId).map((p) => [p.osmId!, p]));
    const cles = new Set(existants.flatMap((p) => cleDoublon(p)));
    const vus = new Set<string>();
    const nouveaux: { id: string; site: string }[] = [];
    for (const e of elements) {
      const p = versProspect(e, { metier: regle.metier, ville, date: debut });
      if (!p || vus.has(p.osmId)) continue;
      vus.add(p.osmId);
      if (p.codePostal && !codePostalFrancais(p.codePostal)) continue;     // commune homonyme hors de France
      const deja = parOsm.get(p.osmId);
      if (deja) {
        // « ne plus contacter » : jamais mis à jour pour relancer
        if (deja.statut === "stop") continue;
        const d = changements(deja, p);
        await db.prospect.update({ where: { id: deja.id }, data: { ...d, vuOsmLe: new Date(), archive: false } });
        if (Object.keys(d).length) res.majs++;
        continue;
      }
      if (cleDoublon(p).some((k) => cles.has(k))) continue;
      if (p.adresse && !p.codePostal) p.codePostal = await codePostalBan(p.adresse, p.ville);
      if (p.codePostal && !codePostalFrancais(p.codePostal)) continue;
      const cree = await creer(regle, p);
      if (!cree) continue;
      cleDoublon(p).forEach((k) => cles.add(k));
      res.ajouts++;
      if (p.site && !p.email) nouveaux.push({ id: cree, site: p.site });
    }

    // emails des nouveaux prospects (le surplus est repris par la recherche d'emails du cron horaire)
    if (regle.enrichirEmails) {
      for (const [i, n] of nouveaux.slice(0, MAX_SITES_PAR_RUN).entries()) {
        if (i) await pause(1000);
        const t = await emailDuSite(n.site).catch(() => null);
        if (!t || cles.has("e:" + t.email)) continue;
        const p = await db.prospect.findUnique({ where: { id: n.id }, select: { source: true, email: true } });
        if (!p || p.email) continue;
        await db.prospect.update({ where: { id: n.id }, data: { email: t.email, source: `${p.source} | email : ${t.page} (collecte ${debut.toISOString().slice(0, 10)})`.slice(0, 1000) } });
        cles.add("e:" + t.email);
        res.emails++;
      }
    }
  } catch (e) { erreur = (e as Error).message; }

  const nom = ville || regle.centre || regle.nom;
  let data: Record<string, unknown>;
  if (configInvalide) {
    data = { derniereErreur: erreur };
  } else {
    const suite = avancerCycle(etat, nbEtapes, !erreur);
    res.finCycle = suite.finCycle;
    if (erreur) erreur = `${nom} : ${erreur}${suite.sautee ? ` (étape sautée après ${ESSAIS_MAX_VILLE} essais)` : ` (essai ${suite.essaisVille}/${ESSAIS_MAX_VILLE}, nouvel essai au prochain passage)`}`;
    if (suite.archiver) {
      const a = await db.prospect.updateMany({
        where: { businessId: regle.businessId, regleId: regle.id, archive: false, statut: "a_contacter",
          OR: [{ vuOsmLe: null }, { vuOsmLe: { lt: cycleDebut } }] },
        data: { archive: true },
      });
      res.archives = a.count;
    }
    data = { prochaineVille: suite.prochaineVille, essaisVille: suite.essaisVille, echecsCycle: suite.echecsCycle,
      ...(suite.finCycle ? { dernierRun: new Date(), cycleDebut: null } : {}),
      // l'erreur reste affichée jusqu'à la fin du cycle suivant sans erreur
      ...(erreur ? { derniereErreur: erreur.slice(0, 1000) } : suite.archiver ? { derniereErreur: null } : {}) };
  }
  res.erreur = erreur ? erreur.slice(0, 1000) : null;
  await db.$transaction([
    db.runCollecte.update({ where: { id: run.id }, data: { fin: new Date(), ajouts: res.ajouts, majs: res.majs, archives: res.archives, emails: res.emails, erreur: res.erreur } }),
    db.regleCollecte.update({ where: { id: regle.id }, data }),
  ]);
  return res;
}

async function creer(regle: Regle, p: ProspectOsm): Promise<string | null> {
  try {
    const c = await db.prospect.create({ data: {
      businessId: regle.businessId, regleId: regle.id, osmId: p.osmId, entreprise: p.entreprise, metier: p.metier,
      adresse: p.adresse, codePostal: p.codePostal, ville: p.ville, telephone: p.telephone, email: p.email, site: p.site,
      horaires: p.horaires, lat: p.lat, lon: p.lon, source: p.source, statut: "a_contacter", vuOsmLe: new Date(),
    }, select: { id: true } });
    return c.id;
  } catch { return null; }   // contrainte unique (businessId, osmId) : déjà créé par un autre run
}

/** Cron horaire : UNE étape (une ville) d'UNE règle due par appel, les cycles en cours d'abord. */
export async function collecteCron(maintenant = new Date()) {
  // un passage ne traite qu'une ville : au-delà de 15 min, il a été tué (redémarrage du serveur)
  const ilYa15min = new Date(maintenant.getTime() - 15 * 60_000);
  await db.runCollecte.updateMany({ where: { fin: null, debut: { lt: ilYa15min } }, data: { fin: maintenant, erreur: "Interrompu (redémarrage du serveur)." } });
  if (await db.runCollecte.count({ where: { fin: null } })) return null;          // un passage est déjà en cours
  // Plusieurs villes par passage (budget de 4 min, 12 villes au plus) : chaque ville est enregistrée dès qu'elle est faite,
  // un redémarrage ne perd donc que la ville en cours.
  const debut = Date.now(); const faits: { regle: string; ajouts: number }[] = [];
  for (let i = 0; i < 12 && Date.now() - debut < 4 * 60_000; i++) {
    const due = choisirRegleDue(await db.regleCollecte.findMany({ where: { active: true } }), new Date());
    if (!due) break;
    const r = await lancerRegle(due);
    faits.push({ regle: due.nom, ajouts: r.ajouts });
  }
  return faits.length ? { villes: faits.length, ajouts: faits.reduce((t, f) => t + f.ajouts, 0), detail: faits } : null;
}
