import Link from "next/link";
import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";
import { Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import { estFrequence, FREQUENCES, lignes, prochainRun } from "@/lib/collecte";
import { basculerRegle, supprimerRegle, creerReglesRecommandees } from "./actions";
import { FormulaireRegle, type ValeursRegle } from "./formulaire";
import { LancerMaintenant } from "./lancer";

export const dynamic = "force-dynamic";

const dateHeure = (d: Date) => d.toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Paris" });

export default async function Sources({ searchParams }: { searchParams: Promise<{ modifier?: string; historique?: string }> }) {
  const ctx = await requireBusiness();
  const f = await searchParams;
  const regles = await db.regleCollecte.findMany({ where: { businessId: ctx.business.id }, orderBy: { creeLe: "asc" } });
  const ids = regles.map((r) => r.id);
  const collectes = ids.length ? await db.prospect.findMany({ where: { regleId: { in: ids } }, select: { regleId: true, createdAt: true, email: true } }) : [];
  const debutMois = new Date(); debutMois.setDate(1); debutMois.setHours(0, 0, 0, 0);
  const enCours = f.modifier ? regles.find((r) => r.id === f.modifier) : undefined;
  const histo = f.historique && ids.includes(f.historique)
    ? await db.runCollecte.findMany({ where: { regleId: f.historique }, orderBy: { debut: "desc" }, take: 20 }) : [];
  const valeurs: ValeursRegle = enCours
    ? { id: enCours.id, nom: enCours.nom, metier: enCours.metier, tags: enCours.tags, zoneType: enCours.zoneType, villes: enCours.villes,
        centre: enCours.centre, rayonKm: enCours.rayonKm, frequence: enCours.frequence, enrichirEmails: enCours.enrichirEmails }
    : { nom: "", metier: "", tags: "", zoneType: "villes", villes: "", centre: "", rayonKm: 5, frequence: "hebdomadaire", enrichirEmails: true };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Sources automatiques</h1>
          <p className="text-sm text-muted-foreground">Des règles qui ajoutent d&apos;elles-mêmes les professionnels trouvés dans OpenStreetMap à votre liste de prospection.</p>
        </div>
        <div className="flex gap-2">
          <form action={creerReglesRecommandees}><Button size="sm" type="submit">Créer les règles recommandées</Button></form>
          <Link href="/dashboard/prospection"><Button variant="outline" size="sm">Retour à la prospection</Button></Link>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          {regles.length === 0 && (
            <Card><CardContent className="p-6 text-sm text-muted-foreground">Aucune règle. Créez-en une à droite : le métier, les filtres OSM et la zone suffisent.</CardContent></Card>
          )}
          {regles.map((r) => {
            const siens = collectes.filter((p) => p.regleId === r.id);
            const duMois = siens.filter((p) => p.createdAt >= debutMois).length;
            const avecEmail = siens.filter((p) => p.email.includes("@")).length;
            const prochain = prochainRun(r);
            const villes = lignes(r.villes);
            return (
              <Card key={r.id} className={r.active ? "" : "opacity-70"}>
                <CardContent className="space-y-2 p-4 text-sm">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold">{r.nom} {!r.active && <span className="ml-1 rounded bg-muted px-1.5 text-[11px] font-normal">en pause</span>}</p>
                      <p className="text-xs text-muted-foreground">
                        {r.metier} · {r.zoneType === "rayon" ? `${r.rayonKm ?? "?"} km autour de ${r.centre}` : `${villes.length} ville(s) : ${villes.slice(0, 6).join(", ")}${villes.length > 6 ? "…" : ""}`}
                        {" · "}{estFrequence(r.frequence) ? FREQUENCES[r.frequence].nom : r.frequence}
                      </p>
                      <p className="text-xs text-muted-foreground">Filtres : {lignes(r.tags).join(", ")}</p>
                    </div>
                    <div className="text-right text-xs">
                      <p><b>{duMois}</b> ce mois · <b>{siens.length}</b> au total</p>
                      <p>{siens.length ? Math.round((avecEmail * 100) / siens.length) : 0} % avec email</p>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {r.zoneType !== "rayon" && villes.length > 1 && (
                      <>{r.prochaineVille > 0 || r.essaisVille > 0
                        ? <b>Cycle en cours : ville {Math.min(r.prochaineVille, villes.length - 1) + 1}/{villes.length} ({villes[Math.min(r.prochaineVille, villes.length - 1)]}){r.essaisVille > 0 ? `, ${r.essaisVille} essai(s) en échec` : ""}{r.echecsCycle > 0 ? `, ${r.echecsCycle} ville(s) sautée(s)` : ""}</b>
                        : `Une ville par passage horaire (${villes.length} passages par cycle)`}{" · "}</>
                    )}
                    {r.dernierRun ? `Dernier cycle complet : ${dateHeure(r.dernierRun)}` : "Jamais lancée"}
                    {prochain ? ` · prochaine : ${prochain <= new Date() ? "au prochain passage horaire" : `vers le ${dateHeure(prochain)}`}` : ""}
                  </p>
                  {r.derniereErreur && <p className="text-xs text-destructive">Dernière erreur : {r.derniereErreur}</p>}
                  <div className="flex flex-wrap items-start gap-2 pt-1">
                    <Link href={`/dashboard/prospection/sources?modifier=${r.id}`}><Button size="sm" variant="outline" className="h-8 text-xs">Modifier</Button></Link>
                    <form action={basculerRegle}><input type="hidden" name="id" value={r.id} />
                      <Button size="sm" variant="outline" className="h-8 text-xs">{r.active ? "Mettre en pause" : "Activer"}</Button></form>
                    <LancerMaintenant id={r.id} />
                    <Link href={`/dashboard/prospection/sources?historique=${r.id}`}><Button size="sm" variant="ghost" className="h-8 text-xs">Historique</Button></Link>
                    <form action={supprimerRegle}><input type="hidden" name="id" value={r.id} />
                      <Button size="sm" variant="ghost" className="h-8 text-xs text-destructive">Supprimer (les prospects restent)</Button></form>
                  </div>
                  {f.historique === r.id && (
                    <div className="mt-2 rounded-md border">
                      {histo.length === 0 && <p className="p-3 text-xs text-muted-foreground">Aucune collecte pour l&apos;instant.</p>}
                      {histo.length > 0 && (
                        <table className="w-full text-xs">
                          <thead className="text-muted-foreground"><tr className="text-left"><th className="p-2">Début</th><th>Ville</th><th>Durée</th><th>Ajouts</th><th>Mises à jour</th><th>Archivés</th><th>Emails</th><th>Erreur</th></tr></thead>
                          <tbody className="divide-y">
                            {histo.map((h) => (
                              <tr key={h.id}>
                                <td className="p-2">{dateHeure(h.debut)}</td>
                                <td>{h.ville ?? "toutes (ancien format)"}</td>
                                <td>{h.fin ? `${Math.max(1, Math.round((h.fin.getTime() - h.debut.getTime()) / 1000))} s` : "en cours"}</td>
                                <td>{h.ajouts}</td><td>{h.majs}</td><td>{h.archives}</td><td>{h.emails}</td>
                                <td className="max-w-[220px] truncate text-destructive" title={h.erreur ?? ""}>{h.erreur ?? ""}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-base">{enCours ? `Modifier « ${enCours.nom} »` : "Nouvelle règle"}</CardTitle></CardHeader>
            <CardContent>
              <FormulaireRegle key={enCours?.id ?? "nouvelle"} v={valeurs} />
              {enCours && <Link href="/dashboard/prospection/sources" className="mt-2 block text-center text-xs underline">Annuler</Link>}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-base">Cadre</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-xs text-muted-foreground">
              <p>Données issues d&apos;OpenStreetMap (© contributeurs OpenStreetMap, licence ODbL) ; l&apos;attribution est conservée dans la source de chaque prospect.</p>
              <p>Prospection entre professionnels : seules des données d&apos;entreprise sont collectées (nom commercial, adresse, téléphone, email et site publiés), jamais de nom de personne.</p>
              <p>Les emails ne sont cherchés que sur le site de l&apos;entreprise, si son fichier robots.txt l&apos;autorise.</p>
              <p>Opposition respectée : un prospect « Ne plus contacter » n&apos;est jamais réimporté ni mis à jour pour être recontacté. Les prospects disparus d&apos;OSM sont archivés, jamais supprimés.</p>
              <p>Chaque passage horaire traite une seule ville d&apos;une règle due (les cycles en cours d&apos;abord) ; une ville en échec est retentée jusqu&apos;à 3 fois puis sautée. L&apos;archivage n&apos;a lieu qu&apos;après un cycle complet sans ville sautée.</p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
