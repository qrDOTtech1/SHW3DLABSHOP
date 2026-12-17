import { CalendarDays, CreditCard, ChevronRight, Clock, Facebook, Globe, Instagram, Linkedin, Mail, MapPin, MessageCircle, MessageSquareText, Music2, Phone, Star, UserPlus } from "lucide-react";
import { videoEmbed, fondMotif, ouvertMaintenant, reseaux, TEXTES, maintenantLocal, type Action, type Langue, type Profil } from "@/lib/contact";
import { CarteOutils, SuiviClics } from "@/components/carte-contact-outils";

const ICONES_RESEAUX = { Instagram, Facebook, LinkedIn: Linkedin, TikTok: Music2 } as const;

/** Couleurs de page selon le thème choisi par le client. */
const THEMES = {
  clair: { fond: "#f4f3f0", carte: "#ffffff", texte: "#1d1d1f", doux: "#6b6b70", trait: "#efefef", ombre: "0 1px 2px rgba(0,0,0,.06)", bord: "transparent" },
  sombre: { fond: "#0f0f10", carte: "#1c1c1e", texte: "#f5f5f7", doux: "#a1a1a6", trait: "#2c2c2e", ombre: "none", bord: "transparent" },
  epure: { fond: "#ffffff", carte: "#ffffff", texte: "#1d1d1f", doux: "#6b6b70", trait: "#ececec", ombre: "none", bord: "#e5e5e5" },
} as const;

type Bouton = { icone: typeof Phone; nom: string; href: string; a: Action };

