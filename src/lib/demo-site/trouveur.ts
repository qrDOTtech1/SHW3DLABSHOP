/** Recherche du site d'une entreprise et de ses défauts objectifs. Réseau en lecture seule, ni base, ni IA. */
import { domaine } from "@/lib/collecte";
import { casseTitre } from "@/lib/sirene";
import { annonceReseau, choisirContact, defauts, domainesPossibles, estReseau, pageVide, preuveSite, refuseDemarchage, robotsPermet, telephoneDuSite, texteVisible, type Candidat } from "./regles";

export const AGENT = "SHW3D-recherche/1.0 (+https://shw3d.pro)";
const TAILLE_MAX = 500_000, REDIRECTIONS_MAX = 4;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

export type Resultat = {
  resultat: "sans_site" | "sans_defaut" | "sans_email" | "reseau" | "refus_demarchage" | "cible" | "erreur";
  domaine?: string; site?: string; preuve?: "siren" | "ville"; defauts?: string[]; email?: string; emailPage?: string; telephone?: string;
};

/** Adresse publique ? (un domaine deviné peut pointer vers un réseau privé : on n'y va jamais) */
export function ipPublique(ip: string): boolean {
  const p = ip.split(".").map(Number);
  if (p.length !== 4 || p.some((n) => !(n >= 0 && n <= 255))) return false;
  const [a, b] = p;
  return !(a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b < 128) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b < 32) || (a === 192 && (b === 168 || b === 0)) || (a === 198 && (b === 18 || b === 19)));
}

const dns = new Map<string, Promise<boolean>>();
/** Le nom existe et toutes ses adresses IPv4 sont publiques (DNS sur HTTPS). */
function existe(hote: string): Promise<boolean> {
  if (dns.size > 20_000) dns.clear();
  let p = dns.get(hote);
  if (!p) {
    p = (async () => {
      for (const url of ["https://cloudflare-dns.com/dns-query", "https://dns.google/resolve", "https://cloudflare-dns.com/dns-query"]) {
        try {
          const r = await fetch(`${url}?name=${encodeURIComponent(hote)}&type=A`, { headers: { accept: "application/dns-json" }, signal: AbortSignal.timeout(6000) });
          if (!r.ok) continue;
          const ips = ((await r.json()) as { Answer?: { type: number; data: string }[] }).Answer?.filter((a) => a.type === 1).map((a) => a.data) ?? [];
          return ips.length > 0 && ips.every(ipPublique);
        } catch { /* autre serveur */ }
      }
      dns.delete(hote);
      return false;
    })();
    dns.set(hote, p);
  }
  return p;
}

type Page = { ok: true; url: string; html: string };
type Echec = { ok: false; cause: "tls" | "refuse" | "autre" | "robots" };
const TLS_CERTAIN = /CERT_HAS_EXPIRED|ERR_TLS_CERT_ALTNAME_INVALID|DEPTH_ZERO_SELF_SIGNED_CERT|SELF_SIGNED_CERT_IN_CHAIN|EPROTO|ERR_SSL/;

function causeErreur(e: unknown): Echec {
  const c = (e as { cause?: { code?: string; message?: string; errors?: { code?: string }[] } })?.cause;
  const code = `${c?.code ?? ""} ${c?.errors?.map((x) => x.code).join(" ") ?? ""}`;
  return { ok: false, cause: TLS_CERTAIN.test(code) ? "tls" : /ECONNREFUSED/.test(code) ? "refuse" : "autre" };
}

