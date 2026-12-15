"use client";
import { useActionState, useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { Button, Input, Label, Textarea } from "@/components/ui";
import { CarteContact } from "@/components/carte-contact";
import { FONDS_METIER, imagesCarte, JOURS, type Profil } from "@/lib/contact";

type Etat = { error?: string; success?: string } | null;
type Action = (prev: unknown, fd: FormData) => Promise<Etat>;

const TEXTE: [keyof Profil, string, string?][] = [
  ["nom", "Nom et prénom"], ["metier", "Métier"], ["entreprise", "Entreprise"],
  ["telephone", "Téléphone", "06 12 34 56 78"], ["whatsapp", "WhatsApp (numéro)", "laisser vide pour ne pas l'afficher"],
  ["email", "Email"], ["site", "Site web", "https://…"], ["adresse", "Adresse"],
  ["rdv", "Prise de rendez-vous", "https://…"], ["paiement", "Lien de paiement", "PayPal, Lydia, SumUp… https://…"],
  ["video", "Vidéo de présentation", "lien YouTube ou Vimeo"], ["instagram", "Instagram", "@pseudo"], ["facebook", "Facebook"],
  ["linkedin", "LinkedIn"], ["tiktok", "TikTok", "@pseudo"],
];
const THEMES: [Profil["theme"], string][] = [["clair", "Clair"], ["sombre", "Sombre"], ["epure", "Épuré"]];
const MOTIFS: [Profil["motif"], string][] = [["degrade", "Dégradé"], ["lignes", "Lignes"], ["points", "Points"], ["ondes", "Ondes"], ["grille", "Grille"], ["uni", "Uni"]];

async function envoyerImage(f: File): Promise<string> {
  const fd = new FormData();
  fd.append("fichier", f);
  const r = await fetch("/api/upload", { method: "POST", body: fd });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.id) throw new Error(j.error ?? "Envoi impossible.");
  return j.id;
}

