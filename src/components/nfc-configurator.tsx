"use client";
import * as React from "react";
import { Input, Label, Textarea } from "@/components/ui";
import { track } from "@/lib/track";
import {
  FORMATS, FORMES, METHODES_LOGO, MODELES, PASTILLES, PICTOS, POLICES, SUPPLEMENT_CARBONE, SURFACES, VUES, VUE_LABEL, applyModele, couleurs, legibilite,
  LIEN_MANQUANT, LIEN_SOUVENIR, sansQrAuDos, PLAQUES, SOUVENIRS, cleSouvenir, modelesDe, VARIANTES, applyVariante, libraryPhotos, lignesImprimees, vignetteConfig, profilEffectif, vignetteModele, type NfcConfig, type Vue, SUPPLEMENT_GRATTOIR, SUPPLEMENT_LED } from "@/lib/nfc-catalog";
import { COULEURS, FINITIONS, pastilleCss, type Finition } from "@/lib/nfc-couleurs";
import { formatCents } from "@/lib/utils";
import { CarteContact } from "@/components/carte-contact";
import type { Profil } from "@/lib/contact";

/* ───────────── rendu photo exact (file de rendus de la boutique) ───────────── */

type Rendu = { etat: "bibliotheque" | "attente" | "pret" | "indispo"; hash?: string; dos?: boolean };

