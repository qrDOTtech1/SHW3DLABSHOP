import "server-only";
import { db } from "@/lib/db";
import { geocoder } from "@/lib/postal";
import { cleDoublon } from "@/lib/prospection";
import {
  changements, choisirEmail, codePostalFrancais, extraireEmails, lignes, lireTags, MAX_SITES_PAR_RUN, OVERPASS, regleDue,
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

export type ResultatRun = { ajouts: number; majs: number; archives: number; emails: number; erreur: string | null };

type Regle = NonNullable<Awaited<ReturnType<typeof db.regleCollecte.findUnique>>>;

/** Lance une règle : collecte OSM, dédoublonnage, mises à jour, archivage, emails. Toujours un RunCollecte enregistré. */
export async function lancerRegle(regle: Regle): Promise<ResultatRun> {
  const debut = new Date();
  const run = await db.runCollecte.create({ data: { regleId: regle.id, debut } });
  await db.regleCollecte.update({ where: { id: regle.id }, data: { dernierRun: debut } });   // verrou : pas de second passage en parallèle
  const res: ResultatRun = { ajouts: 0, majs: 0, archives: 0, emails: 0, erreur: null };
  const erreurs: string[] = [];
  try {
    if (!lireTags(regle.tags).length) throw new Error("Aucun filtre OSM valide (format cle=valeur).");
    // 1. éléments OSM
    const lots: { ville: string; elements: ElementOsm[] }[] = [];
    if (regle.zoneType === "rayon") {
      const c = await geocoder(regle.centre);
      if (!c) throw new Error(`Centre introuvable : « ${regle.centre} ».`);
      lots.push({ ville: "", elements: await overpass(requeteRayon(regle.tags, c.lat, c.lon, regle.rayonKm ?? 5)) });
    } else {
      const villes = lignes(regle.villes);
      if (!villes.length) throw new Error("Aucune ville.");
      for (const [i, ville] of villes.entries()) {
        if (i) await pause(3000);
        try { lots.push({ ville, elements: await overpass(requeteVille(regle.tags, ville)) }); }
        catch (e) { erreurs.push(`${ville} : ${(e as Error).message}`); }
      }
    }

    // 2. clés existantes (une seule lecture par run)
    const existants = await db.prospect.findMany({ where: { businessId: regle.businessId },
      select: { id: true, osmId: true, statut: true, telephone: true, email: true, site: true, horaires: true, adresse: true, entreprise: true, ville: true } });
    const parOsm = new Map(existants.filter((p) => p.osmId).map((p) => [p.osmId!, p]));
    const cles = new Set(existants.flatMap((p) => cleDoublon(p)));
    const vusRun = new Set<string>();
    const nouveaux: { id: string; site: string }[] = [];

    for (const { ville, elements } of lots) {
      for (const e of elements) {
        const p = versProspect(e, { metier: regle.metier, ville, date: debut });
        if (!p || vusRun.has(p.osmId)) continue;
        vusRun.add(p.osmId);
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
    }

    // 3. archivage : seulement après un run complet (aucune ville en échec)
    if (!erreurs.length) {
      const a = await db.prospect.updateMany({
        where: { businessId: regle.businessId, regleId: regle.id, archive: false, statut: "a_contacter",
          OR: [{ vuOsmLe: null }, { vuOsmLe: { lt: debut } }] },
        data: { archive: true },
      });
      res.archives = a.count;
    }

    // 4. emails trouvés sur les sites des nouveaux prospects
    if (regle.enrichirEmails) {
      for (const [i, n] of nouveaux.slice(0, MAX_SITES_PAR_RUN).entries()) {
        if (i) await pause(1000);
        const t = await emailDuSite(n.site);
        if (!t || cles.has("e:" + t.email)) continue;
        const p = await db.prospect.findUnique({ where: { id: n.id }, select: { source: true, email: true } });
        if (!p || p.email) continue;
        await db.prospect.update({ where: { id: n.id }, data: { email: t.email, source: `${p.source} | email : ${t.page} (collecte ${debut.toISOString().slice(0, 10)})`.slice(0, 1000) } });
        cles.add("e:" + t.email);
        res.emails++;
      }
    }
  } catch (e) { erreurs.unshift((e as Error).message); }

  res.erreur = erreurs.length ? erreurs.join(" ; ").slice(0, 1000) : null;
  await db.$transaction([
    db.runCollecte.update({ where: { id: run.id }, data: { fin: new Date(), ajouts: res.ajouts, majs: res.majs, archives: res.archives, emails: res.emails, erreur: res.erreur } }),
    db.regleCollecte.update({ where: { id: regle.id }, data: { dernierRun: debut, derniereErreur: res.erreur } }),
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

/** Cron horaire : au plus UNE règle due par appel (la plus en retard), pour qu'un passage reste court. */
export async function collecteCron(maintenant = new Date()) {
  const ilYa2h = new Date(maintenant.getTime() - 2 * 3600_000);
  await db.runCollecte.updateMany({ where: { fin: null, debut: { lt: ilYa2h } }, data: { fin: maintenant, erreur: "Interrompu (redémarrage du serveur)." } });
  if (await db.runCollecte.count({ where: { fin: null } })) return null;          // un passage est déjà en cours
  const regles = await db.regleCollecte.findMany({ where: { active: true }, orderBy: { dernierRun: { sort: "asc", nulls: "first" } } });
  const due = regles.find((r) => regleDue(r, maintenant));
  if (!due) return null;
  return { regle: due.nom, ...(await lancerRegle(due)) };
}
