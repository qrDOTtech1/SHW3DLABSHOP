import "server-only";
import { zipSync, strToU8 } from "fflate";
import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";
import { appUrl } from "@/lib/stripe";
import { limiteReclamation } from "@/lib/cartes-nfc";
import { ecrireCsv } from "@/lib/prospection";
import { csvPostal, estResponsable, etapes, geocoder, gpx, MODES, type Mode } from "@/lib/postal";
import { etiquettesPdf, gabaritPdf, itinerairePdf, motsPdf, type ProspectPdf } from "@/lib/postal-pdf";
import { estResultat, LEGENDE_PDF, RESULTATS } from "@/lib/tournee";

/** Lot de l'atelier connecté + prospects dans l'ordre de la tournée + cartes associées. */
export async function chargerLot(id: string) {
  const ctx = await requireBusiness();
  const lot = await db.lotCourrier.findFirst({ where: { id, businessId: ctx.business.id } });
  if (!lot) return null;
  const prospects = await db.prospect.findMany({ where: { lotCourrierId: lot.id }, orderBy: [{ tourneeOrdre: "asc" }, { lotOrdre: "asc" }] });
  const codes = prospects.map((p) => p.carteCode).filter(Boolean) as string[];
  const cartes = await db.shortLink.findMany({ where: { code: { in: codes } } });
  return { lot, prospects, cartes: new Map(cartes.map((c) => [c.code, c])) };
}
export type LotCharge = NonNullable<Awaited<ReturnType<typeof chargerLot>>>;

const nomFichier = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50) || "lot";
export const prefixe = (l: LotCharge) => nomFichier(l.lot.nom);

function pourPdf(l: LotCharge): ProspectPdf[] {
  return l.prospects.map((p) => ({ entreprise: p.entreprise || p.nom, adresse: p.adresse, codePostal: p.codePostal, ville: p.ville, metier: p.metier,
    jeton: p.jeton, code: (p.carteCode && l.cartes.get(p.carteCode)?.codeReclamation) || null, logo: p.logoData && p.logoMime ? { mime: p.logoMime, data: Buffer.from(p.logoData) } : null }));
}

export const fichiers = {
  "etiquettes.pdf": (l: LotCharge) => etiquettesPdf(pourPdf(l)),
  "mots.pdf": (l: LotCharge) => motsPdf(pourPdf(l), estResponsable(l.lot.responsable) ? l.lot.responsable : "Steven", l.lot.logoMot),
  "gabarit-fentes.pdf": () => gabaritPdf(),
  "cartes.csv": async (l: LotCharge) => Buffer.from(csvPostal(
    ["n", "entreprise", "lien (puce et QR)", "code court", "code secret", "à réclamer avant le", "QR (SVG)", "QR (PNG)"],
    l.prospects.map((p, i) => {
      const c = p.carteCode ? l.cartes.get(p.carteCode) : undefined;
      return [i + 1, p.entreprise || p.nom, c ? appUrl(`/r/${c.code}`) : "", c?.code ?? "", c?.codeReclamation ?? "",
        c ? limiteReclamation(c).toLocaleDateString("fr-FR") : "", c ? appUrl(`/r/${c.code}/qr`) : "", c ? appUrl(`/r/${c.code}/qr?format=png`) : ""];
    })), "utf8"),
  "prospects.csv": async (l: LotCharge) => Buffer.from(ecrireCsv(l.prospects.map((p) => ({ nom: p.nom, entreprise: p.entreprise, metier: p.metier, adresse: p.adresse,
    ville: p.ville, code_postal: p.codePostal, telephone: p.telephone, email: p.email, site: p.site, source: p.source, notes: p.notes, statut: p.statut,
    prochaine_action: p.prochaineAction?.toISOString().slice(0, 10) ?? "" }))), "utf8"),
  "itineraire.gpx": async (l: LotCharge) => {
    const depart = await geocoder(l.lot.depart);
    const stops = l.prospects.filter((p) => p.lat != null && p.lon != null)
      .map((p) => ({ lat: p.lat!, lon: p.lon!, nom: p.entreprise || p.nom, desc: `${p.adresse}, ${p.codePostal} ${p.ville}` }));
    return Buffer.from(gpx(l.lot.nom, depart, stops), "utf8");
  },
  "itineraire.pdf": async (l: LotCharge) => {
    const mode = (l.lot.modeTournee && l.lot.modeTournee in MODES ? l.lot.modeTournee : "pied") as Mode;
    const loc = l.prospects.filter((p) => p.lat != null && p.lon != null);
    const depart = (await geocoder(l.lot.depart)) ?? (loc[0] ? { lat: loc[0].lat!, lon: loc[0].lon! } : null);
    const et = depart ? etapes(depart, loc.map((p) => ({ lat: p.lat!, lon: p.lon! })), mode) : [];
    const cumul = new Map(loc.map((p, i) => [p.id, et[i]]));
    return itinerairePdf(`Tournée : ${l.lot.nom}`,
      `${l.lot.responsable} - ${MODES[mode].nom.toLowerCase()} - départ : ${l.lot.depart || "non renseigné"} - distances et durées estimées (vol d'oiseau x 1,3)`,
      l.prospects.map((p) => { const e = cumul.get(p.id); return { entreprise: p.entreprise || p.nom, adresse: `${p.adresse}, ${p.codePostal} ${p.ville}`,
        cumul: e ? `${e.cumulKm.toFixed(1).replace(".", ",")} km - ${Math.round(e.cumulMin)} min` : "non localisé",
        resultat: estResultat(p.tourneeResultat) ? RESULTATS[p.tourneeResultat].lettre : undefined }; }), LEGENDE_PDF);
  },
} as const;
export type NomFichier = keyof typeof fichiers;

export const TYPES: Record<string, string> = { pdf: "application/pdf", csv: "text/csv; charset=utf-8", gpx: "application/gpx+xml", zip: "application/zip" };

export async function toutEnZip(l: LotCharge): Promise<Buffer> {
  const entrees: Record<string, Uint8Array> = {};
  for (const [nom, f] of Object.entries(fichiers)) entrees[`${prefixe(l)}-${nom}`] = new Uint8Array(await f(l));
  entrees["LISEZMOI.txt"] = strToU8(`Lot ${l.lot.nom} (${l.lot.responsable}), ${l.prospects.length} commerces.\r\nOrdre des fichiers = ordre de la tournée.\r\n`);
  return Buffer.from(zipSync(entrees, { level: 6 }));
}
