/** Prospection : statuts, types d'echange, import / export CSV (format partage avec le commercial). */
export const STATUTS = {
  a_contacter: { nom: "À contacter", couleur: "bg-slate-500" },
  contacte: { nom: "Contacté", couleur: "bg-sky-600" },
  interesse: { nom: "Intéressé", couleur: "bg-amber-500" },
  rdv: { nom: "Rendez-vous", couleur: "bg-violet-600" },
  devis: { nom: "Devis envoyé", couleur: "bg-orange-500" },
  gagne: { nom: "Gagné", couleur: "bg-emerald-600" },
  perdu: { nom: "Perdu", couleur: "bg-rose-600" },
  stop: { nom: "Ne plus contacter", couleur: "bg-neutral-700" },
} as const;
export type Statut = keyof typeof STATUTS;
export const ORDRE_PIPELINE: Statut[] = ["a_contacter", "contacte", "interesse", "rdv", "devis", "gagne"];

export const TYPES_ACTION = { appel: "Appel", visite: "Visite", email: "Email", sms: "SMS", reseau: "Réseau social", note: "Note", courrier: "Courrier", email_campagne: "Email (campagne)" } as const;
export type TypeAction = keyof typeof TYPES_ACTION;

/** Entete exacte du CSV (separateur `;`, UTF-8) : identique pour l'import, l'export et les listes du commercial. */
export const COLONNES = ["nom", "entreprise", "metier", "adresse", "ville", "code_postal", "telephone", "email", "site", "source", "notes"] as const;
export type LigneProspect = Record<(typeof COLONNES)[number], string>;

/** Decoupe une ligne CSV `;` (guillemets doubles acceptes, "" = guillemet). */
function cellules(ligne: string): string[] {
  const out: string[] = []; let cur = "", q = false;
  for (let i = 0; i < ligne.length; i++) {
    const c = ligne[i];
    if (q) {
      if (c === '"' && ligne[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c;
    } else if (c === '"') q = true;
    else if (c === ";") { out.push(cur); cur = ""; } else cur += c;
  }
  out.push(cur);
  return out.map((x) => x.trim());
}

/** CSV -> lignes valides (au moins une entreprise ou un nom) + erreurs lisibles. L'entete peut etre dans n'importe quel ordre. */
export function lireCsv(texte: string): { lignes: LigneProspect[]; erreurs: string[] } {
  const brut = texte.replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
  if (!brut.length) return { lignes: [], erreurs: ["Fichier vide."] };
  const entete = cellules(brut[0]).map((h) => h.toLowerCase());
  const manquantes = COLONNES.filter((c) => c !== "adresse").filter((c) => !entete.includes(c));
  if (manquantes.length === COLONNES.length - 1) return { lignes: [], erreurs: [`Entête attendue : ${COLONNES.join(";")}`] };
  const lignes: LigneProspect[] = [], erreurs: string[] = [];
  brut.slice(1).forEach((l, i) => {
    const v = cellules(l);
    const o = Object.fromEntries(COLONNES.map((c) => [c, (entete.includes(c) ? v[entete.indexOf(c)] ?? "" : "").slice(0, 500)])) as LigneProspect;
    if (!o.entreprise && !o.nom) { erreurs.push(`Ligne ${i + 2} : ni nom ni entreprise, ignorée.`); return; }
    lignes.push(o);
  });
  return { lignes, erreurs };
}

function echap(v: string) {
  return /[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

export function ecrireCsv(rows: (LigneProspect & { statut?: string; prochaine_action?: string })[]): string {
  const cols = [...COLONNES, "statut", "prochaine_action"] as const;
  return "\uFEFF" + [cols.join(";"), ...rows.map((r) => cols.map((c) => echap(String((r as Record<string, string>)[c] ?? ""))).join(";"))].join("\r\n");
}

/** Cle de doublon : meme telephone, meme email, ou meme entreprise dans la meme ville. */
export function cleDoublon(p: { telephone?: string; email?: string; entreprise?: string; ville?: string }): string[] {
  const k: string[] = [];
  const tel = (p.telephone ?? "").replace(/\D/g, "").slice(-9);
  if (tel.length === 9) k.push("t:" + tel);
  if (p.email) k.push("e:" + p.email.trim().toLowerCase());
  if (p.entreprise) k.push("n:" + p.entreprise.trim().toLowerCase() + "|" + (p.ville ?? "").trim().toLowerCase());
  return k;
}
