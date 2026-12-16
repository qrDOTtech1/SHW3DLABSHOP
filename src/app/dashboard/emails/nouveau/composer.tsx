"use client";
import { useActionState, useState } from "react";
import { Button, Card, CardContent, Input, Label, Select, Textarea } from "@/components/ui";
import { DOMAINE, MAX_PIECES_OCTETS, localValide, nomParDefaut, tailleLisible } from "@/lib/courriels";
import { envoyer, type EtatEnvoi } from "../actions";

type Initial = { local: string; a: string; cc: string; objet: string; message: string; reponse: string };

export function Composer({ boites, initial }: { boites: string[]; initial: Initial }) {
  const [etat, action, enCours] = useActionState<EtatEnvoi, FormData>(envoyer, null);
  const [local, setLocal] = useState(initial.local);
  const [nom, setNom] = useState(nomParDefaut(initial.local));
  const [nomTouche, setNomTouche] = useState(false);
  const [total, setTotal] = useState(0);
  const autre = !boites.includes(local);

  const changerLocal = (v: string) => {
    const l = v.trim().toLowerCase();
    setLocal(l);
    if (!nomTouche) setNom(nomParDefaut(l));
  };

  return (
    <Card>
      <CardContent className="p-4">
        <form action={action} className="space-y-3">
          <input type="hidden" name="reponse" value={initial.reponse} />
          <input type="hidden" name="local" value={local} />
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>De</Label>
              <div className="flex items-center gap-2">
                <Select value={autre ? "__autre" : local} onChange={(e) => changerLocal(e.target.value === "__autre" ? "" : e.target.value)} className="w-40">
                  {boites.map((b) => <option key={b} value={b}>{b}@</option>)}
                  <option value="__autre">Autre adresse…</option>
                </Select>
                {autre && <Input value={local} onChange={(e) => changerLocal(e.target.value)} placeholder="partie avant @" className="w-40" />}
                <span className="text-sm text-muted-foreground">@{DOMAINE}</span>
              </div>
              {local && !localValide(local) && <p className="text-xs text-rose-600">Lettres minuscules, chiffres, point, tiret ou tiret bas.</p>}
            </div>
            <div className="space-y-1">
              <Label htmlFor="nom">Nom affiché</Label>
              <Input id="nom" name="nom" value={nom} onChange={(e) => { setNom(e.target.value); setNomTouche(true); }} maxLength={80} />
            </div>
          </div>
          <div className="space-y-1"><Label htmlFor="a">À</Label><Input id="a" name="a" defaultValue={initial.a} placeholder="adresse@exemple.fr, autre@exemple.fr" required /></div>
          <div className="space-y-1"><Label htmlFor="cc">Cc</Label><Input id="cc" name="cc" defaultValue={initial.cc} /></div>
          <div className="space-y-1"><Label htmlFor="objet">Objet</Label><Input id="objet" name="objet" defaultValue={initial.objet} maxLength={300} required /></div>
          <div className="space-y-1">
            <Label htmlFor="message">Message</Label>
            <Textarea id="message" name="message" defaultValue={initial.message} rows={14} required autoFocus />
            <p className="text-xs text-muted-foreground">Texte simple : les liens deviennent cliquables et l&apos;email part avec l&apos;en-tête SHW3D (logo).</p>
          </div>
          <div className="space-y-1">
            <Label htmlFor="pieces">Pièces jointes (10 Mo au total)</Label>
            <Input id="pieces" name="pieces" type="file" multiple onChange={(e) => setTotal([...(e.target.files ?? [])].reduce((s, f) => s + f.size, 0))} />
            {total > 0 && <p className={`text-xs ${total > MAX_PIECES_OCTETS ? "text-rose-600" : "text-muted-foreground"}`}>Total : {tailleLisible(total)}{total > MAX_PIECES_OCTETS ? " : trop lourd" : ""}</p>}
          </div>
          {etat?.erreur && <p className="text-sm text-rose-600">{etat.erreur}</p>}
          <Button type="submit" disabled={enCours || total > MAX_PIECES_OCTETS || !localValide(local)}>{enCours ? "Envoi…" : "Envoyer"}</Button>
        </form>
      </CardContent>
    </Card>
  );
}
