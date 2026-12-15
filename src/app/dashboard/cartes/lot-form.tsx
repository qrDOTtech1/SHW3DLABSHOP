"use client";
import { useActionState } from "react";
import { creerLotAction } from "./actions";
import { Button, Input } from "@/components/ui";

export function LotForm() {
  const [state, action, pending] = useActionState(creerLotAction, null);
  return (
    <form action={action} className="flex flex-wrap items-end gap-2 text-sm">
      <label className="space-y-1"><span className="block text-xs">Nombre de cartes</span><Input name="nombre" type="number" min={1} max={200} defaultValue={20} className="w-28" /></label>
      <label className="flex-1 space-y-1"><span className="block text-xs">Nom du lot</span><Input name="nom" placeholder="ex. Salon de l'artisanat Créteil" /></label>
      <Button disabled={pending}>Créer le lot</Button>
      {state?.error && <p className="w-full text-destructive">{state.error}</p>}
      {state?.success && <p className="w-full text-emerald-600">{state.success} <a className="underline" href={`/dashboard/cartes/lot/${encodeURIComponent(state.lot!)}`}>Télécharger les codes (CSV)</a></p>}
    </form>
  );
}
