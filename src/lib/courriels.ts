/** Boîte mail partagée @shw3d.pro : fonctions pures (testées dans tests/emails.test.ts). */

export const DOMAINE = "shw3d.pro";
export const MAX_PIECES_OCTETS = 10 * 1024 * 1024;

export const DOSSIERS = {
  reception: "Réception",
  envoyes: "Envoyés",
  etoiles: "Étoilés",
  archives: "Archivés",
} as const;
export type Dossier = keyof typeof DOSSIERS;

export type Piece = { id: string; filename: string; content_type: string; size?: number | null };

/** Extrait l'adresse d'une chaîne « Nom <adresse> » ou « adresse ». */
export function adresseDe(v: string): string {
  const m = /<([^>]+)>/.exec(v);
  return (m ? m[1] : v).trim().toLowerCase();
}

/** Extrait le nom affiché d'une chaîne « Nom <adresse> » (vide sinon). */
export function nomDe(v: string): string {
  const m = /^\s*"?([^"<]*?)"?\s*<[^>]+>/.exec(v);
  return m ? m[1].trim() : "";
}

export function estDuDomaine(adresse: string): boolean {
  return adresseDe(adresse).endsWith("@" + DOMAINE);
}

/** Objet sans préfixes Re:/Fwd:/TR:/Fw:/RE :, répétés, en minuscules. */
export function objetNormalise(objet: string): string {
  let s = (objet || "").trim();
  const re = /^\s*(re|fwd?|tr|aw|wg|réf|ref)\s*(\[\d+\])?\s*:\s*/i;
  while (re.test(s)) s = s.replace(re, "");
  return s.replace(/\s+/g, " ").trim().toLowerCase();
}

/** Clé de fil : objet normalisé + adresse de l'interlocuteur (hors @shw3d.pro). */
export function threadKey(objet: string, interlocuteur: string): string {
  return `${objetNormalise(objet)}|${adresseDe(interlocuteur)}`;
}

/** Ajoute le préfixe « Re: » ou « Fwd: » sans le doubler. */
export function prefixer(objet: string, prefixe: "Re" | "Fwd"): string {
  const s = (objet || "").trim();
  const re = prefixe === "Re" ? /^re\s*:/i : /^(fwd?|tr)\s*:/i;
  return re.test(s) ? s : `${prefixe}: ${s}`;
}

/** Partie locale autorisée pour l'expéditeur : [a-z0-9._-]{1,40}. */
export function localValide(local: string): boolean {
  return /^[a-z0-9._-]{1,40}$/.test(local) && !local.startsWith(".") && !local.endsWith(".") && !local.includes("..");
}

export function nomParDefaut(local: string): string {
  if (local === "steven") return "Steven - SHW3D";
  if (local === "hugo") return "Hugo - SHW3D";
  return "SHW3D";
}

/** Liste d'adresses saisie (virgules, points-virgules, espaces) → adresses valides. */
export function listeAdresses(v: string): string[] {
  return (v || "")
    .split(/[,;\s]+/)
    .map((x) => adresseDe(x))
    .filter((x) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x));
}

/** Destinataires de transfert, sans adresse @shw3d.pro (garde anti-boucle). */
export function destinatairesTransfert(env: string | undefined, expediteur: string): string[] {
  if (!env) return [];
  if (estDuDomaine(expediteur)) return [];
  return listeAdresses(env).filter((a) => !estDuDomaine(a));
}

export function echapper(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Texte brut → HTML : échappement, liens cliquables, retours à la ligne. */
export function texteEnHtml(texte: string): string {
  const esc = echapper(texte || "");
  const lie = esc.replace(/\b(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])/g, (u) => `<a href="${u}">${u}</a>`);
  return lie.replace(/\r?\n/g, "<br>\n");
}

/** Citation du message d'origine pour une réponse (texte brut, lignes préfixées par « > »). */
export function citation(de: string, date: Date, texte: string): string {
  const d = date.toLocaleString("fr-FR", { timeZone: "Europe/Paris" });
  const corps = (texte || "").split(/\r?\n/).map((l) => `> ${l}`).join("\n");
  return `\n\nLe ${d}, ${de} a écrit :\n${corps}`;
}

