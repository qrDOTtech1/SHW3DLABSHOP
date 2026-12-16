"use client";
import { useActionState, useState } from "react";
import { Button, Input, Label, Select, Textarea } from "@/components/ui";
import { FICHES, TEXTE_LISIBLE, TEXTE_MAX, verifierTexte } from "@/lib/posts-google";
import { enregistrerPost, importerPlan, type EtatForm, type EtatImport } from "./actions";

type Initial = { id?: string; fiche: string; texte: string; lienCta: string; imageUrl: string; publierLe: string };

/** Création / modification avec aperçu et compteur de caractères. */
export function FormulairePost({ initial, images }: { initial: Initial; images: string[] }) {
  const [etat, action, enCours] = useActionState<EtatForm, FormData>(enregistrerPost, undefined);
  const [texte, setTexte] = useState(initial.texte);
  const [image, setImage] = useState(initial.imageUrl);
  const [lien, setLien] = useState(initial.lienCta);
  const v = verifierTexte(texte);
  const couleur = v.erreur ? "text-rose-600" : v.avertissement ? "text-amber-600" : "text-muted-foreground";

  return (
    <form action={action} className="grid gap-4 lg:grid-cols-2">
      <div className="space-y-3">
        {initial.id && <input type="hidden" name="id" value={initial.id} />}
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1"><Label>Fiche</Label>
            <Select name="fiche" defaultValue={initial.fiche}>
              {Object.entries(FICHES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </Select></div>
          <div className="space-y-1"><Label>Publication (heure de Paris)</Label>
            <Input type="datetime-local" name="publierLe" defaultValue={initial.publierLe} required /></div>
        </div>
        <div className="space-y-1">
          <Label>Texte</Label>
          <Textarea name="texte" rows={8} value={texte} onChange={(e) => setTexte(e.target.value)} maxLength={TEXTE_MAX + 200} />
          <p className={`text-xs ${couleur}`}>{v.longueur} / {TEXTE_MAX} caractères{v.erreur ? ` : ${v.erreur}` : v.avertissement ? ` : au-delà de ${TEXTE_LISIBLE}, le texte est replié sur mobile.` : ""}</p>
        </div>
        <div className="space-y-1"><Label>Lien du bouton (https, facultatif)</Label>
          <Input name="lienCta" value={lien} onChange={(e) => setLien(e.target.value)} placeholder="https://shw3d.pro/offre" /></div>
        <div className="space-y-1">
          <Label>Image (JPG ou PNG ; pas de vidéo ni de GIF)</Label>
          <Input name="imageUrl" value={image} onChange={(e) => setImage(e.target.value)} placeholder="https://… ou /medias/posts/photo.jpg" list="images-posts" />
          <datalist id="images-posts">{images.map((i) => <option key={i} value={i} />)}</datalist>
          <Input type="file" name="imageFichier" accept="image/jpeg,image/png,image/webp" />
          <p className="text-xs text-muted-foreground">Un fichier choisi remplace le lien. Les images de public/medias/posts/ sont proposées dans la liste.</p>
        </div>
        {etat?.error && <p className="text-sm text-rose-600">{etat.error}</p>}
        <Button disabled={enCours || !!v.erreur}>{enCours ? "Enregistrement…" : initial.id ? "Enregistrer les modifications" : "Programmer le post"}</Button>
      </div>

      <div className="space-y-1">
        <Label>Aperçu</Label>
        <div className="rounded-lg border bg-card p-4 shadow-sm">
          {image && /^(https:\/\/|\/)/.test(image) && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={image} alt="" className="mb-3 aspect-[4/3] w-full rounded-md object-cover" />
          )}
          <p className="whitespace-pre-wrap text-sm">{texte.length > TEXTE_LISIBLE ? <>{texte.slice(0, TEXTE_LISIBLE)}<span className="text-muted-foreground">… Plus</span></> : texte || <span className="text-muted-foreground">Le texte du post s&apos;affichera ici.</span>}</p>
          {lien && <p className="mt-3 text-sm font-medium text-primary">{/\/(produits|offre|boutique)(\/|$|\?)/i.test(lien) ? "Acheter" : "En savoir plus"}</p>}
        </div>
      </div>
    </form>
  );
}

/** Import du plan rédigé par la session commerciale. */
export function ImportPlan() {
  const [etat, action, enCours] = useActionState<EtatImport, FormData>(importerPlan, undefined);
  return (
    <form action={action} className="space-y-3">
      <Textarea name="markdown" rows={6} placeholder="Collez ici le contenu de POSTS_GOOGLE_BUSINESS.md…" />
      <div className="flex flex-wrap items-center gap-3">
        <Input type="file" name="fichier" accept=".md,text/markdown,text/plain" className="max-w-xs" />
        <Button size="sm" disabled={enCours}>{enCours ? "Import…" : "Importer le plan de posts"}</Button>
      </div>
      <p className="text-xs text-muted-foreground">Un post par semaine du plan et par fiche, le mardi à 8 h (heure de Paris) à partir de mardi prochain. Les posts sur le présentoir d&apos;avis Google sont mis en dernier et annulés : vous pourrez les réactiver.</p>
      {etat?.error && <p className="text-sm text-rose-600">{etat.error}</p>}
      {etat?.ok && <p className="text-sm text-emerald-600">{etat.ok}</p>}
    </form>
  );
}
