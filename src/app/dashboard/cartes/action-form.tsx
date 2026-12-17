"use client";
import { useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui";

type Etat = { error?: string; success?: string } | null;

/**
 * Petit formulaire d'action de l'admin Cartes : champs cachés, bouton, message de retour.
 * Les règles (confirmation, droits) sont toujours vérifiées côté serveur.
 */
export function ActionForm({ action, hidden = {}, bouton, variante = "outline", children, className, reset = false }: {
  action: (prev: unknown, fd: FormData) => Promise<Etat>;
  hidden?: Record<string, string>;
  bouton: string;
  variante?: "default" | "outline" | "destructive" | "secondary";
  children?: React.ReactNode;
  className?: string;
  /** vider le formulaire après un succès */
  reset?: boolean;
}) {
  const [state, submit, pending] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (reset && state?.success) ref.current?.reset(); }, [state, reset]);
  return (
    <form ref={ref} action={submit} className={className ?? "space-y-2 text-sm"}>
      {Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {children}
      <Button size="sm" variant={variante} disabled={pending}>{pending ? "…" : bouton}</Button>
      {state?.error && <p role="alert" className="text-xs text-destructive">{state.error}</p>}
      {state?.success && <p role="status" className="text-xs text-emerald-600">{state.success}</p>}
    </form>
  );
}

/** Case « tout cocher » pour la sélection groupée de la liste. */
export function ToutCocher({ form }: { form: string }) {
  return (
    <input type="checkbox" aria-label="Tout cocher" onChange={(e) => {
      document.querySelectorAll<HTMLInputElement>(`input[type=checkbox][name=ids][form=${form}]`).forEach((c) => { c.checked = e.target.checked; });
    }} />
  );
}