/** Carte de contact numérique (page /r/<code>, démo et aperçu du configurateur). */
export function CarteContact({ p, vcfHref, logoSrc, photoSrc, couvertureSrc, galerieSrcs = [], apercu = false,
  code, langue = "fr", active = false, qrSvg, pageUrl, maintenant, walletHref }: {
  p: Profil; vcfHref: string; logoSrc?: string | null; photoSrc?: string | null; couvertureSrc?: string | null; galerieSrcs?: string[];
  apercu?: boolean;
  /** code du lien court : active le suivi des clics (page réelle seulement) */
  code?: string; langue?: Langue;
  /** carte active (mois offerts ou abonnement) : formulaire « Me recontacter » */
  active?: boolean; qrSvg?: string; pageUrl?: string; maintenant?: Date;
  /** lien du bouton officiel « Ajouter à Google Wallet » (absent = bouton masqué) */
  walletHref?: string | null;
}) {
  const t = TEXTES[langue];
  const th = THEMES[p.theme] ?? THEMES.clair;
  const couleur = p.couleur || "#1d1d1f";
  const initiales = (p.nom || p.entreprise || "?").split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  const tel = p.telephone.replace(/[^\d+]/g, "");
  const wa = p.whatsapp.replace(/[^\d]/g, "").replace(/^0(\d{9})$/, "33$1");   // 06… -> 336… (wa.me veut l'indicatif)
  const lien = (href: string) => (apercu ? { href: "#" } : { href, target: href.startsWith("http") ? "_blank" : undefined, rel: "noreferrer" });
  const domaine = (u: string) => u.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
  const carto = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.adresse)}`;
  const rapides = [
    tel && { icone: Phone, nom: t.appeler, href: `tel:${tel}`, a: "appel" },
    tel && p.sms && { icone: MessageSquareText, nom: t.sms, href: `sms:${tel}`, a: "sms" },
    wa && { icone: MessageCircle, nom: t.whatsapp, href: `https://wa.me/${wa}`, a: "whatsapp" },
    p.email && { icone: Mail, nom: t.email, href: `mailto:${p.email}`, a: "email" },
    p.site && { icone: Globe, nom: t.site, href: p.site, a: "site" },
    p.adresse && { icone: MapPin, nom: t.yAller, href: carto, a: "itineraire" },
  ].filter(Boolean) as Bouton[];
  const coordonnees = [
    tel && { icone: Phone, titre: t.telephone, valeur: p.telephone, href: `tel:${tel}`, a: "appel" },
    p.email && { icone: Mail, titre: t.email, valeur: p.email, href: `mailto:${p.email}`, a: "email" },
    p.site && { icone: Globe, titre: t.siteWeb, valeur: domaine(p.site), href: p.site, a: "site" },
    p.adresse && { icone: MapPin, titre: t.adresse, valeur: p.adresse, href: carto, a: "itineraire" },
  ].filter(Boolean) as (Bouton & { titre: string; valeur: string })[];
  const liens = [
    p.avis && { icone: Star, nom: t.avis, href: p.avis, a: "avis" },
    p.rdv && { icone: CalendarDays, nom: t.rdv, href: p.rdv, a: "rdv" },
    p.paiement && { icone: CreditCard, nom: t.payer, href: p.paiement, a: "paiement" },
    ...reseaux(p).map((r) => ({ icone: ICONES_RESEAUX[r.nom as keyof typeof ICONES_RESEAUX] ?? Globe, nom: r.nom, href: r.url, a: "reseau" })),
  ].filter(Boolean) as Bouton[];
  const avatar = photoSrc || logoSrc;
  const message = langue === "en" && p.messageEn ? p.messageEn : p.message;
  const horaires = p.horaires.some((h) => h.trim());
  const ouvert = horaires ? ouvertMaintenant(p.horaires, maintenant) : null;
  const aujourdhui = maintenantLocal(maintenant ?? new Date()).jour;
  const bloc = { background: th.carte, boxShadow: th.ombre, border: `1px solid ${th.bord}` };

  return (
    <div className="carte-contact flex min-h-full flex-col pb-6" style={{ background: th.fond, color: th.texte }}>
      {code && !apercu && <SuiviClics code={code} />}
      <div className={`relative shrink-0 overflow-hidden ${p.theme === "epure" ? "h-28" : "h-44"}`}
        style={{ background: p.theme === "epure" && p.motif === "degrade" ? `${couleur}14` : fondMotif(p.motif, couleur) }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {couvertureSrc && <img src={couvertureSrc} alt="" className="absolute inset-0 h-full w-full object-cover" />}
        {p.theme !== "epure" && couvertureSrc && <div className="absolute inset-0 bg-gradient-to-b from-transparent to-black/25" />}
      </div>

      <div className="-mt-12 px-4">
        <div className="relative rounded-2xl px-4 pb-4 pt-14 text-center" style={bloc}>
          <div className="absolute -top-11 left-1/2 flex h-[88px] w-[88px] -translate-x-1/2 items-center justify-center overflow-hidden rounded-full border-4 text-2xl font-black shadow-md"
            style={{ color: couleur, background: th.carte, borderColor: th.carte }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {avatar ? <img src={avatar} alt="" className={`h-full w-full ${photoSrc ? "object-cover" : "object-contain p-2"}`} /> : initiales}
          </div>
          <p className="text-xl font-bold leading-tight">{p.nom || "Votre nom"}</p>
          {p.metier && <p className="mt-0.5 text-sm" style={{ color: th.doux }}>{p.metier}</p>}
          {p.entreprise && <p className="text-sm font-medium" style={{ color: couleur }}>{p.entreprise}</p>}
          {ouvert !== null && (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium"
              style={{ background: ouvert ? "#16a34a1f" : `${th.doux}1f`, color: ouvert ? "#16a34a" : th.doux }}>
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: ouvert ? "#16a34a" : th.doux }} />
              {ouvert ? t.ouvert : t.ferme}
            </p>
          )}
          {message && <p className="mt-3 text-sm leading-relaxed" style={{ color: th.doux }}>{message}</p>}

          {rapides.length > 0 && (
            <div className="mt-4 flex flex-wrap justify-center gap-y-3">
              {rapides.map((b) => (
                <a key={b.a} {...lien(b.href)} data-a={b.a} className="flex w-1/4 min-w-0 flex-col items-center gap-1 text-[11px]" style={{ color: th.doux }}>
                  <span className="flex h-11 w-11 items-center justify-center rounded-full" style={{ background: `${couleur}1f`, color: couleur }}>
                    <b.icone className="h-5 w-5" />
                  </span>{b.nom}
                </a>
              ))}
            </div>
          )}

          <a {...lien(vcfHref)} download={apercu ? undefined : "contact.vcf"}
            className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold text-white"
            style={{ background: couleur }}>
            <UserPlus className="h-4 w-4" /> {t.ajouter}
          </a>
          {walletHref && !apercu && (
            <a href={walletHref} rel="nofollow" className="mx-auto mt-3 block w-fit" aria-label={langue === "en" ? "Add to Google Wallet" : "Ajouter à Google Wallet"}>
              {/* badge officiel Google, non modifié (charte : hauteur 48 px minimum) */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/google-wallet/ajouter-google-wallet-${langue === "en" ? "en" : "fr"}.svg`} alt={langue === "en" ? "Add to Google Wallet" : "Ajouter à Google Wallet"} height={48} style={{ height: 48, width: "auto" }} />
            </a>
          )}
          <CarteOutils apercu={apercu} code={code} langue={langue} couleur={couleur} theme={p.theme} qrSvg={qrSvg}
            pageUrl={pageUrl} titre={p.nom || p.entreprise} recontact={active && p.recontact} />
        </div>

        {coordonnees.length > 0 && (
          <div className="mt-3 divide-y rounded-2xl" style={{ ...bloc, borderColor: th.bord }}>
            {coordonnees.map((c) => (
              <a key={c.titre} {...lien(c.href)} data-a={c.a} className="flex items-center gap-3 px-4 py-3" style={{ borderColor: th.trait }}>
                <c.icone className="h-4 w-4 shrink-0" style={{ color: couleur }} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px]" style={{ color: th.doux }}>{c.titre}</span>
                  <span className="block truncate text-sm">{c.valeur}</span>
                </span>
                <ChevronRight className="h-4 w-4 opacity-30" />
              </a>
            ))}
          </div>
        )}

        {horaires && (
          <details className="group mt-3 rounded-2xl" style={bloc}>
            <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3">
              <Clock className="h-4 w-4 shrink-0" style={{ color: couleur }} />
              <span className="min-w-0 flex-1">
                <span className="block text-[11px]" style={{ color: th.doux }}>{t.horaires}</span>
                <span className="block truncate text-sm">{p.horaires[aujourdhui]?.trim() || t.fermeJour}</span>
              </span>
              <ChevronRight className="h-4 w-4 opacity-30 transition-transform group-open:rotate-90" />
            </summary>
            <dl className="space-y-1 px-4 pb-3 pl-11 text-sm">
              {t.jours.map((j, i) => (
                <div key={j} className={`flex justify-between gap-3 ${i === aujourdhui ? "font-semibold" : ""}`}>
                  <dt style={{ color: i === aujourdhui ? th.texte : th.doux }}>{j}</dt>
                  <dd className="text-right">{p.horaires[i]?.trim() || t.fermeJour}</dd>
                </div>
              ))}
            </dl>
          </details>
        )}

        {p.video && videoEmbed(p.video) && (
          <div className="mt-3 overflow-hidden rounded-2xl" style={bloc}>
            <iframe src={videoEmbed(p.video)!} title="Vidéo" loading="lazy" className="aspect-video w-full" style={{ border: 0 }}
              allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowFullScreen />
          </div>
        )}

        {galerieSrcs.length > 0 && (
          <div className="mt-3 rounded-2xl p-3" style={bloc}>
            <p className="mb-2 px-1 text-[11px]" style={{ color: th.doux }}>{t.realisations}</p>
            <div className="grid grid-cols-3 gap-1.5">
              {galerieSrcs.map((src) => (
                <a key={src} {...lien(src)} className="block aspect-square overflow-hidden rounded-lg" style={{ background: th.trait }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
                </a>
              ))}
            </div>
          </div>
        )}

        {liens.length > 0 && (
          <div className="mt-3 divide-y rounded-2xl" style={bloc}>
            {liens.map((l) => (
              <a key={l.nom} {...lien(l.href)} data-a={l.a} className="flex items-center gap-3 px-4 py-3 text-sm font-medium" style={{ borderColor: th.trait }}>
                <l.icone className={`h-4 w-4 shrink-0 ${l.icone === Star ? "text-amber-500" : ""}`} style={l.icone === Star ? undefined : { color: couleur }} />
                <span className="flex-1">{l.nom}</span>
                <ChevronRight className="h-4 w-4 opacity-30" />
              </a>
            ))}
          </div>
        )}
      </div>
      <p className="mt-auto pt-6 text-center text-[10px]" style={{ color: th.doux, opacity: 0.7 }}>Carte SHW3D · shw3d.pro</p>
    </div>
  );
}
