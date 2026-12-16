"use client";
import { Button } from "@/components/ui";

/** Suppression définitive (dossier Archivés) : confirmation obligatoire. */
export function ConfirmerSuppression({ id, action }: { id: string; action: (fd: FormData) => Promise<void> }) {
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!window.confirm("Supprimer définitivement cet email ? Cette action est irréversible.")) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="confirmer" value="oui" />
      <Button size="sm" variant="destructive">Supprimer définitivement</Button>
    </form>
  );
}
