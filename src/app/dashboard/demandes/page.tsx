import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";
import { Button, Card, CardContent } from "@/components/ui";
import { SUJETS } from "@/lib/vitrine/demande";
import { basculerTraitee } from "./actions";

export const dynamic = "force-dynamic";

export default async function Demandes() {
  await requireBusiness();
  const ds = await db.demande.findMany({ orderBy: [{ traiteeLe: { sort: "asc", nulls: "first" } }, { createdAt: "desc" }], take: 200, include: { fichiers: { select: { id: true, nom: true } } } });
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Demandes</h1>
        <p className="text-sm text-muted-foreground">Envoyées depuis le formulaire du site. Une copie arrive dans Emails (contact@shw3d.pro). Effacées après 12 mois.</p>
      </div>
      {ds.length === 0 && <p className="text-sm text-muted-foreground">Aucune demande pour l&apos;instant.</p>}
      {ds.map((d) => (
        <Card key={d.id} id={d.id} className={d.traiteeLe ? "opacity-60" : ""}>
          <CardContent className="space-y-2 p-4 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs">{SUJETS[d.sujet as keyof typeof SUJETS] ?? d.sujet}</span>
              <b>{d.nom}</b>
              <a className="underline" href={`mailto:${d.email}`}>{d.email}</a>
              {d.tel && <a className="underline" href={`tel:${d.tel.replace(/[^+\d]/g, "")}`}>{d.tel}</a>}
              <span className="ml-auto text-xs text-muted-foreground">{d.createdAt.toLocaleString("fr-FR", { timeZone: "Europe/Paris" })}</span>
            </div>
            <p className="whitespace-pre-wrap">{d.message}</p>
            {d.fichiers.length > 0 && <p className="flex flex-wrap gap-3 text-xs">{d.fichiers.map((f) => <a key={f.id} className="underline" href={`/api/demande/fichier/${f.id}`}>{f.nom}</a>)}</p>}
            <form action={basculerTraitee}><input type="hidden" name="id" value={d.id} /><Button size="sm" variant="outline">{d.traiteeLe ? "Remettre à traiter" : "Marquer comme traitée"}</Button></form>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
