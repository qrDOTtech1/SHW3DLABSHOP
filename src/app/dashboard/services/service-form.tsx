"use client";
import { useActionState, useState } from "react";
import { upsertService, deleteService } from "../actions";
import { Button, Input, Label, Select, Textarea } from "@/components/ui";

type Service = {
  id: string; name: string; description: string | null; category: string;
  price_cents: number; duration_minutes: number; deposit_required: boolean;
  deposit_type: string; deposit_value: number; is_active: boolean;
  rebook_after_days: number | null; image_url?: string | null; with_nfc?: boolean; compare_at_cents?: number | null; paliers?: string; sans_abonnement?: boolean; bi_tag?: boolean; outil?: string | null; option_braille?: boolean; option_led?: boolean; option_grattoir?: boolean; contact_mois?: number | null; contact_abonnement?: number | null;
};

export function ServiceForm({ service, onDone }: { service?: Service; onDone?: () => void }) {
  const [state, formAction, pending] = useActionState(
    async (prev: unknown, fd: FormData) => {
      const r = await upsertService(prev as null, fd);
      if (r?.success) onDone?.();
      return r;
    }, null);
  
  return (
    <form action={formAction} className="space-y-3">
      {service && <input type="hidden" name="id" value={service.id} />}
      <div className="space-y-1.5">
        <Label>Nom</Label>
        <Input name="name" required defaultValue={service?.name} placeholder="Carte NFC avis Google" />
      </div>
      <div className="space-y-1.5">
        <Label>Description</Label>
        <Textarea name="description" defaultValue={service?.description ?? ""} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Catégorie</Label>
          <Select name="category" defaultValue={service?.category ?? "nfc"}>
            <option value="nfc">Cartes NFC</option>
            <option value="keychain">Porte-clés</option>
            <option value="card_holder">Supports de cartes</option>
            <option value="presentoir">Présentoirs avis</option>
            <option value="souvenir">Cartes souvenir</option>
            <option value="bookmark">Marque-pages</option>
            <option value="token_clip">Clips jetons</option>
            <option value="custom">Pièce sur mesure</option>
            <option value="other">Autre</option>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Délai de fabrication (jours)</Label>
          <Input name="lead_days" type="number" min={1} max={120} required
            defaultValue={service ? Math.max(1, Math.round(service.duration_minutes / 1440)) : 3} />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label>Image (URL, optionnel)</Label>
        <Input name="image_url" type="url" defaultValue={service?.image_url ?? ""} placeholder="https://…/photo.jpg" />
      </div>
      <div className="space-y-1.5">
        <Label>Prix unitaire (€) — et prix barré (optionnel)</Label>
        <Input name="price_euros" type="number" min={0} step="0.01" required
          defaultValue={service ? service.price_cents / 100 : ""} placeholder="89" />
        <Input name="compare_at_euros" type="number" min={0} step="0.01" placeholder="Prix barré"
          defaultValue={service?.compare_at_cents ? service.compare_at_cents / 100 : ""} />
      </div>
      <input type="hidden" name="deposit_type" value="fixed" />
      <input type="hidden" name="deposit_value" value="0" />
      <div className="space-y-1.5">
        <Label>Relance de réachat automatique</Label>
        <Select name="rebook_after_days" defaultValue={String(service?.rebook_after_days ?? 0)}>
          <option value="0">Désactivée</option>
          <option value="30">30 jours après la commande</option>
          <option value="60">60 jours après</option>
          <option value="90">90 jours après</option>
          <option value="180">6 mois après</option>
        </Select>
        <p className="text-xs text-muted-foreground">
          Le client reçoit un email « envie d'en recommander ? » avec le lien de ta boutique.
        </p>
      </div>
      <div className="space-y-1.5">
        <Label>Paliers de prix (optionnel)</Label>
        <Input name="paliers" defaultValue={service?.paliers ?? ""} placeholder="10=4,90 lot, 25=3,96 lot   ou   4=19" />
        <p className="text-xs text-muted-foreground">quantité=prix unitaire ; « lot » affiche « les 10 : 49 € ».</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5"><Label>Carte de contact : mois modifiables offerts</Label>
          <Input name="contact_mois" type="number" min={0} max={1200} defaultValue={service?.contact_mois ?? ""} placeholder="vide = fixée à la commande" /></div>
        <div className="space-y-1.5"><Label>puis prix par mois (€)</Label>
          <Input name="contact_abonnement_euros" type="number" min={0} step="0.01" defaultValue={service?.contact_abonnement ? service.contact_abonnement / 100 : ""} placeholder="2,90" /></div>
      </div>
      <div className="flex items-center gap-2">
        <input id={`abo-${service?.id ?? "new"}`} type="checkbox" name="sans_abonnement" defaultChecked={service?.sans_abonnement ?? false} />
        <Label htmlFor={`abo-${service?.id ?? "new"}`}>Afficher « Sans abonnement » (seulement si ce produit n&apos;en a vraiment aucun)</Label>
      </div>
      <div className="grid gap-2 rounded-md border p-3 text-sm">
        <p className="font-medium">Options moteur (à cocher seulement une fois validées à l&apos;impression)</p>
        <label className="flex items-center gap-2">Carte-outil
          <select name="outil" defaultValue={service?.outil ?? ""} className="h-8 rounded-md border border-input bg-background px-2 text-xs">
            <option value="">Aucune</option><option value="aimant">Aimantée (4 aimants Ø10×1)</option><option value="peigne">Peigne</option>
            <option value="regle">Règle 7 cm</option><option value="jauge">Jauge de perçage</option>
            <option value="pied">Pied à coulisse</option><option value="denudeur">Dénudeur (lame de cutter 9 mm)</option>
          </select>
        </label>
        <label className="flex items-center gap-2"><input type="checkbox" name="option_braille" defaultChecked={service?.option_braille ?? false} />Proposer le nom en braille (offert)</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="option_led" defaultChecked={service?.option_led ?? false} />Proposer la puce lumineuse (LED)</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="option_grattoir" defaultChecked={service?.option_grattoir ?? false} />Proposer le bord gratte-givre (cartes)</label>
      </div>
      <div className="flex items-center gap-2">
        <input id={`bitag-${service?.id ?? "new"}`} type="checkbox" name="bi_tag" defaultChecked={service?.bi_tag ?? false} />
        <Label htmlFor={`bitag-${service?.id ?? "new"}`}>Bi Tag : 2 puces, un lien par face (recto contact, verso avis)</Label>
      </div>
      <div className="flex items-center gap-2">
        <input id={`nfc-${service?.id ?? "new"}`} type="checkbox" name="with_nfc" defaultChecked={service?.with_nfc ?? true} />
        <Label htmlFor={`nfc-${service?.id ?? "new"}`}>Avec puce NFC (décoché = version QR code seul, cartes / porte-clés / porte-cartes)</Label>
      </div>
      <div className="flex items-center gap-2">
        <input id={`act-${service?.id ?? "new"}`} type="checkbox" name="is_active" defaultChecked={service?.is_active ?? true} />
        <Label htmlFor={`act-${service?.id ?? "new"}`}>Actif (visible dans la boutique)</Label>
      </div>
      {(state as { error?: string } | null)?.error && (
        <p className="text-sm text-destructive">{(state as { error?: string }).error}</p>
      )}
      {(state as { success?: string } | null)?.success && (
        <p className="text-sm text-emerald-600">{(state as { success?: string }).success}</p>
      )}
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "…" : service ? "Enregistrer" : "Ajouter le produit"}
      </Button>
    </form>
  );
}

export function ServiceRowActions({ service }: { service: Service }) {
  const [editing, setEditing] = useState(false);
  return (
    <div className="w-full sm:w-auto">
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={() => setEditing((v) => !v)}>
          {editing ? "Fermer" : "Modifier"}
        </Button>
        <form action={deleteService}>
          <input type="hidden" name="id" value={service.id} />
          <Button variant="ghost" size="sm" type="submit">Désactiver</Button>
        </form>
      </div>
      {editing && (
        <div className="mt-4 w-full rounded-md border p-4 sm:w-[360px]">
          <ServiceForm service={service} onDone={() => setEditing(false)} />
        </div>
      )}
    </div>
  );
}
