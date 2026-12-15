"use client";
import { useActionState } from "react";
import { lancerCampagne } from "./actions";
import { Button, Input, Label } from "@/components/ui";

export function Lancer({ modeles, metiers, villes, reste, pret }: { modeles: string[]; metiers: string[]; villes: string[]; reste: number; pret: boolean }) {
  const [state, action, pending] = useActionState(lancerCampagne, null);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2"
      onSubmit={(e) => { if (!confirm("Envoyer cette campagne maintenant ? Les emails partent vraiment.")) e.preventDefault(); }}>
      <div className="space-y-1"><Label className="text-xs">Modèle</Label>
        <select name="cle" className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm">{modeles.map((m) => <option key={m}>{m}</option>)}</select></div>
      <div className="space-y-1"><Label className="text-xs">Nombre (aujourd&apos;hui : {reste} au maximum)</Label>
        <Input name="nombre" type="number" min={1} max={reste} defaultValue={Math.min(10, reste)} /></div>
      <div className="space-y-1"><Label className="text-xs">Métier</Label>
        <select name="metier" className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"><option value="">Tous</option>{metiers.map((m) => <option key={m}>{m}</option>)}</select></div>
      <div className="space-y-1"><Label className="text-xs">Ville</Label>
        <select name="ville" className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"><option value="">Toutes</option>{villes.map((m) => <option key={m}>{m}</option>)}</select></div>
      <div className="sm:col-span-2">
        {state?.error && <p className="mb-2 text-sm text-destructive">{state.error}</p>}
        {state?.success && <p className="mb-2 text-sm text-emerald-600">{state.success}</p>}
        <Button disabled={pending || !pret || reste <= 0 || !modeles.length}>{pending ? "Envoi en cours…" : "Envoyer la campagne"}</Button>
      </div>
    </form>
  );
}
