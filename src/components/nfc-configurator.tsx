"use client";
import * as React from "react";
import { Input, Label } from "@/components/ui";
import { track } from "@/lib/track";
import {
  FORMATS, FORMES, METHODES_LOGO, MODELES, PASTILLES, PICTOS, POLICES, SUPPLEMENT_CARBONE, SURFACES, VUES, VUE_LABEL, applyModele, couleurs, legibilite,
  libraryPhotos, lignesImprimees, profilEffectif, vignetteModele, type NfcConfig, type Vue,
} from "@/lib/nfc-catalog";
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
  const photos = actuelles ?? derniere ?? { trois_quarts: vignetteModele(cfg.objet, cfg.modele), face: vignetteModele(cfg.objet, cfg.modele).replace("trois_quarts", "face") };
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
          className={`aspect-[4/3] w-full object-cover transition-opacity duration-300 ${rendu.etat === "attente" ? "opacity-70" : ""}`} />
        {rendu.etat === "attente" && (
          <span className="absolute right-2 top-2 h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" aria-hidden />
        )}
        <span className="absolute bottom-2 right-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px] text-white opacity-0 transition-opacity group-hover:opacity-100">
          Agrandir ⤢
        </span>
      </button>
      <div className="mt-2 grid grid-cols-5 gap-1.5">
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
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1">
        {(Object.keys(FINITIONS) as Finition[]).map((f) => (
          <button key={f} type="button" onClick={() => setOnglet(f)}
            className={`rounded-full border px-2.5 py-0.5 text-[11px] ${onglet === f ? "border-primary bg-primary text-primary-foreground" : "hover:bg-accent"}`}>
            {FINITIONS[f].nom}{FINITIONS[f].supplement ? ` +${formatCents(FINITIONS[f].supplement)}` : ""}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {COULEURS.filter((c) => c.finition === onglet).map((c) => (
          <button key={c.id} type="button" onClick={() => onChange(c.id)} title={c.nom} aria-label={c.nom}
            className={`h-8 w-8 rounded-full border shadow-sm transition-transform hover:scale-110 ${valeur === c.id ? "ring-2 ring-primary ring-offset-2 ring-offset-background" : ""}`}
            style={{ background: pastilleCss(c) }} />
        ))}
      </div>
      <p className="text-xs text-muted-foreground">{actuelle?.nom}</p>
    </div>
  );
}

/* ───────────── configurateur ───────────── */

export type OptionsProduit = { surfaceImposee?: string | null; unicolore?: boolean; logoClient?: boolean };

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

function Logo({ value, onChange }: { value?: string; onChange: (id: string | undefined) => void }) {
  const [etat, setEtat] = React.useState<string | null>(null);
  const [apercu, setApercu] = React.useState<string | null>(null);
  async function envoyer(f: File) {
    setEtat("Envoi…");
    const fd = new FormData(); fd.append("fichier", f);
    const r = await fetch("/api/upload", { method: "POST", body: fd });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setEtat(j.error ?? "Envoi impossible"); return; }
    setApercu(URL.createObjectURL(f)); setEtat(null); onChange(j.id);
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      {value && apercu ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={apercu} alt="Votre logo" className="h-14 w-14 rounded border bg-white object-contain p-1" />
          <button type="button" className="text-xs underline" onClick={() => { onChange(undefined); setApercu(null); }}>Retirer le logo</button>
        </>
      ) : (
        <label className="cursor-pointer rounded-md border border-dashed px-4 py-3 text-sm hover:bg-accent">
          Choisir mon logo (PNG, JPG, SVG)
          <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) envoyer(f); }} />
        </label>
      )}
      <span className="text-xs text-muted-foreground">{etat ?? "Votre logo est gravé à la place du pictogramme. Nous vous envoyons la photo avant l'impression."}</span>
    </div>
  );
}

