"use client";
import { useActionState } from "react";
import { importerCsv } from "./actions";
import { Button } from "@/components/ui";
import { COLONNES } from "@/lib/prospection";

export function ImportForm() {
  const [state, action, pending] = useActionState(importerCsv, null);
  return (
    <form action={action} className="space-y-2 text-sm">
      <input type="file" name="fichier" accept=".csv,text/csv" className="block w-full text-xs" />
      <p className="text-xs text-muted-foreground">CSV séparé par « ; », entête : <code>{COLONNES.join(";")}</code>. Les doublons sont ignorés.</p>
      {state?.error && <p className="text-xs text-destructive">{state.error}</p>}
      {state?.success && <p className="text-xs text-emerald-600">{state.success}</p>}
      <Button size="sm" disabled={pending}>{pending ? "Import…" : "Importer la liste"}</Button>
    </form>
  );
}