async function corps(r: Response): Promise<string> {
  const lecteur = r.body?.getReader();
  if (!lecteur) return "";
  const m: Uint8Array[] = []; let n = 0;
  while (n < TAILLE_MAX) { const { done, value } = await lecteur.read(); if (done) break; m.push(value); n += value.length; }
  await lecteur.cancel().catch(() => {});
  const octets = Buffer.concat(m).subarray(0, TAILLE_MAX);
  // Les vieux sites sont souvent en ISO-8859-1 : sans cela, « © » et les accents seraient perdus.
  const jeu = /charset\s*=\s*["']?([\w-]+)/i.exec(r.headers.get("content-type") ?? "")?.[1] ?? /<meta[^>]+charset\s*=\s*["']?([\w-]+)/i.exec(octets.subarray(0, 4000).toString("latin1"))?.[1] ?? "utf-8";
  try { return new TextDecoder(jeu).decode(octets); } catch { return new TextDecoder().decode(octets); }
}

/** Navigation d'une entreprise : robots.txt lu avant chaque site, y compris après une redirection. */
class Visite {
  private robots = new Map<string, Promise<string | Echec>>();
  constructor(private signal: AbortSignal) {}

  private async requete(url: string, accepte: string): Promise<Response> {
    return fetch(url, { redirect: "manual", signal: AbortSignal.any([this.signal, AbortSignal.timeout(7000)]), headers: { "User-Agent": AGENT, Accept: accepte, "Accept-Language": "fr" } });
  }

  /** Suit les redirections à la main : chaque hôte est vérifié avant d'être contacté. */
  private async suivre(depart: string, accepte: string, avant?: (u: URL) => Promise<Echec | null>): Promise<{ r: Response; url: string } | Echec> {
    let u = new URL(depart);
    for (let i = 0; i <= REDIRECTIONS_MAX; i++) {
      if (!/^https?:$/.test(u.protocol) || u.port || !(await existe(u.hostname))) return { ok: false, cause: "autre" };
      const non = await avant?.(u);
      if (non) return non;
      try {
        const r = await this.requete(u.href, accepte);
        const vers = r.status >= 300 && r.status < 400 ? r.headers.get("location") : null;
        if (!vers) return { r, url: u.href };
        await r.body?.cancel().catch(() => {});
        u = new URL(vers, u);
      } catch (e) { return causeErreur(e); }
    }
    return { ok: false, cause: "autre" };
  }

  private lireRobots(origine: string): Promise<string | Echec> {
    let p = this.robots.get(origine);
    if (!p) {
      p = (async () => {
        const x = await this.suivre(`${origine}/robots.txt`, "text/plain");
        if ("ok" in x) return x;
        if (x.r.status >= 500 || x.r.status === 429) return { ok: false, cause: "robots" } as Echec;   // serveur indisponible : on s'abstient
        if (!x.r.ok) return "";
        try { return await corps(x.r); } catch { return { ok: false, cause: "autre" } as Echec; }
      })();
      this.robots.set(origine, p);
    }
    return p;
  }

  async lire(url: string): Promise<Page | Echec> {
    const x = await this.suivre(url, "text/html", async (u) => {
      const t = await this.lireRobots(u.origin);
      if (typeof t !== "string") return t;
      return robotsPermet(t, u.pathname + u.search) ? null : { ok: false, cause: "robots" };
    });
    if ("ok" in x) return x;
    if (!x.r.ok || !/text\/html|xhtml/.test(x.r.headers.get("content-type") ?? "")) { await x.r.body?.cancel().catch(() => {}); return { ok: false, cause: "autre" }; }
    try { return { ok: true, url: x.url, html: await corps(x.r) }; } catch { return { ok: false, cause: "autre" }; }
  }
}

/** Page d'accueil d'un domaine. `sansHttps` : seulement si http répond et que chaque essai https échoue de façon certaine. */
async function accueil(v: Visite, d: string): Promise<(Page & { sansHttps: boolean }) | null> {
  const hotes = [d, ...((await existe(`www.${d}`)) ? [`www.${d}`] : [])];
  let certain = true;
  for (const h of hotes) {
    const p = await v.lire(`https://${h}/`);
    if (p.ok) return { ...p, sansHttps: p.url.startsWith("http:") };
    if (p.cause === "robots") return null;
    if (p.cause === "autre") certain = false;
  }
  for (const h of hotes) {
    const p = await v.lire(`http://${h}/`);
    if (p.ok) return { ...p, sansHttps: certain && p.url.startsWith("http:") };
  }
  return null;
}

const DUREE_MAX = 25_000;

/** Examine une entreprise : site confirmé, défauts, email publié. Ne lève jamais d'exception. */
export async function examiner(c: Candidat): Promise<Resultat> {
  const signal = AbortSignal.timeout(DUREE_MAX), v = new Visite(signal);
  try {
    for (const d of domainesPossibles(c)) {
      if (signal.aborted) return { resultat: "erreur" };
      if (!(await existe(d))) continue;
      const a = await accueil(v, d);
      if (!a || pageVide(a.html)) continue;
      const origine = new URL(a.url).origin, dom = domaine(a.url);
      if (estReseau(dom)) return { resultat: "reseau", domaine: dom };
      const liens = [...a.html.matchAll(/href\s*=\s*["']([^"'#]+)/gi)].map((m) => { try { return new URL(m[1].replace(/&amp;/g, "&"), a.url); } catch { return null; } })
        .filter((u): u is URL => !!u && domaine(u.href) === dom && /contact|mention|legal|propos/i.test(u.pathname + u.search)).map((u) => u.href);
      const pages: { url: string; html: string }[] = [{ url: a.url, html: a.html }];
      for (const l of [...new Set(liens.length ? liens : [`${origine}/contact`, `${origine}/mentions-legales`])].slice(0, 4)) {
        await pause(300);
        const p = await v.lire(l);
        if (p.ok) pages.push({ url: p.url, html: p.html });
      }
      const texte = pages.map((p) => texteVisible(p.html)).join(" ");
      const preuve = preuveSite(texte, c);
      if (!preuve) continue;
      const commun = { domaine: dom, site: a.url, preuve };
      if (annonceReseau(texte)) return { resultat: "reseau", ...commun };
      if (refuseDemarchage(texte)) return { resultat: "refus_demarchage", ...commun };
      const defs = defauts({ sansHttps: a.sansHttps, accueil: a.html, autres: pages.slice(1).map((p) => p.html) });
      if (!defs.length) return { resultat: "sans_defaut", ...commun };
      const contact = choisirContact(pages, a.url);
      if (!contact) return { resultat: "sans_email", ...commun, defauts: defs };
      return { resultat: "cible", ...commun, defauts: defs, email: contact.email, emailPage: contact.page, telephone: telephoneDuSite(pages.map((p) => p.html)) };
    }
    return { resultat: signal.aborted ? "erreur" : "sans_site" };
  } catch { return { resultat: "erreur" }; }
}

const communes = new Map<string, string>();
/** Nom de commune avec ses accents (SIRENE les retire), par code INSEE ; à défaut, le libellé SIRENE en minuscules. */
export async function nomCommune(code: string, libelle: string): Promise<string> {
  if (/^75(056|1\d\d)$/.test(code)) return "Paris";
  if (/^6938\d$/.test(code)) return "Lyon";
  if (/^132\d\d$/.test(code)) return "Marseille";
  const deja = communes.get(code);
  if (deja) return deja;
  try {
    const r = await fetch(`https://geo.api.gouv.fr/communes?code=${encodeURIComponent(code)}&fields=nom`, { signal: AbortSignal.timeout(6000) });
    const nom = r.ok ? ((await r.json()) as { nom?: string }[])[0]?.nom : undefined;
    if (nom) { communes.set(code, nom); return nom; }
  } catch { /* repli */ }
  return casseTitre(libelle);
}
