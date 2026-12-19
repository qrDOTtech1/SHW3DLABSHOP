import { Button, Card, CardContent } from "@/components/ui";
import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";
import { autoriserPoste, retirerPoste } from "./actions";

export const dynamic = "force-dynamic";
const quand = (d: Date) => d.toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Paris" });

export default async function Ateliers({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  await requireBusiness();
  const { code } = await searchParams;
  const postes = await db.atelierPoste.findMany({ orderBy: { creeLe: "desc" } });
  const limite = Date.now() - 15 * 60_000, attente = postes.filter((p) => !p.autoriseLe && p.creeLe.getTime() > limite), relies = postes.filter((p) => p.autoriseLe);
  attente.sort((a, b) => Number(b.code === code) - Number(a.code === code));
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold">Ateliers</h1>
        <p className="text-sm text-muted-foreground">Les postes 3DLAB reliés à la boutique. Ils reçoivent les commandes et calculent les aperçus des clients.</p>
      </div>
      {attente.map((p) => (
        <Card key={p.id} className={p.code === code ? "border-primary" : ""}><CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
          <div>
            <p className="font-semibold">« {p.nom} » demande à se connecter</p>
            <p className="mt-1 font-mono text-2xl font-black tracking-widest">{p.code}</p>
            <p className="mt-1 text-sm text-muted-foreground">Autorisez seulement si 3DLAB affiche ce même code.</p>
          </div>
          <div className="flex gap-2">
            <form action={autoriserPoste}><input type="hidden" name="id" value={p.id} /><Button>Autoriser</Button></form>
            <form action={retirerPoste}><input type="hidden" name="id" value={p.id} /><Button variant="outline">Refuser</Button></form>
          </div>
        </CardContent></Card>
      ))}
      {code && !attente.some((p) => p.code === code) && <p className="text-sm">{relies.some((p) => p.code === code) ? "Ce poste est relié. Vous pouvez revenir à 3DLAB." : "Cette demande a expiré. Recommencez depuis 3DLAB."}</p>}
      <Card><CardContent className="divide-y p-4">
        {relies.length === 0 && <p className="text-sm text-muted-foreground">Aucun poste relié. Dans 3DLAB : Boutique, Connexion, « Connecter ce poste ».</p>}
        {relies.map((p) => (
          <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
            <p><b>{p.nom}</b><span className="block text-muted-foreground">Relié le {quand(p.autoriseLe!)}{p.vuLe ? `, vu le ${quand(p.vuLe)}` : ", pas encore vu"}</span></p>
            <form action={retirerPoste}><input type="hidden" name="id" value={p.id} /><Button variant="outline" size="sm">Retirer</Button></form>
          </div>
        ))}
      </CardContent></Card>
    </div>
  );
}
