import { Globe, Mail, MapPin, MessageSquareQuote, Phone, Star, UserPlus, CalendarDays } from "lucide-react";
import { reseaux, type Profil } from "@/lib/contact";

/** Carte de contact numérique (page /r/<code> et aperçu du configurateur). « Ajouter aux contacts » bien visible. */
export function CarteContact({ p, vcfHref, logoSrc, apercu = false }: { p: Profil; vcfHref: string; logoSrc?: string | null; apercu?: boolean }) {
  const initiales = (p.nom || p.entreprise || "?").split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  const tel = p.telephone.replace(/[^\d+]/g, "");
  const actions = [
    tel && { icone: Phone, nom: "Appeler", href: `tel:${tel}` },
    p.email && { icone: Mail, nom: "Email", href: `mailto:${p.email}` },
    p.site && { icone: Globe, nom: "Site", href: p.site },
    p.adresse && { icone: MapPin, nom: "Itinéraire", href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.adresse)}` },
  ].filter(Boolean) as { icone: typeof Phone; nom: string; href: string }[];
  const lien = (href: string) => (apercu ? { href: "#", onClick: undefined } : { href, target: href.startsWith("http") ? "_blank" : undefined, rel: "noreferrer" });
  return (
    <div className="flex min-h-full flex-col bg-[#f6f5f2] text-[#1d1d1f]">
      <div className="h-24 shrink-0" style={{ background: p.couleur }} />
      <div className="-mt-12 flex flex-col items-center px-5 text-center">
        <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-4 border-[#f6f5f2] bg-white text-2xl font-black shadow-md" style={{ color: p.couleur }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {logoSrc ? <img src={logoSrc} alt="" className="h-full w-full object-contain p-2" /> : initiales}
        </div>
        <p className="mt-3 text-xl font-bold leading-tight">{p.nom || "Votre nom"}</p>
        {(p.metier || p.entreprise) && <p className="text-sm text-neutral-600">{[p.metier, p.entreprise].filter(Boolean).join(" · ")}</p>}
        {p.message && <p className="mt-2 max-w-xs text-sm text-neutral-600">{p.message}</p>}

        <a {...lien(vcfHref)} download={apercu ? undefined : "contact.vcf"}
          className="mt-5 flex w-full max-w-xs items-center justify-center gap-2 rounded-xl py-3.5 text-base font-bold text-white shadow-lg"
          style={{ background: p.couleur }}>
          <UserPlus className="h-5 w-5" /> Ajouter aux contacts
        </a>

        {actions.length > 0 && (
          <div className="mt-4 grid w-full max-w-xs grid-cols-4 gap-2">
            {actions.map((a) => (
              <a key={a.nom} {...lien(a.href)} className="flex flex-col items-center gap-1 rounded-xl bg-white py-2.5 text-[11px] font-medium shadow-sm">
                <a.icone className="h-5 w-5" style={{ color: p.couleur }} />{a.nom}
              </a>
            ))}
          </div>
        )}
        <div className="mt-4 w-full max-w-xs space-y-2">
          {p.avis && <a {...lien(p.avis)} className="flex items-center justify-center gap-2 rounded-xl bg-white py-3 text-sm font-semibold shadow-sm"><Star className="h-4 w-4 text-amber-500" />Laisser un avis Google</a>}
          {p.rdv && <a {...lien(p.rdv)} className="flex items-center justify-center gap-2 rounded-xl bg-white py-3 text-sm font-semibold shadow-sm"><CalendarDays className="h-4 w-4" style={{ color: p.couleur }} />Prendre rendez-vous</a>}
          {reseaux(p).map((r) => (
            <a key={r.nom} {...lien(r.url)} className="flex items-center justify-center gap-2 rounded-xl bg-white py-3 text-sm font-semibold shadow-sm">
              <MessageSquareQuote className="h-4 w-4" style={{ color: p.couleur }} />{r.nom}
            </a>
          ))}
        </div>
        {p.adresse && <p className="mt-4 text-xs text-neutral-500">{p.adresse}</p>}
      </div>
      <p className="mt-auto pb-4 pt-8 text-center text-[10px] text-neutral-400">Carte SHW3D</p>
    </div>
  );
}
