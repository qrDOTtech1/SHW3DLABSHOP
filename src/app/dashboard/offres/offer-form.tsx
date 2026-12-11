"use client";
import { useActionState, useState } from "react";
import { upsertOffer } from "./actions";
import { Button, Input, Label, Select } from "@/components/ui";

export function OfferForm({ produits }: { produits: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState(upsertOffer, null);
  const [kind, setKind] = useState<"quantite" | "cadeau">("quantite");
  return (
    <form action={action} className="space-y-3">
      <div className="space-y-1.5"><Label>Libellé affiché aux clients</Label>
        <Input name="label" required placeholder="−15 % dès 5 cartes" /></div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5"><Label>Type</Label>
          <Select name="kind" value={kind} onChange={(e) => setKind(e.target.value as "quantite" | "cadeau")}>
            <option value="quantite">Remise (%)</option><option value="cadeau">Cadeau offert</option>
          </Select></div>
        <div className="space-y-1.5"><Label>Produit</Label>
          <Select name="service_id" defaultValue=""><option value="">Tous</option>
            {produits.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5"><Label>Dès (exemplaires)</Label><Input name="min_quantity" type="number" min={0} defaultValue={0} /></div>
        <div className="space-y-1.5"><Label>Dès (montant €)</Label><Input name="min_total_euros" type="number" min={0} step="0.01" defaultValue={0} /></div>
      </div>
      {kind === "quantite"
        ? <div className="space-y-1.5"><Label>Remise (%)</Label><Input name="discount_percent" type="number" min={1} max={90} defaultValue={10} /></div>
        : <div className="space-y-1.5"><Label>Cadeau</Label><Input name="gift_label" placeholder="Porte-clé QR offert" /><input type="hidden" name="discount_percent" value="0" /></div>}
      {state?.error && <p className="text-sm text-destructive">{state.error}</p>}
      {state?.success && <p className="text-sm text-emerald-600">{state.success}</p>}
      <Button type="submit" className="w-full" disabled={pending}>Ajouter l&apos;offre</Button>
    </form>
  );
}
