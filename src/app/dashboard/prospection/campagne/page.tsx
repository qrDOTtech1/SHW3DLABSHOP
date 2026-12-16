import Link from "next/link";
import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Label, Textarea } from "@/components/ui";
import { BALISES, envoyesAujourdhui, LIMITE_JOUR, sante, smtpPret } from "@/lib/campagne";
import { enregistrerModele, supprimerModele } from "./actions";
import { Lancer } from "./lancer";

export const dynamic = "force-dynamic";

export default async function Campagne() {
  const ctx = await requireBusiness();
  const [modeles, envoyes, prospects, s30] = await Promise.all([
    db.modeleEmail.findMany({ where: { businessId: ctx.business.id }, orderBy: { cle: "asc" } }),
    envoyesAujourdhui(ctx.business.id),
    db.prospect.findMany({ where: { businessId: ctx.business.id, statut: "a_contacter", archive: false, envois: 0, email: { contains: "@" } }, select: { metier: true, ville: true } }),
    sante(ctx.business.id),
  ]);
  const pret = smtpPret(), reste = Math.max(0, LIMITE_JOUR - envoyes);
  return (
    <div className="space-y-6">
      <Link href="/dashboard/prospection" className="text-sm text-muted-foreground hover:underline">← Prospection</Link>
      <div className="flex justify-end"><a href="/dashboard/prospection/campagne/export"><Button variant="outline" size="sm">Exporter (CSV)</Button></a></div>
      <div>
        <h1 className="text-xl font-bold">Campagnes email</h1>
        <p className="text-sm text-muted-foreground">
          Les emails partent de votre boîte dédiée, {LIMITE_JOUR} par jour au maximum, chacun avec son lien de désinscription.
          Une réponse arrive dans votre boîte : passez alors le prospect en « Intéressé ».
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Boîte d&apos;envoi</p>
          <p className={`font-semibold ${pret ? "text-emerald-600" : "text-destructive"}`}>{pret ? "Configurée" : "Non configurée"}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Envoyés aujourd&apos;hui</p><p className="font-semibold">{envoyes} / {LIMITE_JOUR}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Prospects prêts (à contacter, avec email)</p><p className="font-semibold">{prospects.length}</p></CardContent></Card>
      </div>
      <Card className={s30.alerte ? "border-destructive" : ""}>
        <CardContent className="p-4 text-sm">
          <p className="font-semibold">Santé des envois (30 jours)</p>
          <p className="text-muted-foreground">
            {s30.envois} envoyés · {s30.desinscrits} désinscriptions ({s30.tauxDesinscription.toFixed(1)} %) · {s30.echecs} échecs d&apos;envoi ({s30.tauxEchec.toFixed(1)} %)
          </p>
          {s30.alerte
            ? <p className="mt-1 font-medium text-destructive">Plus de 5 % de désinscriptions ou d&apos;échecs : arrêtez les envois et revoyez le modèle et la liste avant de reprendre.</p>
            : <p className="mt-1 text-xs text-muted-foreground">Au-delà de 5 % de désinscriptions ou d&apos;échecs, une alerte s&apos;affiche ici. Les emails revenus en erreur arrivent aussi dans votre boîte : un prospect à l&apos;adresse invalide se passe en « Perdu ».</p>}
        </CardContent>
      </Card>
      {!pret && (
        <p className="rounded-md border border-destructive/40 p-3 text-sm">
          À ajouter dans les variables Railway : <code>PROSPECTION_SMTP_URL</code> (ex. <code>smtps://steven%40shw3d.pro:motdepasse@smtp.fournisseur.fr:465</code>)
          et <code>PROSPECTION_FROM</code> (ex. <code>Steven &lt;steven@shw3d.pro&gt;</code>). Pas Resend : il reste réservé aux emails des commandes.
        </p>
      )}
      <Card>
        <CardHeader><CardTitle className="text-base">Envoyer une campagne</CardTitle></CardHeader>
        <CardContent>
          <Lancer modeles={modeles.map((m) => m.cle)} pret={pret} reste={reste}
            metiers={[...new Set(prospects.map((p) => p.metier).filter(Boolean))].sort()} villes={[...new Set(prospects.map((p) => p.ville).filter(Boolean))].sort()} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-base">Modèles</CardTitle></CardHeader>
        <CardContent className="space-y-6">
          <p className="text-xs text-muted-foreground">Balises : {BALISES.map((b) => `{{${b}}}`).join(" ")}. Le lien de désinscription est obligatoire.</p>
          <p className="text-xs text-muted-foreground">
            Modèle spécial <b>suivi_livraison</b> : envoyé automatiquement, une seule fois, à chaque client payant 7 jours après que sa commande passe en
            « terminée » (par les emails du site, pas par la boîte de prospection). Balises : {"{{entreprise}} {{prenom}} {{code_parrainage}} {{lien_parrainage}} {{lien_desinscription}}"}.
          </p>
          {[...modeles, { id: "nouveau", cle: "", objet: "", corps: "" }].map((m) => (
            <form key={m.id} action={enregistrerModele} className="space-y-2 rounded-md border p-3">
              <div className="grid gap-2 sm:grid-cols-[160px_1fr]">
                <div className="space-y-1"><Label className="text-xs">Nom du modèle</Label><Input name="cle" defaultValue={m.cle} placeholder="coiffeur" /></div>
                <div className="space-y-1"><Label className="text-xs">Objet</Label><Input name="objet" defaultValue={m.objet} /></div>
              </div>
              <Textarea name="corps" rows={9} defaultValue={m.corps} placeholder={"Bonjour,\n\n…\n\nSteven\n\nPour ne plus recevoir nos emails : {{lien_desinscription}}"} />
              <div className="flex gap-2">
                <Button size="sm">{m.id === "nouveau" ? "Ajouter le modèle" : "Enregistrer"}</Button>
                {m.id !== "nouveau" && <Button size="sm" variant="ghost" formAction={supprimerModele}>Supprimer</Button>}
              </div>
            </form>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
