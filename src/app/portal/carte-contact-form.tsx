"use client";
import { useActionState, useState } from "react";
import { modifierCarteContact } from "./actions";
import { Button, Input, Label } from "@/components/ui";
import type { Profil } from "@/lib/contact";

const CHAMPS: [keyof Profil, string][] = [
  ["nom", "Nom"], ["metier", "Métier"], ["entreprise", "Entreprise"], ["telephone", "Téléphone"], ["email", "Email"],
  ["site", "Site web"], ["adresse", "Adresse"], ["avis", "Lien avis Google"], ["rdv", "Prise de rendez-vous"],
  ["instagram", "Instagram"], ["facebook", "Facebook"], ["linkedin", "LinkedIn"], ["tiktok", "TikTok"], ["message", "Message"],
];

export function CarteContactForm({ id, mode, url, profil }: { id: string; mode: string; url: string; profil: Profil }) {
  const [state, action, pending] = useActionState(modifierCarteContact, null);
  const [m, setM] = useState(mode);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="id" value={id} /><input type="hidden" name="mode" value={m} />
      <div className="flex gap-2 text-sm">
        {([["carte", "Ma carte de contact"], ["lien", "Un lien"]] as const).map(([v, l]) => (
          <button key={v} type="button" onClick={() => setM(v)}
            className={`rounded-md border px-3 py-1.5 ${m === v ? "border-primary bg-accent font-medium" : ""}`}>{l}</button>
        ))}
      </div>
      {m === "lien" ? (
        <div className="space-y-1.5"><Label>Lien ouvert au scan</Label><Input name="url" type="url" defaultValue={url.includes("shw3d.pro") ? "" : url} placeholder="https://…" /></div>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {CHAMPS.map(([k, l]) => <Input key={k} name={`p_${k}`} placeholder={l} defaultValue={String(profil[k] ?? "")} />)}
        </div>
      )}
      {state?.error && <p className="text-sm text-destructive">{state.error}</p>}
      {state?.success && <p className="text-sm text-emerald-600">{state.success}</p>}
      <Button type="submit" size="sm" disabled={pending}>Enregistrer</Button>
    </form>
  );
}
