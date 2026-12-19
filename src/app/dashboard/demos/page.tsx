import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";
import { EXPEDITEUR } from "@/lib/campagne";
import { Badge, Button, Card, CardContent, Select } from "@/components/ui";
import { STATUTS_DEMO, VALIDATIONS_MANUELLES, type StatutDemo } from "@/lib/demo-site/envoi";
import { etapeLisible, etatEnvois, NB_ETAPES } from "@/lib/demo-site/serveur";
import { CONTENUS } from "@/lib/demo-site/metiers";
import { basculerRecherche, ecarterDemo, noterRefus, noterReponse, reprendreEnvois, signalerRebond, validerDemo } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sites démo" };

const PAR_PAGE = 50;
const jour = (d: Date | null) => (d ? d.toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Paris" }) : null);
const COULEUR: Record<StatutDemo, string> = { trouve: "warning", pret: "secondary", envoye: "default", vu: "default", interesse: "success", retire: "destructive", expire: "muted", ecarte: "muted" };

function Action({ id, action, children, rouge }: { id: string; action: (fd: FormData) => Promise<void>; children: React.ReactNode; rouge?: boolean }) {
  return <form action={action}><input type="hidden" name="id" value={id} /><Button size="sm" variant="outline" className={rouge ? "text-destructive" : ""}>{children}</Button></form>;
}

export default async function Demos({ searchParams }: { searchParams: Promise<{ statut?: string; metier?: string; page?: string }> }) {
  const ctx = await requireBusiness(), businessId = ctx.business.id;
  const f = await searchParams;
  const statut = f.statut && f.statut in STATUTS_DEMO ? (f.statut as StatutDemo) : undefined;
  const metier = f.metier && f.metier in CONTENUS ? f.metier : undefined;
  const page = Math.max(1, Math.floor(Number(f.page)) || 1);
  // « Vu » est daté à l'ouverture, le statut suit au passage horaire : le filtre regarde donc la date
  const where: Prisma.DemoSiteWhereInput = { businessId, ...(metier ? { metier } : {}),
    ...(statut === "vu" ? { statut: { in: ["envoye", "vu"] }, vuLe: { not: null } } : statut === "envoye" ? { statut: "envoye", vuLe: null } : statut ? { statut } : {}) };
  const [etat, examinees, sites, cibles, envoyes, vus, interesses, refus, valides, total, demos] = await Promise.all([
    etatEnvois(businessId),
    db.demoExamen.count({ where: { businessId } }),
    db.demoExamen.count({ where: { businessId, resultat: { notIn: ["sans_site", "erreur"] } } }),
    db.demoSite.count({ where: { businessId } }),
    db.demoSite.count({ where: { businessId, envoyeLe: { not: null } } }),
    db.demoSite.count({ where: { businessId, vuLe: { not: null } } }),
    db.demoSite.count({ where: { businessId, statut: "interesse" } }),
    db.demoSite.count({ where: { businessId, statut: "retire" } }),
    db.demoSite.count({ where: { businessId, valideManuel: true } }),
    db.demoSite.count({ where }),
    db.demoSite.findMany({ where, orderBy: [{ creeLe: "desc" }], skip: (page - 1) * PAR_PAGE, take: PAR_PAGE }),
  ]);
  const { reglages: g, config, sante } = etat, ici = etapeLisible(g.etape);
  const lien = (p: number) => `/dashboard/demos?${new URLSearchParams({ ...(statut ? { statut } : {}), ...(metier ? { metier } : {}), page: String(p) })}`;
  const compteurs: [string, number][] = [["Examinées", examinees], ["Sites trouvés", sites], ["Cibles", cibles], ["Envoyés", envoyes], ["Vus", vus], ["Intéressés", interesses], ["Refus", refus]];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold">Sites démo</h1>
        <p className="text-sm text-muted-foreground">Des artisans et petites entreprises dont le site a un défaut vérifiable reçoivent une page de démonstration privée.</p>
      </div>

      {!config.pret && (
        <Card className="border-amber-500"><CardContent className="space-y-2 p-4 text-sm">
          <p className="font-semibold">Envoi coupé : aucun email ne part.</p>
          <p>À régler dans les variables du serveur :</p>
          <ul className="list-disc pl-5">{config.manque.map((m) => <li key={m}><code>{m}</code></li>)}</ul>
        </CardContent></Card>
      )}
      {g.arretLe && (
        <Card className="border-red-500"><CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
          <div><p className="font-semibold">Envois arrêtés automatiquement le {jour(g.arretLe)}</p><p>{g.arretMotif}</p></div>
          <form action={reprendreEnvois}><Button size="sm">Reprendre les envois</Button></form>
        </CardContent></Card>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {compteurs.map(([t, n]) => <Card key={t}><CardContent className="p-3"><p className="text-xs text-muted-foreground">{t}</p><p className="text-2xl font-bold tabular-nums">{n.toLocaleString("fr-FR")}</p></CardContent></Card>)}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card><CardContent className="space-y-2 p-4 text-sm">
          <div className="flex items-center justify-between gap-3">
            <p className="font-semibold">Recherche automatique : {g.actif ? "active" : "coupée"}</p>
            <form action={basculerRecherche}><Button size="sm" variant={g.actif ? "outline" : "default"}>{g.actif ? "Couper" : "Activer"}</Button></form>
          </div>
          <p className="text-muted-foreground">Prochaine étape : {ici.ville}, {CONTENUS[ici.metier].nom.toLowerCase()}, page {g.page} ({(g.etape + 1).toLocaleString("fr-FR")} sur {NB_ETAPES.toLocaleString("fr-FR")}). Environ une minute tous les quarts d&apos;heure, pause au-delà de 80 démos en attente.</p>
          {g.dernierPassage && <p className="text-muted-foreground">Dernier passage : {jour(g.dernierPassage)}</p>}
          {g.erreur && <p className="text-destructive">{g.erreur}</p>}
        </CardContent></Card>
        <Card><CardContent className="space-y-2 p-4 text-sm">
          <p className="font-semibold">Envois : {!config.pret ? "coupés" : etat.blocages.length ? "en pause" : "actifs"}</p>
          <p className="text-muted-foreground">{etat.envoyesJour} sur {config.limite} aujourd&apos;hui, du lundi au {config.samedi ? "samedi" : "vendredi"}, 9 h à 18 h. {sante.incidents} échec(s) ou refus sur les {sante.total} derniers envois (arrêt au-delà de 5 %).</p>
          {config.pret && etat.blocages.map((b) => <p key={b} className="text-muted-foreground">{b}</p>)}
          <p className="text-muted-foreground">Même adresse que la prospection des cartes : {EXPEDITEUR()} (par {config.canal}).</p>
          <p className="text-muted-foreground">{valides < VALIDATIONS_MANUELLES ? `${valides} validation(s) à la main sur ${VALIDATIONS_MANUELLES} : ensuite, elle devient automatique.` : "La validation est automatique."}</p>
          {g.erreurEnvoi && <p className="text-destructive">{g.erreurEnvoi}</p>}
        </CardContent></Card>
      </div>

      <form className="flex flex-wrap items-end gap-2">
        <label className="text-xs">Statut<Select name="statut" defaultValue={statut ?? ""} className="w-44"><option value="">Tous</option>{Object.entries(STATUTS_DEMO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></label>
        <label className="text-xs">Métier<Select name="metier" defaultValue={metier ?? ""} className="w-52"><option value="">Tous</option>{Object.entries(CONTENUS).map(([k, v]) => <option key={k} value={k}>{v.nom}</option>)}</Select></label>
        <Button variant="outline">Filtrer</Button>
        <p className="ml-auto text-sm text-muted-foreground">{total.toLocaleString("fr-FR")} démo(s)</p>
      </form>

      <div className="space-y-3">
        {!demos.length && <Card><CardContent className="p-6 text-sm text-muted-foreground">Aucune démo. {g.actif ? "La recherche avance à chaque passage horaire." : "Activez la recherche pour commencer."}</CardContent></Card>}
        {demos.map((d) => {
          const s = (d.statut === "envoye" && d.vuLe ? "vu" : d.statut) as StatutDemo, efface = !d.nom, envoye = d.statut === "envoye" || d.statut === "vu";
          return (
            <Card key={d.id}><CardContent className="space-y-2 p-4 text-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{efface ? `SIREN ${d.siren}` : d.nom} <Badge variant={COULEUR[s]} className="ml-1">{STATUTS_DEMO[s]}</Badge></p>
                  {efface ? <p className="text-muted-foreground">Données effacées</p> : (
                    <p className="text-muted-foreground">{CONTENUS[d.metier]?.nom}, {d.ville} {d.codePostal}{d.telephone && `, ${d.telephone}`}, {d.email}</p>
                  )}
                </div>
                <p className="text-right text-xs text-muted-foreground">
                  {[["Trouvé", d.creeLe], ["Envoyé", d.envoyeLe], ["Relancé", d.relanceLe], ["Vu", d.vuLe], ["Réponse", d.reponseLe], ...(d.envoyeLe ? [["Expire", d.expireLe]] : [])]
                    .filter((x): x is [string, Date] => x[1] instanceof Date).map(([t, x]) => <span key={t} className="block">{t} : {jour(x)}</span>)}
                </p>
              </div>
              {!efface && <p>{d.defauts.join(", ")}. <a href={d.siteActuel} target="_blank" rel="noopener noreferrer nofollow" className="underline">Site actuel</a> confirmé par {d.preuve === "siren" ? "le SIREN" : "le nom et la commune"}. <a href={d.emailPage} target="_blank" rel="noopener noreferrer nofollow" className="underline">Page de l&apos;email</a></p>}
              {d.mesures.length > 0 && <p className="text-muted-foreground">Visite : {[d.mesures.includes("3d") ? "vue en 3D" : d.mesures.includes("2d") ? "vue en 2D" : "", d.mesures.includes("fin") ? "animation regardée jusqu'au bout" : d.mesures.includes("passe") ? "animation passée" : ""].filter(Boolean).join(", ")}</p>}
              {d.motif && <p className="text-muted-foreground">{d.motif}</p>}
              {d.message && <p className="whitespace-pre-wrap rounded border p-2">{d.message}</p>}
              {d.rappel && <p>À rappeler au <b>{d.rappel}</b></p>}
              {!efface && (
                <div className="flex flex-wrap gap-2">
                  <a href={`/dashboard/demos/${d.id}/apercu`} target="_blank" rel="noreferrer"><Button size="sm" variant="outline">Aperçu</Button></a>
                  <a href={`/dashboard/demos/${d.id}/apercu?voir=email`} target="_blank" rel="noreferrer"><Button size="sm" variant="outline">Email</Button></a>
                  <a href={`/dashboard/demos/${d.id}/apercu?voir=relance`} target="_blank" rel="noreferrer"><Button size="sm" variant="outline">Relance</Button></a>
                  {d.statut === "trouve" && <form action={validerDemo}><input type="hidden" name="id" value={d.id} /><Button size="sm">Valider</Button></form>}
                  {envoye && !d.reponseLe && <Action id={d.id} action={noterReponse}>A répondu</Action>}
                  {envoye && <Action id={d.id} action={signalerRebond}>Email rejeté</Action>}
                  {(envoye || d.statut === "interesse") && <Action id={d.id} action={noterRefus} rouge>Refus, ne plus écrire</Action>}
                  {!["ecarte", "retire", "expire"].includes(d.statut) && <Action id={d.id} action={ecarterDemo} rouge>Écarter</Action>}
                </div>
              )}
            </CardContent></Card>
          );
        })}
      </div>
      {total > PAR_PAGE && (
        <div className="flex items-center justify-center gap-3 text-sm">
          {page > 1 && <Link href={lien(page - 1)} className="underline">Précédent</Link>}
          <span>Page {page} sur {Math.ceil(total / PAR_PAGE)}</span>
          {page * PAR_PAGE < total && <Link href={lien(page + 1)} className="underline">Suivant</Link>}
        </div>
      )}
    </div>
  );
}
