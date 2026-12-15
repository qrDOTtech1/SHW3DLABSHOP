"use client";
import { useActionState, useState } from "react";
import { demanderConfiguration } from "./actions";
import { Button, Textarea } from "@/components/ui";

/** « Configurez-la pour moi » : nous préparons la carte gratuitement à partir des infos du client. */
export function DemandeConfig({ id }: { id: string }) {
  const [state, action, pending] = useActionState(demanderConfiguration, null);
  const [ouvert, setOuvert] = useState(false);
  if (state?.success) return <p className="text-xs text-emerald-600">{state.success}</p>;
  return ouvert ? (
    <form action={action} className="space-y-2">
      <input type="hidden" name="id" value={id} />
      <Textarea name="note" rows={3} maxLength={1000} placeholder="Ce que vous voulez sur la carte (horaires, lien d'avis, réseaux…). Nous reprenons aussi les infos de votre commande." />
      {state?.error && <p className="text-xs text-destructive">{state.error}</p>}
      <Button size="sm" variant="outline" disabled={pending}>Envoyer la demande</Button>
    </form>
  ) : (
    <button type="button" onClick={() => setOuvert(true)} className="text-xs underline">Vous préférez que nous la configurions ? C&apos;est gratuit</button>
  );
}
