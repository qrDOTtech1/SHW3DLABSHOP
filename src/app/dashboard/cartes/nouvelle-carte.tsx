"use client";
import { useActionState, useState } from "react";
import { Button, Input, Select } from "@/components/ui";
import { creerCarteAction, creerLotAction } from "./actions";
import { MEMBRES_EQUIPE, PRESETS_VITRINE, urlVitrine } from "@/lib/cartes-gestion";
import { VALIDITE_OFFRE_JOURS } from "@/lib/cartes-nfc";

const CHOIX = [
  ["vitrine", "Carte vitrine / démo", "Ouvre une page du site (accueil, démo, page métier…). Destination modifiable à tout moment, sans réécrire la puce."],
  ["equipe", "Carte de contact de l'équipe", "La carte de visite numérique de Steven ou de Hugo, profil rempli ici."],
  ["offrir", "Cartes à offrir (vierges)", "Un lot de cartes avec un code secret chacune : la personne qui la reçoit la personnalise elle-même."],
  ["lien", "Lien court seul", "Redirige vers n'importe quel lien : affiche, flyer, stand."],
] as const;
type Choix = (typeof CHOIX)[number][0];

const champ = "space-y-1";
const etiquette = "block text-xs text-muted-foreground";

/** Panneau « Nouvelle carte » : quatre choix clairs, un seul formulaire à la fois. */
export function NouvelleCarte({ base, metiers }: { base: string; metiers: { slug: string; nom: string }[] }) {
  const [choix, setChoix] = useState<Choix | null>(null);
  return (
    <div className="space-y-4">
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {CHOIX.map(([k, titre, aide]) => (
          <button key={k} type="button" onClick={() => setChoix(choix === k ? null : k)} aria-pressed={choix === k}
            className={`rounded-lg border p-3 text-left text-sm transition-colors ${choix === k ? "border-primary bg-primary/5" : "hover:bg-accent"}`}>
            <span className="block font-medium">{titre}</span>
            <span className="mt-1 block text-xs text-muted-foreground">{aide}</span>
          </button>
        ))}
      </div>
      {choix === "vitrine" && <FormVitrine base={base} metiers={metiers} />}
      {choix === "equipe" && <FormEquipe />}
      {choix === "offrir" && <FormLot />}
      {choix === "lien" && <FormLien />}
    </div>
  );
}

function Retour({ state }: { state: { error?: string; success?: string } | null }) {
  return <>{state?.error && <p role="alert" className="w-full text-sm text-destructive">{state.error}</p>}</>;
}

function Membre({ requis = false }: { requis?: boolean }) {
  return (
    <label className={champ}><span className={etiquette}>{requis ? "À qui" : "Qui l'a en main (facultatif)"}</span>
      <Select name="proprietaire" defaultValue={requis ? MEMBRES_EQUIPE[0] : ""} className="w-40">
        {!requis && <option value="">Personne</option>}
        {MEMBRES_EQUIPE.map((m) => <option key={m} value={m}>{m}</option>)}
      </Select>
    </label>
  );
}