function useRendu(cfg: NfcConfig, valide: boolean): Rendu {
  const [r, setR] = React.useState<Rendu>({ etat: "bibliotheque" });
  const cle = JSON.stringify(cfg);
  React.useEffect(() => {
    if (!valide || libraryPhotos(cfg)) { setR({ etat: "bibliotheque" }); return; }
    let fini = false;
    setR({ etat: "attente" });
    const t = setTimeout(async () => {
      try {
        const res = await fetch("/api/nfc/render", { method: "POST", headers: { "Content-Type": "application/json" }, body: cle });
        const j = await res.json();
        if (fini) return;
        if (!res.ok || j.status === "busy" || j.status === "failed") return setR({ etat: "indispo" });
        if (j.status === "done") {
          const s = await (await fetch(`/api/nfc/render/${j.hash}`, { cache: "no-store" })).json().catch(() => ({}));
          return setR({ etat: "pret", hash: j.hash, dos: Boolean(s.dos) });
        }
        const limite = Date.now() + 150_000;
        const sonder = async () => {
          if (fini) return;
          try {
            const s = await (await fetch(`/api/nfc/render/${j.hash}`, { cache: "no-store" })).json();
            if (fini) return;
            if (s.status === "done") return setR({ etat: "pret", hash: j.hash, dos: Boolean(s.dos) });
            if (s.status === "failed") return setR({ etat: "indispo" });
          } catch { /* on réessaie */ }
          if (Date.now() > limite) return setR({ etat: "indispo" });
          setTimeout(sonder, 2500);
        };
        sonder();
      } catch { if (!fini) setR({ etat: "indispo" }); }
    }, 900);
    return () => { fini = true; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle, valide]);
  return r;
}

/* ───────────── photos : vue principale, miniatures, plein écran ───────────── */

function Photos({ cfg, valide }: { cfg: NfcConfig; valide: boolean }) {
  const rendu = useRendu(cfg, valide);
  const lib = libraryPhotos(cfg);
  const [derniere, setDerniere] = React.useState<Partial<Record<Vue, string>> | null>(null);
  const actuelles: Partial<Record<Vue, string>> | null = rendu.etat === "pret" && rendu.hash
    ? Object.fromEntries(VUES.filter((v) => v !== "dos" || rendu.dos).map((v) => [v, `/api/nfc/render/${rendu.hash}/${v}`])) : lib;
  React.useEffect(() => { if (actuelles) setDerniere(actuelles); }, [JSON.stringify(actuelles)]); // eslint-disable-line react-hooks/exhaustive-deps
  // pendant le calcul : on garde la dernière photo affichée (sinon celle du modèle)
  const photos = actuelles ?? derniere ?? { trois_quarts: vignetteConfig(cfg), face: vignetteConfig(cfg, "face") };
  const vues = VUES.filter((v) => photos[v]);
  const [vue, setVue] = React.useState<Vue>("trois_quarts");
  const [grand, setGrand] = React.useState(false);
  const v = photos[vue] ? vue : vues[0];

  React.useEffect(() => {
    if (!grand) return;
    const k = (e: KeyboardEvent) => {
      const i = vues.indexOf(v);
      if (e.key === "Escape") setGrand(false);
      if (e.key === "ArrowRight") setVue(vues[(i + 1) % vues.length]);
      if (e.key === "ArrowLeft") setVue(vues[(i - 1 + vues.length) % vues.length]);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [grand, v, vues]);

  return (
    <div>
      <button type="button" onClick={() => { setGrand(true); track("zoom", { objet: cfg.objet, modele: cfg.modele }); }}
        className="group relative block w-full overflow-hidden rounded-lg border bg-white" aria-label="Agrandir la photo">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img key={photos[v]} src={photos[v]} alt={`${MODELES[cfg.modele].nom} — ${VUE_LABEL[v]}`}
          className={`aspect-[4/3] max-h-[34vh] w-full object-contain transition-opacity duration-300 lg:max-h-none lg:object-cover ${rendu.etat === "attente" ? "opacity-70" : ""}`} />
        {rendu.etat === "attente" && (
          <span className="absolute right-2 top-2 h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" aria-hidden />
        )}
        {!lib && rendu.etat !== "pret" && (
          <span className="absolute left-2 top-2 rounded-full bg-black/70 px-2 py-0.5 text-[11px] text-white">
            {rendu.etat === "attente" ? "Photo de votre carte en préparation…" : "Photo du modèle : la vôtre vous est envoyée avant fabrication"}
          </span>
        )}
        <span className="absolute bottom-2 right-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px] text-white opacity-0 transition-opacity group-hover:opacity-100">
          Agrandir ⤢
        </span>
      </button>
      <div className="mt-2 hidden grid-cols-6 gap-1.5 sm:grid">
        {vues.map((x) => (
          <button key={x} type="button" onClick={() => { setVue(x); track("vue_photo", { detail: x }); }}
            className={`overflow-hidden rounded-md border bg-white ${x === v ? "ring-2 ring-primary" : "opacity-80 hover:opacity-100"}`}
            title={VUE_LABEL[x]}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photos[x]} alt={VUE_LABEL[x]} className="aspect-[4/3] w-full object-cover" loading="lazy" />
          </button>
        ))}
      </div>

      {grand && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/90 p-4" onClick={() => setGrand(false)}>
          <button type="button" className="absolute right-4 top-4 text-2xl text-white" aria-label="Fermer">✕</button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photos[v]} alt={VUE_LABEL[v]} className="max-h-[78vh] max-w-full rounded-lg object-contain" onClick={(e) => e.stopPropagation()} />
          <div className="mt-4 flex flex-wrap justify-center gap-2" onClick={(e) => e.stopPropagation()}>
            {vues.map((x) => (
              <button key={x} type="button" onClick={() => setVue(x)}
                className={`rounded-full px-3 py-1 text-sm ${x === v ? "bg-white text-black" : "bg-white/15 text-white hover:bg-white/25"}`}>
                {VUE_LABEL[x]}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ───────────── choix visuels ───────────── */

function Grille({ children, cols = "grid-cols-3 sm:grid-cols-4" }: { children: React.ReactNode; cols?: string }) {
  return <div className={`grid gap-2 ${cols}`}>{children}</div>;
}

function Choix({ actif, onClick, children, title }: { actif: boolean; onClick: () => void; children: React.ReactNode; title?: string }) {
  return (
    <button type="button" onClick={onClick} title={title}
      className={`flex flex-col items-center justify-center gap-1 rounded-md border bg-background p-2 text-[11px] transition-colors hover:bg-accent ${actif ? "border-primary ring-2 ring-primary" : ""}`}>
      {children}
    </button>
  );
}

function Section({ titre, children, droite }: { titre: string; children: React.ReactNode; droite?: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between"><Label className="text-sm font-semibold">{titre}</Label>{droite}</div>
      {children}
    </div>
  );
}

function Couleurs({ valeur, onChange }: { valeur: string; onChange: (id: string) => void }) {
  const actuelle = COULEURS.find((c) => c.id === valeur);
  const [onglet, setOnglet] = React.useState<Finition>(actuelle?.finition ?? "unie");
  const [toutes, setToutes] = React.useState(false);
  const liste = COULEURS.filter((c) => c.finition === onglet);
  const courantes = ["blanc", "noir", "gris-anthracite", "beige", "bleu-nuit", "bleu-roi", "vert-sapin", "rouge", "bordeaux", "orange", "jaune", "rose", "bois"];
  const ordonnee = onglet === "unie" ? [...liste].sort((x, y) => (courantes.indexOf(x.id) + 1 || 99) - (courantes.indexOf(y.id) + 1 || 99)) : liste;
  const visibles = toutes ? ordonnee : ordonnee.filter((c, i) => i < 12 || c.id === valeur);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1">
        {(Object.keys(FINITIONS) as Finition[]).map((f) => (
          <button key={f} type="button" onClick={() => { setOnglet(f); setToutes(false); }}
            className={`rounded-full border px-2.5 py-0.5 text-[11px] ${onglet === f ? "border-primary bg-primary text-primary-foreground" : "hover:bg-accent"}`}>
            {FINITIONS[f].nom}{FINITIONS[f].supplement ? ` +${formatCents(FINITIONS[f].supplement)}` : ""}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {visibles.map((c) => (
          <button key={c.id} type="button" onClick={() => onChange(c.id)} title={c.nom} aria-label={c.nom}
            className={`h-8 w-8 rounded-full border shadow-sm transition-transform hover:scale-110 ${valeur === c.id ? "ring-2 ring-primary ring-offset-2 ring-offset-background" : ""}`}
            style={{ background: pastilleCss(c) }} />
        ))}
      </div>
      {liste.length > visibles.length && (
        <button type="button" onClick={() => setToutes(true)} className="text-xs text-muted-foreground underline">Voir les {liste.length} teintes de cette famille</button>
      )}
    </div>
  );
}

/* ───────────── configurateur ───────────── */

export type OptionsProduit = { surfaceImposee?: string | null; unicolore?: boolean; logoClient?: boolean; contactModifiable?: boolean; braille?: boolean; led?: boolean; grattoir?: boolean };

const CONSEILS_LOGO = [
  "Le mieux : un PNG au fond transparent, ou un logo sur un fond blanc uni.",
  "Un logo simple, en une ou deux couleurs bien contrastées, rend le plus net.",
  "Évite les dégradés, ombres et photos : le relief ne garde que des formes pleines.",
  "Les traits très fins (moins de 0,5 mm une fois imprimé) disparaissent : grossis-les ou agrandis le logo.",
  "Image d'au moins 500 pixels de large. Un logo flou donne des bords irréguliers.",
  "Pas sûr ? Envoyez votre logo tel quel : on vérifie la photo avant l'impression et une retouche est offerte.",
];

function AideLogo({ methode, inverse, onChange, onClose }: {
  methode: keyof typeof METHODES_LOGO; inverse: boolean;
  onChange: (m: keyof typeof METHODES_LOGO, inv: boolean) => void; onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border bg-background p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-4">
          <p className="text-lg font-bold">Votre logo ne rend pas bien ?</p>
          <button type="button" onClick={onClose} className="text-muted-foreground" aria-label="Fermer">✕</button>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">Essayez une autre façon de lire votre image : la photo de votre carte se met à jour.</p>
        <div className="mt-4 grid gap-2">
          {(Object.keys(METHODES_LOGO) as (keyof typeof METHODES_LOGO)[]).map((k) => (
            <button key={k} type="button" onClick={() => onChange(k, inverse)}
              className={`rounded-md border p-3 text-left transition-colors hover:bg-accent ${methode === k ? "border-primary ring-2 ring-primary" : ""}`}>
              <span className="block text-sm font-semibold">{METHODES_LOGO[k].nom}</span>
              <span className="text-xs text-muted-foreground">{METHODES_LOGO[k].aide}</span>
            </button>
          ))}
        </div>
        <label className="mt-3 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={inverse} onChange={(e) => onChange(methode, e.target.checked)} />
          Inverser (le fond devient le motif) — utile si votre logo est clair sur fond foncé
        </label>
        <p className="mt-5 text-sm font-semibold">Conseils</p>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          {CONSEILS_LOGO.map((c) => <li key={c}>{c}</li>)}
        </ul>
        <button type="button" onClick={onClose} className="mt-5 w-full rounded-md bg-primary py-2 text-sm font-semibold text-primary-foreground">
          C&apos;est bon
        </button>
      </div>
    </div>
  );
}

function Logo({ value, apercu, onChange, onApercu }: { value?: string; apercu: string | null; onChange: (id: string | undefined) => void; onApercu: (u: string | null) => void }) {
  const [etat, setEtat] = React.useState<string | null>(null);
  async function envoyer(f: File) {
    setEtat("Envoi…");
    const fd = new FormData(); fd.append("fichier", f);
    try {
      const r = await fetch("/api/upload", { method: "POST", body: fd }), j = await r.json().catch(() => ({}));
      if (!r.ok) { setEtat(j.error ?? "L'envoi n'a pas marché. Réessayez."); return; }
      onApercu(URL.createObjectURL(f)); setEtat(null); onChange(j.id);
    } catch { setEtat("L'envoi n'a pas marché. Vérifiez votre connexion et réessayez."); }
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      {value ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {apercu && <img src={apercu} alt="Votre logo" className="h-14 w-14 rounded border bg-white object-contain p-1" />}
          <span className="text-sm font-medium">Logo ajouté</span>
          <button type="button" className="text-sm underline" onClick={() => { onChange(undefined); onApercu(null); }}>Retirer le logo</button>
        </>
      ) : (
        <label className="inline-flex min-h-12 cursor-pointer items-center rounded-md bg-primary px-5 text-base font-semibold text-primary-foreground focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2">
          Ajouter mon logo
          <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="sr-only"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) envoyer(f); }} />
        </label>
      )}
      <span role="status" className="basis-full text-sm text-muted-foreground">{etat ?? "Il est imprimé en relief à la place du dessin, sans supplément. PNG, JPG ou SVG. Vous recevez la photo avant l'impression."}</span>
    </div>
  );
}

/** Résumé court des choix (barre du prix). */
export function resumeConfig(cfg: NfcConfig): string {
  const { fond, accent } = couleurs(cfg);
  return [MODELES[cfg.modele]?.nom.split(" · ")[0], POLICES[cfg.police]?.nom, cfg.unicolore ? fond.nom : `${fond.nom} / ${accent.nom}`,
    cfg.contact.mode === "carte" ? "Carte de contact" : "Lien"].filter(Boolean).join(" · ");
}

const ONGLETS = [["modele", "Modèle"], ["textes", "Textes"], ["style", "Style"], ["couleurs", "Couleurs"], ["scan", "Au scan"]] as const;
type Onglet = (typeof ONGLETS)[number][0];

function Pastilles<T extends string>({ items, valeur, onChange }: { items: [T, string][]; valeur: T; onChange: (v: T) => void }) {
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-lg bg-muted p-1">
      {items.map(([k, l]) => (
        <button key={k} type="button" onClick={() => onChange(k)}
          className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${valeur === k ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>{l}</button>
      ))}
    </div>
  );
}

/** Photo de profil / image de fond : réduite dans le navigateur (JPEG) avant l'envoi. */
async function reduire(f: File, max: number): Promise<File> {
  const img = await createImageBitmap(f);
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  const b: Blob = await new Promise((ok) => c.toBlob((x) => ok(x!), "image/jpeg", 0.85));
  return new File([b], "image.jpg", { type: "image/jpeg" });
}

function ImageCarte({ titre, aide, max, rond, apercu, onChange }: {
  titre: string; aide: string; max: number; rond?: boolean; apercu?: string | null; onChange: (id: string | undefined, url: string | null) => void;
}) {
  const [etat, setEtat] = React.useState<string | null>(null);
  async function envoyer(f: File) {
    setEtat("Envoi…");
    try {
      const petit = await reduire(f, max);
      const fd = new FormData(); fd.append("fichier", petit);
      const r = await fetch("/api/upload", { method: "POST", body: fd });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setEtat(j.error ?? "Envoi impossible"); return; }
      setEtat(null); onChange(j.id, URL.createObjectURL(petit));
    } catch { setEtat("Image illisible"); }
  }
  return (
    <div className="flex items-center gap-3">
      <label className={`flex h-14 shrink-0 cursor-pointer items-center justify-center overflow-hidden border border-dashed bg-muted/40 text-[10px] text-muted-foreground hover:bg-accent ${rond ? "w-14 rounded-full" : "w-24 rounded-md"}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {apercu ? <img src={apercu} alt="" className="h-full w-full object-cover" /> : "Ajouter"}
        <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) envoyer(f); }} />
      </label>
      <div className="min-w-0 text-xs">
        <p className="text-sm font-medium">{titre}</p>
        <p className="text-muted-foreground">{etat ?? aide}</p>
        {apercu && <button type="button" className="underline" onClick={() => onChange(undefined, null)}>Retirer</button>}
      </div>
    </div>
  );
}

export function NfcConfigurator({ value, onChange, options = {} }: { value: NfcConfig; onChange: (c: NfcConfig) => void; options?: OptionsProduit }) {
  const set = <K extends keyof NfcConfig>(k: K, v: NfcConfig[K]) => onChange({ ...value, [k]: v });
  const [aide, setAide] = React.useState(false);
  const [onglet, setOnglet] = React.useState<Onglet>("textes");
  const problemes = legibilite(value);
  const n = lignesImprimees(value);
  const { fond, accent } = couleurs(value);
  const estCle = value.objet === "porte_cle";
  const estPres = value.objet === "presentoir";
  const champs = value.objet === "souvenir" ? SOUVENIRS[cleSouvenir(value.modele)]?.champs : undefined;   // carte souvenir
  const iOnglet = ONGLETS.findIndex(([k]) => k === onglet);
  const aller = (o: Onglet) => { setOnglet(o); track("onglet", { detail: o }); };
  const [images, setImages] = React.useState<{ logo?: string | null; photo?: string | null; couverture?: string | null }>({});
  const eff = profilEffectif(value);
  const profil = (k: keyof Profil, v: string) => onChange({ ...value, contact: { ...value.contact, profil: { ...value.contact.profil, [k]: v } as Profil } });

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]" id="configurateur">
      <div className={`${onglet === "scan" ? "hidden lg:block" : "sticky top-0 z-10"} -mx-4 bg-background px-4 pb-2 lg:sticky lg:top-2 lg:mx-0 lg:self-start lg:px-0`}>
        {/* le lien manquant (présentoir) n'empêche pas la photo : un lien d'exemple dessine le QR en attendant */}
        <Photos cfg={value.lien ? value : { ...value, lien: "https://shw3d.pro/r/exemple" }}
          valide={problemes.filter((p) => p !== LIEN_MANQUANT && p !== LIEN_SOUVENIR).length === 0} />
      </div>

      <div className="min-w-0">
        <div className="flex gap-1 overflow-x-auto border-b [scrollbar-width:none]">
          {ONGLETS.map(([k, l]) => (
            <button key={k} type="button" onClick={() => aller(k)}
              className={`-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm transition-colors ${onglet === k ? "border-primary font-semibold" : "border-transparent text-muted-foreground hover:text-foreground"}`}>{l}</button>
          ))}
        </div>

        <div className="space-y-5 py-5">
          {onglet === "modele" && (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {modelesDe(value.objet).map(([k, m]) => (
                <button key={k} type="button" title={m.nom}
                  onClick={() => { onChange(applyModele(value, k)); track("modele", { modele: k, objet: value.objet }); }}
                  className={`overflow-hidden rounded-md border bg-white text-left transition hover:opacity-100 ${value.modele === k ? "border-primary ring-2 ring-primary" : "opacity-85"}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={vignetteModele(value.objet, k)} alt={m.nom} className="aspect-[4/3] w-full object-cover" loading="lazy" />
                  <span className="block truncate bg-background px-1.5 py-1 text-[11px]">{m.nom.split(" · ")[0]}</span>
                </button>
              ))}
            </div>
          )}

          {onglet === "textes" && (
            <div className="space-y-3">
              {options.logoClient && (               // premiere question : avant, le logo etait sous 25 polices et personne ne le trouvait (Steven, 19/12)
                <div className="space-y-2 rounded-lg border-2 border-primary/50 p-3">
                  <p className="text-base font-semibold">Vous avez un logo ?</p>
                  <Logo value={value.logoId} apercu={images.logo ?? null} onApercu={(u) => setImages((x) => ({ ...x, logo: u }))}
                    onChange={(id) => onChange({ ...value, logoId: id, logoMethode: "auto", logoInverse: false })} />
                  {value.logoId && (
                    <button type="button" className="text-sm font-medium text-primary underline" onClick={() => setAide(true)}>Votre logo ne rend pas bien ?</button>
                  )}
                  {aide && (
                    <AideLogo methode={value.logoMethode} inverse={value.logoInverse} onClose={() => setAide(false)}
                      onChange={(m, inv) => { onChange({ ...value, logoMethode: m, logoInverse: inv }); track("logo_methode", { detail: m }); }} />
                  )}
                </div>
              )}
              {estPres && (
                <div className="space-y-2"><Label>Usage du présentoir</Label>
                  <div><Pastilles items={Object.entries(VARIANTES).map(([k, v]) => [k, v.nom] as [string, string])} valeur={value.variante}
                    onChange={(k) => { onChange(applyVariante(value, k)); track("variante", { detail: k }); }} /></div>
                  <p className="text-xs text-muted-foreground">Aucun logo de marque n&apos;est imprimé (Google, Instagram…) : des étoiles et votre texte, en relief.</p>
                </div>
              )}
              <div className="space-y-1.5"><Label>{champs?.[0] ?? (estPres ? "Nom de l'établissement" : "Nom")}</Label>
                <Input value={value.nom} maxLength={40} onChange={(e) => set("nom", e.target.value)} className="h-11 text-base" /></div>
              {n >= 2 && <div className="space-y-1.5"><Label>{champs?.[1] ?? (estPres ? "Phrase d'invitation" : "Métier ou titre")}</Label>
                <Input value={value.ligne2} maxLength={48} onChange={(e) => set("ligne2", e.target.value)} /></div>}
              {n >= 3 && <div className="space-y-1.5"><Label>{champs?.[2] ?? "Téléphone ou site"}</Label>
                <Input value={value.ligne3} maxLength={48} onChange={(e) => set("ligne3", e.target.value)} /></div>}
              {estPres && (
                <>
                  <div className="space-y-1.5"><Label>Phrase sous le symbole sans contact</Label>
                    <Input value={value.appel} maxLength={40} onChange={(e) => set("appel", e.target.value)} /></div>
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={value.etoiles} onChange={(e) => set("etoiles", e.target.checked)} /> Cinq étoiles en relief
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={value.qr} onChange={(e) => set("qr", e.target.checked)} /> QR code de secours (téléphones sans NFC)
                  </label>
                </>
              )}
            </div>
          )}

          {onglet === "style" && (
            <>
              <div className="space-y-2"><Label>Police</Label>
                <div className="grid grid-cols-3 gap-1.5">
                  {Object.entries(POLICES).map(([k, p]) => (
                    <button key={k} type="button" title={p.nom} onClick={() => { set("police", k); track("police", { detail: k }); }}
                      className={`flex h-10 items-center justify-center rounded-md border bg-white px-2 ${value.police === k ? "border-primary ring-2 ring-primary" : "hover:border-foreground/30"}`}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/nfc-apercus/police-${k}.png`} alt={p.nom} className="max-h-6 max-w-full object-contain" loading="lazy" />
                    </button>
                  ))}
                </div>
              </div>

              {!value.logoId && !champs && (
                <div className="space-y-2"><Label>Pictogramme</Label>
                  <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-8">
                    {Object.entries(PICTOS).map(([k, nom]) => (
                      <button key={k} type="button" title={nom} aria-label={nom} onClick={() => { set("picto", k); track("picto", { detail: k }); }}
                        className={`flex aspect-square items-center justify-center rounded-md border bg-white ${value.picto === k ? "border-primary ring-2 ring-primary" : "hover:border-foreground/30"}`}>
                        {k === "aucun" ? <span className="text-xs text-neutral-400">Aucun</span>
                          : k === "monogramme" ? <span className="text-sm font-black text-neutral-900">{value.nom.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "AB"}</span>
                          // eslint-disable-next-line @next/next/no-img-element
                          : <img src={`/nfc-apercus/picto-${k}.png`} alt="" className="h-3/5 w-3/5 object-contain" loading="lazy" />}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {!champs && <div className="space-y-2"><Label>{estCle ? "Forme" : estPres ? "Taille de la plaque" : "Format"}</Label>
                <div>{estPres
                  ? <Pastilles items={Object.entries(PLAQUES).map(([k, p]) => [k, p.nom] as [string, string])} valeur={value.plaque} onChange={(k) => set("plaque", k)} />
                  : estCle
                  ? <Pastilles items={Object.entries(FORMES).map(([k, f]) => [k, f.nom] as [string, string])} valeur={value.forme} onChange={(k) => set("forme", k)} />
                  : <Pastilles items={Object.entries(FORMATS).map(([k, f]) => [k, f.nom] as [string, string])} valeur={value.format} onChange={(k) => set("format", k)} />}</div>
              </div>}

              {!options.surfaceImposee && !champs && (
                <div className="space-y-2"><Label>Surface</Label>
                  <div><Pastilles valeur={value.surface} onChange={(k) => set("surface", k)}
                    items={(Object.keys(SURFACES) as (keyof typeof SURFACES)[]).filter((k) => k !== "carbone" || value.objet === "carte")
                      .map((k) => [k, `${SURFACES[k].nom}${k === "carbone" ? ` +${formatCents(SUPPLEMENT_CARBONE)}` : ""}`] as [keyof typeof SURFACES, string])} /></div>
                  <p className="text-xs text-muted-foreground">{SURFACES[value.surface].detail}</p>
                </div>
              )}

              {options.led && !champs && !value.sansNfc && !value.biTag && (
                <div className="space-y-2"><Label>Puce lumineuse <span className="font-normal text-muted-foreground">+{formatCents(SUPPLEMENT_LED)}</span></Label>
                  <div><Pastilles valeur={value.lumiere} onChange={(k) => onChange({ ...value, lumiere: k, ...(k === "fine" ? { fond: "blanc" } : {}) })}
                    items={[["aucune", "Sans"], ["fine", "Lueur à travers la carte"], ["ajouree", "Ondes ajourées"]]} /></div>
                  {value.lumiere !== "aucune" && <p className="text-xs text-muted-foreground">
                    Une petite LED s&apos;allume quand un téléphone s&apos;approche, sans pile.{value.lumiere === "fine" ? " Elle se voit à travers un fond clair." : " Les ondes sont ouvertes : la lumière passe directement."}</p>}
                </div>
              )}

              {options.grattoir && value.objet === "carte" && (
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input type="checkbox" checked={value.grattoir} onChange={(e) => set("grattoir", e.target.checked)} />
                  Bord gratte-givre <span className="font-normal text-muted-foreground">+{formatCents(SUPPLEMENT_GRATTOIR)} · un bord biseauté pour le pare-brise</span>
                </label>
              )}

              {options.braille && !champs && value.objet !== "support" && !estPres && (
                <div className="space-y-2">
                  <label className="flex items-center gap-2 text-sm font-medium">
                    <input type="checkbox" checked={value.braille} onChange={(e) => set("braille", e.target.checked)} />
                    Nom en braille <span className="font-normal text-muted-foreground">(offert)</span>
                  </label>
                  {value.braille && <Input placeholder={`Texte en braille (par défaut : ${value.nom})`} maxLength={30}
                    value={value.brailleTexte} onChange={(e) => set("brailleTexte", e.target.value)} />}
                </div>
              )}

              {!value.sansNfc && (
                <details className="rounded-md border px-3 py-2 text-sm">
                  <summary className="cursor-pointer text-muted-foreground">Plus d&apos;options</summary>
                  <div className="mt-3 space-y-3">
                    <label className="flex items-center justify-between gap-3">Puce NFC
                      <select value={value.pastille} onChange={(e) => set("pastille", e.target.value)}
                        className="h-8 max-w-[60%] rounded-md border border-input bg-background px-2 text-xs">
                        {Object.entries(PASTILLES).filter(([k]) => k !== "led").map(([k, p]) => <option key={k} value={k}>{p.nom}</option>)}
                      </select>
                    </label>
                    {value.objet === "carte" && !sansQrAuDos(value.outil) && (
                      <label className="flex items-center gap-2">
                        <input type="checkbox" checked={value.qr} onChange={(e) => set("qr", e.target.checked)} /> QR code au dos (pour les téléphones sans NFC)
                      </label>
                    )}
                    {(value.objet === "porte_cle" || value.objet === "support") && (
                      <p className="text-xs text-muted-foreground">Pas de QR code sur cet objet : la puce NFC suffit (le QR de secours est sur la carte).</p>
                    )}
                  </div>
                </details>
              )}
            </>
          )}

          {onglet === "couleurs" && (
            <>
              <div><p className="mb-2 text-sm font-medium">{value.unicolore ? "Couleur" : "Fond"} <span className="font-normal text-muted-foreground">· {fond.nom}</span></p>
                <Couleurs valeur={value.fond} onChange={(id) => { set("fond", id); track("couleur", { detail: id }); }} /></div>
              {!value.unicolore && (
                <div><p className="mb-2 text-sm font-medium">Texte et décor <span className="font-normal text-muted-foreground">· {accent.nom}</span></p>
                  <Couleurs valeur={value.accent} onChange={(id) => { set("accent", id); track("couleur", { detail: id }); }} /></div>
              )}
            </>
          )}

          {onglet === "scan" && (
            <>
              {value.biTag && (
                <div className="space-y-2 rounded-lg border border-primary/40 p-3">
                  <p className="text-sm font-semibold">Bi Tag : deux puces, deux liens</p>
                  <p className="text-xs text-muted-foreground">Le recto ouvre ce que vous réglez plus bas. Le verso ouvre un second lien, le plus souvent votre page d&apos;avis Google.</p>
                  <Input type="url" placeholder="Lien du verso : https://g.page/r/…/review" value={value.lienVerso} maxLength={300}
                    onChange={(e) => set("lienVerso", e.target.value)} />
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1"><Label className="text-xs">Phrase du recto</Label>
                      <Input value={value.appelRecto} maxLength={40} onChange={(e) => set("appelRecto", e.target.value)} /></div>
                    <div className="space-y-1"><Label className="text-xs">Phrase du verso</Label>
                      <Input value={value.appelVerso} maxLength={40} onChange={(e) => set("appelVerso", e.target.value)} /></div>
                  </div>
                </div>
              )}
              {!champs && <Pastilles valeur={value.contact.mode} onChange={(m) => onChange({ ...value, contact: { ...value.contact, mode: m } })}
                items={[["carte", "Ma carte de contact"], ["lien", "Un lien"]]} />}
              {value.contact.mode === "lien" ? (
                <div className="space-y-1.5"><Label>Lien ouvert au scan</Label>
                  <Input type="url" value={value.lien} maxLength={300} placeholder="https://votre-site.fr" onChange={(e) => set("lien", e.target.value)} />
                  <p className="text-xs text-muted-foreground">{champs
                    ? "Musique, playlist, vidéo, album photo ou message : collez le lien de partage. À l'approche du téléphone, une notification s'affiche, on la touche et le souvenir s'ouvre. Le contenu dépend du service choisi : s'il y est supprimé, il ne s'ouvrira plus. Le lien se change ensuite depuis votre espace client."
                    : estPres
                    ? "Votre page d'avis Google (Google Business Profile > « Demander des avis »), votre Instagram ou votre prise de rendez-vous."
                    : "Site, page d'avis Google, Instagram…"}</p></div>
              ) : (
                <div className="space-y-4">
                <p className="rounded-md bg-muted px-3 py-2 text-xs">
                  {options.contactModifiable
                    ? "Facultatif : votre page est livrée vierge et vous la configurez à réception depuis votre espace client (ou nous la configurons pour vous, gratuitement). Ce que vous remplissez ici sera déjà en place."
                    : "Cette page est enregistrée telle quelle à la commande. Pour pouvoir la modifier ensuite, choisissez la NFC Pro ou un pack."}
                </p>
                <div className="grid gap-5 sm:grid-cols-[1fr_220px]">
                  <div className="space-y-2">
                    <ImageCarte titre="Photo de profil" aide="Votre visage ou votre logo." max={600} rond apercu={images.photo}
                      onChange={(id, url) => { setImages((x) => ({ ...x, photo: url })); onChange({ ...value, contact: { ...value.contact, profil: { ...value.contact.profil, photoId: id } } }); }} />
                    <ImageCarte titre="Image de fond" aide="Votre salon, votre atelier, une réalisation." max={1400} apercu={images.couverture}
                      onChange={(id, url) => { setImages((x) => ({ ...x, couverture: url })); onChange({ ...value, contact: { ...value.contact, profil: { ...value.contact.profil, couvertureId: id } } }); }} />
                    <p className="pt-2 text-xs font-medium text-muted-foreground">Couleur de la page</p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button type="button" onClick={() => profil("couleur", "")}
                        className={`rounded-full border px-2.5 py-1 text-[11px] ${!value.contact.profil.couleur ? "border-primary ring-2 ring-primary" : ""}`}>Comme ma carte</button>
                      {["#1d1d1f", "#3a3d42", "#1f2a44", "#2541b2", "#0f766e", "#2f5d3a", "#7a1f2b", "#c2410c", "#b8860b", "#9d174d", "#6d28d9", "#8b5e3c"].map((c) => (
                        <button key={c} type="button" aria-label={c} onClick={() => profil("couleur", c)} style={{ background: c }}
                          className={`h-7 w-7 rounded-full border ${value.contact.profil.couleur === c ? "ring-2 ring-primary ring-offset-2 ring-offset-background" : ""}`} />
                      ))}
                    </div>
                    <p className="pt-2 text-xs font-medium text-muted-foreground">Identité</p>
                    {([["nom", "Nom"], ["metier", "Métier ou titre"], ["entreprise", "Entreprise"], ["telephone", "Téléphone"]] as const).map(([k, l]) => (
                      <Input key={k} placeholder={eff[k] ? `${l} : ${eff[k]}` : l} value={value.contact.profil[k]} maxLength={80} onChange={(e) => profil(k, e.target.value)} />
                    ))}
                    <p className="pt-2 text-xs font-medium text-muted-foreground">Coordonnées et liens</p>
                    {([["email", "Email", "email"], ["site", "Site web", "url"], ["adresse", "Adresse", "text"], ["avis", "Lien avis Google", "url"],
                       ["rdv", "Prise de rendez-vous", "url"], ["instagram", "Instagram", "text"]] as const).map(([k, l, t]) => (
                      <Input key={k} type={t} placeholder={l} value={value.contact.profil[k]} maxLength={200} onChange={(e) => profil(k, e.target.value)} />
                    ))}
                    <Textarea placeholder="Quelques mots sur vous (affichés sous votre nom)" rows={2} maxLength={240}
                      value={value.contact.profil.message} onChange={(e) => profil("message", e.target.value)} />
                    <details className="text-sm">
                      <summary className="cursor-pointer text-muted-foreground">Autres réseaux</summary>
                      <div className="mt-2 space-y-2">
                        {([["facebook", "Facebook"], ["linkedin", "LinkedIn"], ["tiktok", "TikTok"]] as const).map(([k, l]) => (
                          <Input key={k} placeholder={l} value={value.contact.profil[k]} maxLength={240} onChange={(e) => profil(k, e.target.value)} />
                        ))}
                      </div>
                    </details>
                  </div>
                  <div className="mx-auto h-[460px] w-[220px] overflow-hidden rounded-[26px] border-[6px] border-neutral-800 bg-neutral-800 shadow-xl">
                    <div className="h-full overflow-y-auto overflow-x-hidden rounded-[20px] [scrollbar-width:none]">
                      <div className="w-[360px] origin-top-left scale-[0.5778] [&_*]:pointer-events-none" style={{ marginBottom: "-42%" }}>
                        <CarteContact apercu p={eff} vcfHref="#" logoSrc={images.logo} photoSrc={images.photo} couvertureSrc={images.couverture} />
                      </div>
                    </div>
                  </div>
                </div>
                </div>
              )}
            </>
          )}

          {problemes.length > 0 && (
            <ul className="space-y-1 rounded-md bg-destructive/10 p-3 text-xs text-destructive">
              {problemes.map((p) => <li key={p}>{p}</li>)}
            </ul>
          )}

          {iOnglet < ONGLETS.length - 1 && (
            <button type="button" onClick={() => aller(ONGLETS[iOnglet + 1][0])}
              className="text-sm font-medium text-primary hover:underline">{ONGLETS[iOnglet + 1][1]} →</button>
          )}
        </div>
      </div>
    </div>
  );
}
