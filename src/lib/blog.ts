import "server-only";
import fs from "node:fs";
import path from "node:path";
import { marked } from "marked";

/**
 * Blog : un fichier Markdown par article dans content/blog/, en-tete YAML (titre, slug, meta_description, tags,
 * image_hero, publie). Un article n'apparait nulle part tant que `publie: true` n'est pas ecrit (validation de Steven).
 * image_hero : « pexels:<mots-cles> » (API Pexels, PEXELS_API_KEY, credit obligatoire), URL https:// directe, ou vide.
 */
export type Article = { slug: string; titre: string; description: string; tags: string[]; imageHero: string; publie: boolean;
  date: string; corps: string; fichier: string };

const DOSSIER = path.join(process.cwd(), "content", "blog");

function entete(brut: string): [Record<string, string>, string] {
  const m = brut.replace(/^\uFEFF/, "").match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return [{}, brut];
  const champs: Record<string, string> = {};
  for (const l of m[1].split(/\r?\n/)) {
    const i = l.indexOf(":");
    if (i > 0) champs[l.slice(0, i).trim()] = l.slice(i + 1).trim().replace(/^["']|["']$/g, "");
  }
  return [champs, m[2]];
}

export function articles(): Article[] {
  if (!fs.existsSync(DOSSIER)) return [];
  return fs.readdirSync(DOSSIER).filter((f) => f.endsWith(".md")).sort().map((f) => {
    const brut = fs.readFileSync(path.join(DOSSIER, f), "utf8");
    const [h, corps] = entete(brut);
    return {
      slug: (h.slug || f.replace(/^\d+_|\.md$/g, "")).toLowerCase(), titre: h.titre || f, description: h.meta_description || "",
      tags: (h.tags || "").replace(/^\[|\]$/g, "").split(",").map((t) => t.trim()).filter(Boolean),
      imageHero: h.image_hero || "", publie: h.publie === "true", date: h.date || "",
      corps: corps.replace(/^\s*#\s+.+\r?\n/, ""),          // le titre H1 est affiche par la page
      fichier: f,
    };
  });
}

export const publies = () => articles().filter((a) => a.publie);
export const article = (slug: string) => articles().find((a) => a.slug === slug);
export const html = (a: Article) => marked.parse(a.corps, { async: false }) as string;

/** Photo d'illustration : Pexels (1re photo paysage pour les mots-cles), mise en cache 30 jours ; credit a afficher. */
export async function image(a: Article): Promise<{ src: string; auteur?: string; lien?: string } | null> {
  const v = a.imageHero;
  if (/^https:\/\//.test(v)) return { src: v };
  const m = v.match(/^pexels:(.+)$/);
  const cle = process.env.PEXELS_API_KEY?.trim();
  if (!m || !cle) return null;
  try {
    const r = await fetch(`https://api.pexels.com/v1/search?per_page=1&orientation=landscape&query=${encodeURIComponent(m[1].trim())}`,
      { headers: { Authorization: cle }, next: { revalidate: 30 * 86400 } });
    const j = await r.json() as { photos?: { src: { landscape: string }; photographer: string; url: string }[] };
    const p = j.photos?.[0];
    return p ? { src: p.src.landscape, auteur: p.photographer, lien: p.url } : null;
  } catch { return null; }
}