export function NfcConfigurator({ value, onChange, options = {} }: { value: NfcConfig; onChange: (c: NfcConfig) => void; options?: OptionsProduit }) {
  const set = <K extends keyof NfcConfig>(k: K, v: NfcConfig[K]) => onChange({ ...value, [k]: v });
  const [aide, setAide] = React.useState(false);
  const problemes = legibilite(value);
  const n = lignesImprimees(value);
  const { fond, accent } = couleurs(value);
  const estCle = value.objet === "porte_cle";

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_340px]" id="configurateur">
      <div className="space-y-6">
        <Section titre="1. Choisissez un modèle">
          <Grille cols="grid-cols-2 sm:grid-cols-3">
            {Object.entries(MODELES).map(([k, m]) => (
              <button key={k} type="button"
                onClick={() => { onChange(applyModele(value, k)); track("modele", { modele: k, objet: value.objet }); }}
                className={`overflow-hidden rounded-md border bg-background text-left text-xs transition-colors hover:bg-accent ${value.modele === k ? "border-primary ring-2 ring-primary" : ""}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={vignetteModele(value.objet, k)} alt={m.nom} className="aspect-[4/3] w-full bg-white object-cover" loading="lazy" />
                <span className="block p-1.5 font-medium leading-tight">{m.nom}</span>
              </button>
            ))}
          </Grille>
        </Section>

        <Section titre="2. Vos textes">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Nom</Label>
              <Input value={value.nom} maxLength={40} onChange={(e) => set("nom", e.target.value)} />
            </div>
            {n >= 2 && (
              <div className="space-y-1.5"><Label>Ligne 2 (métier, titre…)</Label>
                <Input value={value.ligne2} maxLength={48} onChange={(e) => set("ligne2", e.target.value)} /></div>
            )}
            {n >= 3 && (
              <div className="space-y-1.5"><Label>Ligne 3 (téléphone, site…)</Label>
                <Input value={value.ligne3} maxLength={48} onChange={(e) => set("ligne3", e.target.value)} /></div>
            )}

          </div>
        </Section>

        <Section titre="3. Police">
          <Grille cols="grid-cols-2 sm:grid-cols-3">
            {Object.entries(POLICES).map(([k, p]) => (
              <Choix key={k} actif={value.police === k} title={p.nom}
                onClick={() => { set("police", k); track("police", { detail: k }); }}>
                <span className="flex h-7 w-full items-center justify-center rounded bg-white px-1">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/nfc-apercus/police-${k}.png`} alt={p.nom} className="max-h-6 max-w-full object-contain" loading="lazy" />
                </span>
                <span className="truncate text-muted-foreground">{p.nom}</span>
              </Choix>
            ))}
          </Grille>
        </Section>

        {options.logoClient && (
          <Section titre="Votre logo">
            <Logo value={value.logoId} onChange={(id) => onChange({ ...value, logoId: id, logoMethode: "auto", logoInverse: false })} />
            {value.logoId && (
              <p className="text-xs text-muted-foreground">
                Lecture : <b className="text-foreground">{METHODES_LOGO[value.logoMethode].nom}</b>{value.logoInverse ? ", inversée" : ""} ·{" "}
                <button type="button" className="font-medium text-primary underline" onClick={() => setAide(true)}>Votre logo ne rend pas bien ?</button>
              </p>
            )}
            {aide && (
              <AideLogo methode={value.logoMethode} inverse={value.logoInverse} onClose={() => setAide(false)}
                onChange={(m, inv) => { onChange({ ...value, logoMethode: m, logoInverse: inv }); track("logo_methode", { detail: m }); }} />
            )}
          </Section>
        )}

        {!value.logoId && <Section titre="4. Pictogramme">
          <Grille cols="grid-cols-4 sm:grid-cols-6">
            {Object.entries(PICTOS).map(([k, nom]) => (
              <Choix key={k} actif={value.picto === k} title={nom} onClick={() => { set("picto", k); track("picto", { detail: k }); }}>
                <span className="flex h-9 w-9 items-center justify-center rounded bg-white">
                  {k === "aucun" ? <span className="text-lg text-neutral-400">∅</span>
                    : k === "monogramme" ? <span className="text-sm font-black text-neutral-900">{value.nom.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "AB"}</span>
                    // eslint-disable-next-line @next/next/no-img-element
                    : <img src={`/nfc-apercus/picto-${k}.png`} alt={nom} className="h-7 w-7 object-contain" loading="lazy" />}
                </span>
                <span className="line-clamp-1 text-muted-foreground">{nom}</span>
              </Choix>
            ))}
          </Grille>
        </Section>}

        <Section titre="5. Couleurs">
          <div className="grid gap-4 sm:grid-cols-2">
            <div><p className="mb-1 text-xs font-medium">{value.unicolore ? "Couleur unique" : "Fond"} — {fond.nom}</p>
              <Couleurs valeur={value.fond} onChange={(id) => { set("fond", id); track("couleur", { detail: id }); }} /></div>
            {!value.unicolore && (
              <div><p className="mb-1 text-xs font-medium">Texte et décor — {accent.nom}</p>
                <Couleurs valeur={value.accent} onChange={(id) => { set("accent", id); track("couleur", { detail: id }); }} /></div>
            )}
          </div>
        </Section>

        <Section titre={estCle ? "6. Forme" : "6. Format"}>
          <div className="flex flex-wrap gap-2">
            {estCle
              ? Object.entries(FORMES).map(([k, f]) => (
                <button key={k} type="button" onClick={() => set("forme", k)}
                  className={`rounded-full border px-3 py-1 text-xs ${value.forme === k ? "border-primary bg-primary text-primary-foreground" : "hover:bg-accent"}`}>{f.nom}</button>))
              : Object.entries(FORMATS).map(([k, f]) => (
                <button key={k} type="button" onClick={() => set("format", k)}
                  className={`rounded-full border px-3 py-1 text-xs ${value.format === k ? "border-primary bg-primary text-primary-foreground" : "hover:bg-accent"}`}>{f.nom}</button>))}
          </div>
          <div className="flex flex-wrap items-center gap-4 pt-1 text-sm">
            {!value.sansNfc && (
              <label className="flex items-center gap-2">Puce
                <select value={value.pastille} onChange={(e) => set("pastille", e.target.value)}
                  className="h-8 rounded-md border border-input bg-background px-2 text-xs">
                  {Object.entries(PASTILLES).map(([k, p]) => <option key={k} value={k}>{p.nom}</option>)}
                </select>
              </label>
            )}
            {value.objet === "carte" && !value.sansNfc && (
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={value.qr} onChange={(e) => set("qr", e.target.checked)} /> Ajouter un QR code au dos
              </label>
            )}
          </div>
        </Section>

        {!options.surfaceImposee && (
          <Section titre="7. Surface">
            <div className="grid gap-2 sm:grid-cols-3">
              {(Object.keys(SURFACES) as (keyof typeof SURFACES)[])
                .filter((k) => k !== "carbone" || value.objet === "carte")
                .map((k) => (
                  <button key={k} type="button" onClick={() => set("surface", k)}
                    className={`rounded-md border p-3 text-left text-xs transition-colors hover:bg-accent ${value.surface === k ? "border-primary ring-2 ring-primary" : ""}`}>
                    <span className="block text-sm font-semibold">{SURFACES[k].nom}{k === "carbone" ? ` +${formatCents(SUPPLEMENT_CARBONE)}` : ""}</span>
                    <span className="text-muted-foreground">{SURFACES[k].detail}</span>
                  </button>
                ))}
            </div>
          </Section>
        )}

        <Section titre="Ce qui s'ouvre au scan">
          <div className="grid gap-2 sm:grid-cols-2">
            {([["carte", "Ma carte de contact", "Une page à votre nom avec « Ajouter aux contacts », appel, site, avis… (recommandé)"],
               ["lien", "Un lien de mon choix", "Votre site, votre page d'avis Google, votre Instagram…"]] as const).map(([m, t, d]) => (
              <button key={m} type="button" onClick={() => onChange({ ...value, contact: { ...value.contact, mode: m } })}
                className={`rounded-md border p-3 text-left text-xs hover:bg-accent ${value.contact.mode === m ? "border-primary ring-2 ring-primary" : ""}`}>
                <span className="block text-sm font-semibold">{t}</span><span className="text-muted-foreground">{d}</span>
              </button>
            ))}
          </div>
          {value.contact.mode === "lien" ? (
            <Input type="url" value={value.lien} maxLength={300} placeholder="https://…" onChange={(e) => set("lien", e.target.value)} />
          ) : (
            <div className="grid gap-4 md:grid-cols-[1fr_220px]">
              <div className="grid gap-2 sm:grid-cols-2">
                {([["telephone", "Téléphone", "tel"], ["email", "Email", "email"], ["site", "Site web", "url"], ["adresse", "Adresse", "text"],
                   ["avis", "Lien avis Google", "url"], ["rdv", "Prise de rendez-vous", "url"], ["instagram", "Instagram (@pseudo)", "text"],
                   ["facebook", "Facebook", "text"], ["linkedin", "LinkedIn", "text"], ["tiktok", "TikTok", "text"]] as const).map(([k, l, t]) => (
                  <Input key={k} type={t} placeholder={l} value={value.contact.profil[k]} maxLength={200}
                    onChange={(e) => onChange({ ...value, contact: { ...value.contact, profil: { ...value.contact.profil, [k]: e.target.value } as Profil } })} />
                ))}
                <Input className="sm:col-span-2" placeholder="Petit message (optionnel)" value={value.contact.profil.message} maxLength={240}
                  onChange={(e) => onChange({ ...value, contact: { ...value.contact, profil: { ...value.contact.profil, message: e.target.value } } })} />
                <p className="text-xs text-muted-foreground sm:col-span-2">Le nom, le métier, le téléphone, la couleur et le logo reprennent ceux de votre carte : complétez seulement le reste.</p>
              </div>
              <div className="mx-auto h-[420px] w-[210px] overflow-hidden rounded-[28px] border-[6px] border-neutral-800 bg-neutral-800 shadow-xl">
                <div className="h-full overflow-y-auto rounded-[22px] [&_*]:pointer-events-none">
                  <CarteContact apercu p={profilEffectif(value)} vcfHref="#" />
                </div>
              </div>
            </div>
          )}
        </Section>

        {problemes.length > 0 && (
          <ul className="space-y-1 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-xs text-destructive">
            {problemes.map((p) => <li key={p}>⚠ {p}</li>)}
          </ul>
        )}
      </div>

      <div className="lg:sticky lg:top-4 lg:self-start">
        <Photos cfg={value} valide={problemes.length === 0} />
      </div>
    </div>
  );
}