/** Éditeur de la carte de contact, avec l'aperçu téléphone en direct (espace client et admin). */
export function CarteContactForm({ id, code, mode, url, profil, action, autresCartes = 0 }: {
  id: string; code: string; mode: string; url: string; profil: Profil; action: Action; autresCartes?: number;
}) {
  const [state, submit, pending] = useActionState(action, null);
  const [m, setM] = useState(mode);
  const [p, setP] = useState<Profil>(profil);
  const [locales, setLocales] = useState<Record<string, string>>({});      // id d'image envoyée -> aperçu local
  const [envoi, setEnvoi] = useState("");
  const maj = <K extends keyof Profil>(k: K, v: Profil[K]) => setP((x) => ({ ...x, [k]: v }));
  const src = (uid?: string, serveur?: string | null) => (uid ? locales[uid] ?? serveur ?? null : null);
  const im = imagesCarte(code, p);

  async function image(f: File | undefined, ou: "photoId" | "couvertureId" | "logoId" | "galerie") {
    if (!f) return;
    setEnvoi("Envoi de l'image…");
    try {
      const uid = await envoyerImage(f);
      setLocales((x) => ({ ...x, [uid]: URL.createObjectURL(f) }));
      if (ou === "galerie") setP((x) => ({ ...x, galerieIds: [...x.galerieIds, uid].slice(0, 6) }));
      else maj(ou, uid);
      setEnvoi("");
    } catch (e) { setEnvoi((e as Error).message); }
  }

  const champ = (k: keyof Profil, l: string, ph?: string) => (
    <div key={k} className="space-y-1">
      <Label className="text-xs">{l}</Label>
      <Input value={String(p[k] ?? "")} placeholder={ph} onChange={(e) => maj(k, e.target.value as never)} />
    </div>
  );
  const fichier = (ou: "photoId" | "couvertureId" | "logoId" | "galerie", l: string, actuel: string | null) => (
    <div className="space-y-1">
      <Label className="text-xs">{l}</Label>
      <div className="flex items-center gap-2">
        {actuel && /* eslint-disable-next-line @next/next/no-img-element */ <img src={actuel} alt="" className="h-10 w-10 rounded object-cover" />}
        <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border px-3 text-xs">
          <ImagePlus className="h-3.5 w-3.5" /> {actuel ? "Remplacer" : "Ajouter"}
          <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => image(e.target.files?.[0], ou)} />
        </label>
        {actuel && ou !== "galerie" && <button type="button" className="text-xs text-muted-foreground underline" onClick={() => maj(ou, undefined)}>Retirer</button>}
      </div>
    </div>
  );

  return (
    <form action={submit} className="grid gap-4 lg:grid-cols-[1fr_300px]">
      <input type="hidden" name="id" value={id} /><input type="hidden" name="mode" value={m} />
      <input type="hidden" name="profil" value={JSON.stringify(p)} />
      <div className="space-y-4">
        <div className="flex gap-2 text-sm">
          {([["carte", "Ma carte de contact"], ["lien", "Un lien"]] as const).map(([v, l]) => (
            <button key={v} type="button" onClick={() => setM(v)}
              className={`rounded-md border px-3 py-1.5 ${m === v ? "border-primary bg-accent font-medium" : ""}`}>{l}</button>
          ))}
        </div>
        {m === "lien" ? (
          <div className="space-y-1.5"><Label>Lien ouvert au scan</Label><Input name="url" type="url" defaultValue={url.includes("shw3d.pro") ? "" : url} placeholder="https://…" /></div>
        ) : (
          <>
            <fieldset className="grid gap-2 sm:grid-cols-2">
              <legend className="mb-1 text-sm font-semibold">Coordonnées</legend>
              {TEXTE.slice(0, 8).map(([k, l, ph]) => champ(k, l, ph))}
              <label className="flex items-center gap-2 text-xs sm:col-span-2">
                <input type="checkbox" checked={p.sms} onChange={(e) => maj("sms", e.target.checked)} /> Afficher un bouton « SMS » vers mon téléphone
              </label>
            </fieldset>

            <fieldset className="space-y-2">
              <legend className="mb-1 text-sm font-semibold">Message</legend>
              <Textarea rows={2} maxLength={240} value={p.message} placeholder="Une phrase sur votre activité" onChange={(e) => maj("message", e.target.value)} />
              <Textarea rows={2} maxLength={240} value={p.messageEn} placeholder="Le même message en anglais (affiché aux téléphones réglés en anglais)" onChange={(e) => maj("messageEn", e.target.value)} />
            </fieldset>

            <fieldset className="space-y-2">
              <legend className="mb-1 text-sm font-semibold">Avis, rendez-vous et réseaux</legend>
              <div className="space-y-1">
                <Label className="text-xs">Lien d&apos;avis Google</Label>
                <Input value={p.avis} placeholder="https://g.page/r/…" onChange={(e) => maj("avis", e.target.value)} />
                <p className="text-[11px] text-muted-foreground">
                  Pour le trouver :{" "}
                  <a className="underline" target="_blank" rel="noreferrer"
                    href={`https://www.google.com/search?q=${encodeURIComponent(`${p.entreprise || p.nom} ${p.adresse}`.trim() || "mon établissement")}`}>
                    cherchez votre établissement sur Google</a>, cliquez sur « Rédiger un avis », puis copiez l&apos;adresse de la page.
                  Depuis votre fiche Google Business : « Demander des avis » donne directement le lien.
                </p>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">{TEXTE.slice(8).map(([k, l, ph]) => champ(k, l, ph))}</div>
            </fieldset>

            <fieldset className="space-y-1.5">
              <legend className="mb-1 text-sm font-semibold">Horaires <span className="font-normal text-muted-foreground">(vide = fermé ; ex. 9:00-12:00, 14:00-18:00)</span></legend>
              {JOURS.map((j, i) => (
                <div key={j} className="grid grid-cols-[90px_1fr] items-center gap-2">
                  <span className="text-xs">{j}</span>
                  <Input className="h-8" value={p.horaires[i] ?? ""} onChange={(e) => {
                    const h = Array.from({ length: 7 }, (_, k) => p.horaires[k] ?? "");
                    h[i] = e.target.value; maj("horaires", h.some((x) => x.trim()) ? h : []);
                  }} />
                </div>
              ))}
            </fieldset>

            <fieldset className="space-y-3">
              <legend className="mb-1 text-sm font-semibold">Apparence</legend>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {THEMES.map(([v, l]) => (
                  <button key={v} type="button" onClick={() => maj("theme", v)}
                    className={`rounded-md border px-3 py-1.5 ${p.theme === v ? "border-primary bg-accent font-medium" : ""}`}>{l}</button>
                ))}
                <label className="ml-2 flex items-center gap-1.5">Couleur
                  <input type="color" value={p.couleur || "#1d1d1f"} onChange={(e) => maj("couleur", e.target.value)} className="h-8 w-10 cursor-pointer rounded border" />
                </label>
              </div>
              {!p.couvertureId && (
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Bandeau : une photo de votre métier (libre de droits), votre image, ou un motif</p>
                  <div className="flex gap-1.5 overflow-x-auto pb-1">
                    {FONDS_METIER.map((f) => (
                      <button key={f} type="button" title={f} onClick={() => maj("fondMetier", p.fondMetier === f ? "" : f)}
                        className={`h-12 w-20 shrink-0 overflow-hidden rounded border-2 ${p.fondMetier === f ? "border-primary" : "border-transparent"}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={`/carte-fonds/${f}.jpg`} alt={f} loading="lazy" className="h-full w-full object-cover" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {!p.couvertureId && !p.fondMetier && (
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="self-center text-muted-foreground">Bandeau :</span>
                  {MOTIFS.map(([v, l]) => (
                    <button key={v} type="button" onClick={() => maj("motif", v)}
                      className={`rounded-md border px-2.5 py-1 ${p.motif === v ? "border-primary bg-accent font-medium" : ""}`}>{l}</button>
                  ))}
                </div>
              )}
              <div className="grid gap-3 sm:grid-cols-3">
                {fichier("photoId", "Photo de profil", src(p.photoId, im.photoSrc))}
                {fichier("logoId", "Logo", src(p.logoId, im.logoSrc))}
                {fichier("couvertureId", "Image du bandeau", src(p.couvertureId, im.couvertureSrc))}
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Réalisations (jusqu&apos;à 6 photos de votre travail)</Label>
                <div className="flex flex-wrap gap-2">
                  {p.galerieIds.map((g, i) => (
                    <div key={g} className="relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={src(g, im.galerieSrcs[i]) ?? ""} alt="" className="h-16 w-16 rounded object-cover" />
                      <button type="button" aria-label="Retirer" onClick={() => maj("galerieIds", p.galerieIds.filter((x) => x !== g))}
                        className="absolute -right-1.5 -top-1.5 rounded-full bg-background p-1 shadow"><Trash2 className="h-3 w-3" /></button>
                    </div>
                  ))}
                  {p.galerieIds.length < 6 && (
                    <label className="flex h-16 w-16 cursor-pointer items-center justify-center rounded border border-dashed">
                      <ImagePlus className="h-4 w-4 text-muted-foreground" />
                      <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => image(e.target.files?.[0], "galerie")} />
                    </label>
                  )}
                </div>
              </div>
              {envoi && <p className="text-xs text-muted-foreground">{envoi}</p>}
            </fieldset>

            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={p.recontact} onChange={(e) => maj("recontact", e.target.checked)} />
              Formulaire « Me recontacter » (les demandes arrivent par email)
            </label>
            {autresCartes > 0 && (
              <label className="flex items-center gap-2 text-xs">
                <input type="checkbox" name="toutes" value="1" />
                Appliquer aussi l&apos;entreprise, l&apos;adresse, les horaires, les liens et l&apos;apparence à mes {autresCartes} autre(s) carte(s) (équipe)
              </label>
            )}
          </>
        )}
        {state?.error && <p className="text-sm text-destructive">{state.error}</p>}
        {state?.success && <p className="text-sm text-emerald-600">{state.success}</p>}
        <Button type="submit" size="sm" disabled={pending}>Enregistrer</Button>
      </div>

      {m === "carte" && (
        <div className="hidden lg:block">
          <p className="mb-1 text-xs text-muted-foreground">Aperçu</p>
          <div className="sticky top-4 h-[600px] overflow-y-auto rounded-[28px] border-[6px] border-neutral-900">
            <CarteContact apercu p={p} vcfHref="#" active={p.recontact}
              logoSrc={src(p.logoId, im.logoSrc)} photoSrc={src(p.photoId, im.photoSrc)} couvertureSrc={src(p.couvertureId, im.couvertureSrc)}
              galerieSrcs={p.galerieIds.map((g, i) => src(g, im.galerieSrcs[i])!).filter(Boolean)} />
          </div>
        </div>
      )}
    </form>
  );
}
