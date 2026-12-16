"use client";
import { useActionState, useState } from "react";
import { Button, Input, Label, Textarea } from "@/components/ui";
import { PRESETS, RAYON_MAX_KM } from "@/lib/collecte";
import { enregistrerRegle } from "./actions";

export type ValeursRegle = {
  id?: string; nom: string; metier: string; tags: string; zoneType: string; villes: string; centre: string;
  rayonKm: number | null; frequence: string; enrichirEmails: boolean;
};

export function FormulaireRegle({ v }: { v: ValeursRegle }) {
  const [state, action, pending] = useActionState(enregistrerRegle, null);
  const [tags, setTags] = useState(v.tags);
  const [zone, setZone] = useState(v.zoneType);
  const ajouter = (t: string[]) => setTags((x) => [...new Set([...x.split(/\r?\n/).map((l) => l.trim()).filter(Boolean), ...t])].join("\n"));
  return (
    <form action={action} className="space-y-3">
      {v.id && <input type="hidden" name="id" value={v.id} />}
      <div className="space-y-1"><Label className="text-xs">Nom de la règle</Label><Input name="nom" defaultValue={v.nom} placeholder="Coiffeurs Est parisien" /></div>
      <div className="space-y-1"><Label className="text-xs">Métier (noté sur chaque prospect)</Label><Input name="metier" defaultValue={v.metier} placeholder="Coiffeur" /></div>
      <div className="space-y-1">
        <Label className="text-xs">Filtres OpenStreetMap (un par ligne, cle=valeur)</Label>
        <div className="flex flex-wrap gap-1">
          {PRESETS.map((p) => (
            <button key={p.nom} type="button" onClick={() => ajouter(p.tags)} className="rounded-full border px-2 py-0.5 text-[11px] hover:bg-accent">{p.nom}</button>
          ))}
        </div>
        <Textarea name="tags" rows={3} value={tags} onChange={(e) => setTags(e.target.value)} placeholder="shop=hairdresser" />
      </div>
      <div className="space-y-1">
        <Label className="text-xs">Zone</Label>
        <div className="flex gap-3 text-sm">
          <label className="flex items-center gap-1"><input type="radio" name="zoneType" value="villes" checked={zone === "villes"} onChange={() => setZone("villes")} /> Liste de villes</label>
          <label className="flex items-center gap-1"><input type="radio" name="zoneType" value="rayon" checked={zone === "rayon"} onChange={() => setZone("rayon")} /> Autour d&apos;une adresse</label>
        </div>
        {zone === "villes" ? (
          <Textarea name="villes" rows={4} defaultValue={v.villes} placeholder={"Nom exact de la commune, une par ligne\nVincennes\nMontreuil"} />
        ) : (
          <div className="grid grid-cols-[1fr_90px] gap-2">
            <Input name="centre" defaultValue={v.centre} placeholder="Adresse du centre" />
            <Input name="rayonKm" type="number" min={1} max={RAYON_MAX_KM} defaultValue={v.rayonKm ?? 5} aria-label="Rayon en km" />
          </div>
        )}
        {zone === "rayon" && <p className="text-[11px] text-muted-foreground">Rayon en km, {RAYON_MAX_KM} km au maximum.</p>}
      </div>
      <div className="space-y-1"><Label className="text-xs">Fréquence</Label>
        <select name="frequence" defaultValue={v.frequence} className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm">
          <option value="quotidienne">Quotidienne</option><option value="hebdomadaire">Hebdomadaire</option><option value="mensuelle">Mensuelle</option>
        </select>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="enrichirEmails" defaultChecked={v.enrichirEmails} /> Chercher l&apos;email sur le site des nouveaux prospects</label>
      {state?.error && <p className="text-sm text-destructive">{state.error}</p>}
      <Button size="sm" className="w-full" disabled={pending}>{pending ? "Enregistrement…" : v.id ? "Enregistrer les modifications" : "Créer la règle"}</Button>
    </form>
  );
}