/** Extrait de texte pour la liste. */
export function extrait(texte: string, html: string, n = 140): string {
  const base = texte?.trim() ? texte : htmlEnTexte(html || "");
  const s = base.replace(/\s+/g, " ").trim();
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
}

export function htmlEnTexte(html: string): string {
  return html
    .replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|tr|li|h\d)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

/**
 * Nettoie un HTML reçu avant affichage (en plus de l'iframe sandbox sans scripts) :
 * retire scripts, iframes, objets, formulaires, attributs on*, URL javascript:/vbscript:/data: hors images,
 * et, sauf si images=true, bloque les images distantes.
 */
export function nettoyerHtml(html: string, opts: { images?: boolean } = {}): { html: string; imagesBloquees: number } {
  let s = html || "";
  s = s.replace(/<!--[\s\S]*?-->/g, "");
  s = s.replace(/<(script|iframe|frame|frameset|object|embed|applet|noscript|template)\b[\s\S]*?<\/\1\s*>/gi, "");
  s = s.replace(/<\/?(script|iframe|frame|frameset|object|embed|applet|base|meta|link|form|input|button|textarea|select)\b[^>]*>/gi, "");
  // attributs on*="..." / on*='...' / on*=valeur
  s = s.replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  // URL dangereuses dans href/src/action/xlink:href/background
  s = s.replace(
    /\s(href|src|action|xlink:href|background|formaction|poster)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/gi,
    (all, attr: string, _v, a?: string, b?: string, c?: string) => {
      const v = (a ?? b ?? c ?? "").replace(/[\s\u0000-\u001f]/g, "").toLowerCase();
      if (/^(javascript|vbscript):/.test(v)) return "";
      if (v.startsWith("data:") && !(attr.toLowerCase() === "src" && /^data:image\//.test(v))) return "";
      return all;
    }
  );
  // expressions CSS et url(javascript:)
  s = s.replace(/expression\s*\(/gi, "x(").replace(/url\(\s*['"]?\s*javascript:[^)]*\)/gi, "none");
  let imagesBloquees = 0;
  if (!opts.images) {
    s = s.replace(/(<img\b[^>]*?\s)src\s*=\s*("https?:[^"]*"|'https?:[^']*'|https?:[^\s>]+)/gi, (_m, deb: string) => {
      imagesBloquees++;
      return `${deb}data-src-bloque="1" src=""`;
    });
    s = s.replace(/url\(\s*['"]?https?:[^)]*\)/gi, () => {
      imagesBloquees++;
      return "none";
    });
  }
  // les liens s'ouvrent hors de l'iframe
  s = s.replace(/<a\b/gi, '<a target="_blank" rel="noopener noreferrer"');
  return { html: s, imagesBloquees };
}

/** Document complet pour l'iframe sandbox (CSP stricte : aucun script). */
export function documentIframe(html: string, images: boolean): string {
  const csp = `default-src 'none'; style-src 'unsafe-inline'; img-src ${images ? "https: http: data: cid:" : "data:"}; font-src data:;`;
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><base target="_blank"><style>body{font-family:Segoe UI,Arial,sans-serif;font-size:14px;color:#18181b;background:#fff;margin:12px;word-wrap:break-word}img{max-width:100%;height:auto}</style></head><body>${html}</body></html>`;
}

export function tailleLisible(o?: number | null): string {
  if (!o && o !== 0) return "";
  if (o < 1024) return `${o} o`;
  if (o < 1024 * 1024) return `${Math.round(o / 1024)} Ko`;
  return `${(o / 1024 / 1024).toFixed(1).replace(".", ",")} Mo`;
}

/** Échec SPF ou DKIM signalé par Resend. */
export function authentificationDouteuse(spf?: string | null, dkim?: string | null): boolean {
  const ko = (v?: string | null) => !!v && /fail|permerror|temperror/i.test(v);
  return ko(spf) || ko(dkim);
}
