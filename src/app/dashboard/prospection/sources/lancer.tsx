"use client";
import { useActionState } from "react";
import { Button } from "@/components/ui";
import { lancerMaintenant } from "./actions";

export function LancerMaintenant({ id }: { id: string }) {
  const [state, action, pending] = useActionState(lancerMaintenant, null);
  return (
    <form action={action} className="inline">
      <input type="hidden" name="id" value={id} />
      <Button size="sm" variant="outline" className="h-8 text-xs" disabled={pending}>{pending ? "Collecte en cours…" : "Lancer maintenant"}</Button>
      {state?.success && <p className="mt-1 text-xs text-emerald-600">{state.success}</p>}
      {state?.error && <p className="mt-1 text-xs text-destructive">{state.error}</p>}
    </form>
  );
}