function FormVitrine({ base, metiers }: { base: string; metiers: { slug: string; nom: string }[] }) {
  const [state, action, pending] = useActionState(creerCarteAction, null);
  const [preset, setPreset] = useState("accueil");
  const [metier, setMetier] = useState(metiers[0]?.slug ?? "");
  const [autre, setAutre] = useState("https://");
  const apercu = urlVitrine(base, preset, { metier, autre });
  return (
    <form action={action} className="flex flex-wrap items-end gap-3 rounded-lg border p-3 text-sm">
      <input type="hidden" name="type" value="vitrine" />
      <label className={champ}><span className={etiquette}>Page ouverte au scan</span>
        <Select name="preset" value={preset} onChange={(e) => setPreset(e.target.value)} className="w-56">
          {Object.entries(PRESETS_VITRINE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
      </label>
      {preset === "pro" && (
        <label className={champ}><span className={etiquette}>Métier</span>
          <Select name="metier" value={metier} onChange={(e) => setMetier(e.target.value)} className="w-56">
            {metiers.map((m) => <option key={m.slug} value={m.slug}>{m.nom}</option>)}
          </Select>
        </label>
      )}
      {preset === "autre" && (
        <label className={`${champ} min-w-60 flex-1`}><span className={etiquette}>Lien</span>
          <Input name="autre" value={autre} onChange={(e) => setAutre(e.target.value)} inputMode="url" />
        </label>
      )}
      <label className={`${champ} min-w-48 flex-1`}><span className={etiquette}>Nom interne</span>
        <Input name="libelle" placeholder="ex. Démo Steven" maxLength={60} /></label>
      <Membre />
      <Button disabled={pending}>Créer la carte vitrine</Button>
      <p className="w-full truncate text-xs text-muted-foreground">Ouvrira : {apercu}</p>
      <Retour state={state} />
    </form>
  );
}

function FormEquipe() {
  const [state, action, pending] = useActionState(creerCarteAction, null);
  return (
    <form action={action} className="flex flex-wrap items-end gap-3 rounded-lg border p-3 text-sm">
      <input type="hidden" name="type" value="equipe" />
      <Membre requis />
      <label className={`${champ} min-w-48 flex-1`}><span className={etiquette}>Nom interne (facultatif)</span>
        <Input name="libelle" placeholder="ex. Carte de Hugo" maxLength={60} /></label>
      <Button disabled={pending}>Créer et remplir le profil</Button>
      <Retour state={state} />
    </form>
  );
}

function FormLien() {
  const [state, action, pending] = useActionState(creerCarteAction, null);
  return (
    <form action={action} className="flex flex-wrap items-end gap-3 rounded-lg border p-3 text-sm">
      <input type="hidden" name="type" value="lien" />
      <label className={`${champ} min-w-60 flex-1`}><span className={etiquette}>Lien de destination</span>
        <Input name="url" defaultValue="https://" inputMode="url" required /></label>
      <label className={`${champ} min-w-48 flex-1`}><span className={etiquette}>Nom interne</span>
        <Input name="libelle" placeholder="ex. Affiche salon Créteil" maxLength={60} required /></label>
      <Membre />
      <Button disabled={pending}>Créer le lien court</Button>
      <Retour state={state} />
    </form>
  );
}

function FormLot() {
  const [state, action, pending] = useActionState(creerLotAction, null);
  const fin = new Date(Date.now() + VALIDITE_OFFRE_JOURS * 86400_000).toLocaleDateString("fr-FR");
  return (
    <form action={action} className="flex flex-wrap items-end gap-3 rounded-lg border p-3 text-sm">
      <p className="w-full text-xs text-muted-foreground">
        Chaque carte reçoit un lien vierge et un code secret à imprimer au verso ou sur le mot. Au scan, la personne voit
        « Cette carte vous est offerte » et saisit le code pour la personnaliser. À réclamer avant le {fin} (un an, prolongeable carte par carte).
      </p>
      <label className={champ}><span className={etiquette}>Nombre de cartes</span><Input name="nombre" type="number" min={1} max={200} defaultValue={20} className="w-28" /></label>
      <label className={`${champ} min-w-48 flex-1`}><span className={etiquette}>Nom du lot</span><Input name="nom" placeholder="ex. Salon de l'artisanat Créteil" /></label>
      <Button disabled={pending}>Créer le lot</Button>
      {state?.error && <p className="w-full text-destructive">{state.error}</p>}
      {state?.success && <p className="w-full text-emerald-600">{state.success}{" "}
        <a className="underline" href={`/dashboard/cartes?lot=${encodeURIComponent(state.lot!)}`}>Voir le lot</a> ·{" "}
        <a className="underline" href={`/dashboard/cartes/lot/${encodeURIComponent(state.lot!)}`}>Codes (CSV)</a> ·{" "}
        <a className="underline" href={`/dashboard/cartes/selection?op=pdf&lot=${encodeURIComponent(state.lot!)}`} target="_blank" rel="noreferrer">Planche à imprimer (PDF)</a></p>}
    </form>
  );
}
