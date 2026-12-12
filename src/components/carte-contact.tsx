import { CalendarDays, ChevronRight, Facebook, Globe, Instagram, Linkedin, Mail, MapPin, Music2, Phone, Star, UserPlus } from "lucide-react";
import { reseaux, type Profil } from "@/lib/contact";

const ICONES_RESEAUX = { Instagram, Facebook, LinkedIn: Linkedin, TikTok: Music2 } as const;

/** Carte de contact numérique (page /r/<code> et aperçu du configurateur). */
export function CarteContact({ p, vcfHref, logoSrc, photoSrc, couvertureSrc, apercu = false }: {
  p: Profil; vcfHref: string; logoSrc?: string | null; photoSrc?: string | null; couvertureSrc?: string | null; apercu?: boolean;
}) {
  const initiales = (p.nom || p.entreprise || "?").split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  const tel = p.telephone.replace(/[^\d+]/g, "");
  const lien = (href: string) => (apercu ? { href: "#" } : { href, target: href.startsWith("http") ? "_blank" : undefined, rel: "noreferrer" });
  const domaine = (u: string) => u.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
  const rapides = [
    tel && { icone: Phone, nom: "Appeler", href: `tel:${tel}` },
    p.email && { icone: Mail, nom: "Email", href: `mailto:${p.email}` },
    p.site && { icone: Globe, nom: "Site", href: p.site },
    p.adresse && { icone: MapPin, nom: "Y aller", href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.adresse)}` },
  ].filter(Boolean) as { icone: typeof Phone; nom: string; href: string }[];
  const coordonnees = [
    tel && { icone: Phone, titre: "Téléphone", valeur: p.telephone, href: `tel:${tel}` },
    p.email && { icone: Mail, titre: "Email", valeur: p.email, href: `mailto:${p.email}` },
    p.site && { icone: Globe, titre: "Site web", valeur: domaine(p.site), href: p.site },
    p.adresse && { icone: MapPin, titre: "Adresse", valeur: p.adresse, href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.adresse)}` },
  ].filter(Boolean) as { icone: typeof Phone; titre: string; valeur: string; href: string }[];
  const liens = [
    p.avis && { icone: Star, nom: "Laisser un avis Google", href: p.avis },
    p.rdv && { icone: CalendarDays, nom: "Prendre rendez-vous", href: p.rdv },
    ...reseaux(p).map((r) => ({ icone: ICONES_RESEAUX[r.nom as keyof typeof ICONES_RESEAUX] ?? Globe, nom: r.nom, href: r.url })),
  ].filter(Boolean) as { icone: typeof Phone; nom: string; href: string }[];
  const avatar = photoSrc || logoSrc;

  return (
    <div className="flex min-h-full flex-col bg-[#f4f3f0] pb-6 text-[#1d1d1f]">
      <div className="relative h-44 shrink-0 overflow-hidden" style={{ background: `linear-gradient(135deg, ${p.couleur}, ${p.couleur}cc 55%, #1d1d1f)` }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {couvertureSrc && <img src={couvertureSrc} alt="" className="absolute inset-0 h-full w-full object-cover" />}
        <div className="absolute inset-0 bg-gradient-to-b from-transparent to-black/25" />
      </div>

      <div className="-mt-12 px-4">
        <div className="rounded-2xl bg-white px-4 pb-4 pt-14 text-center shadow-sm relative">
          <div className="absolute -top-11 left-1/2 flex h-[88px] w-[88px] -translate-x-1/2 items-center justify-center overflow-hidden rounded-full border-4 border-white bg-white text-2xl font-black shadow-md" style={{ color: p.couleur }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {avatar ? <img src={avatar} alt="" className={`h-full w-full ${photoSrc ? "object-cover" : "object-contain p-2"}`} /> : initiales}
          </div>
          <p className="text-xl font-bold leading-tight">{p.nom || "Votre nom"}</p>
          {p.metier && <p className="mt-0.5 text-sm text-neutral-600">{p.metier}</p>}
          {p.entreprise && <p className="text-sm font-medium" style={{ color: p.couleur }}>{p.entreprise}</p>}
          {p.message && <p className="mt-3 text-sm leading-relaxed text-neutral-600">{p.message}</p>}

          {rapides.length > 0 && (
            <div className="mt-4 grid grid-cols-4 gap-1">
              {rapides.map((a) => (
                <a key={a.nom} {...lien(a.href)} className="flex min-w-0 flex-col items-center gap-1 text-[11px] text-neutral-600">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full" style={{ background: `${p.couleur}1f`, color: p.couleur }}>
                    <a.icone className="h-5 w-5" />
                  </span>{a.nom}
                </a>
              ))}
            </div>
          )}

          <a {...lien(vcfHref)} download={apercu ? undefined : "contact.vcf"}
            className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold text-white"
            style={{ background: p.couleur }}>
            <UserPlus className="h-4 w-4" /> Ajouter aux contacts
          </a>
        </div>

        {coordonnees.length > 0 && (
          <div className="mt-3 divide-y divide-neutral-100 rounded-2xl bg-white shadow-sm">
            {coordonnees.map((c) => (
              <a key={c.titre} {...lien(c.href)} className="flex items-center gap-3 px-4 py-3">
                <c.icone className="h-4 w-4 shrink-0" style={{ color: p.couleur }} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] text-neutral-500">{c.titre}</span>
                  <span className="block truncate text-sm">{c.valeur}</span>
                </span>
                <ChevronRight className="h-4 w-4 text-neutral-300" />
              </a>
            ))}
          </div>
        )}

        {liens.length > 0 && (
          <div className="mt-3 divide-y divide-neutral-100 rounded-2xl bg-white shadow-sm">
            {liens.map((l) => (
              <a key={l.nom} {...lien(l.href)} className="flex items-center gap-3 px-4 py-3 text-sm font-medium">
                <l.icone className={`h-4 w-4 shrink-0 ${l.icone === Star ? "text-amber-500" : ""}`} style={l.icone === Star ? undefined : { color: p.couleur }} />
                <span className="flex-1">{l.nom}</span>
                <ChevronRight className="h-4 w-4 text-neutral-300" />
              </a>
            ))}
          </div>
        )}
      </div>
      <p className="mt-auto pt-6 text-center text-[10px] text-neutral-400">Carte SHW3D · shw3d.pro</p>
    </div>
  );
}
