import Link from "next/link";
import { notFound } from "next/navigation";
import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";
import { appUrl } from "@/lib/stripe";
import { carteDeLAtelier, etatPourRegles } from "@/lib/cartes-admin";
import { enCirculation, etatOffreLisible, MEMBRES_EQUIPE, peutSupprimer, puceDe, PUCES, regleReinitialisation, typeCarte, TYPES_CARTE } from "@/lib/cartes-gestion";
import { limiteReclamation } from "@/lib/cartes-nfc";
import { profilSchema } from "@/lib/contact";
import { statsCarte } from "@/lib/carte-stats";
import { CarteStatsVue } from "@/components/carte-stats-vue";
import { CarteContactForm } from "@/app/portal/carte-contact-form";
import { Badge, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui";
import { ActionForm } from "../action-form";
import {
  archiveAction, infosAction, nouveauCodeSecretAction, profilAction, prolongerOffreAction, rattacherAction, reinitialiserAction,
  remplacerAction, supprimerAction, suspensionAction,
} from "../actions";

export const dynamic = "force-dynamic";

const fr = (d: Date | null | undefined) => (d ? d.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" }) : "—");
const Confirmer = ({ texte }: { texte: string }) => (
  <label className="flex items-start gap-2 text-xs"><input type="checkbox" name="confirmer" className="mt-0.5" /> <span>{texte}</span></label>
);

/** Fiche d'une carte : destination ou profil, carte offerte, rattachement, réimpression / remplacement, suspension, archive, suppression. */
export default async function FicheCarte({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ nouvelle?: string; remplace?: string }> }) {
  const ctx = await requireBusiness();
  const { id } = await params;
  const sp = await searchParams;
  const l = await carteDeLAtelier(ctx.business.id, id);
  if (!l) notFound();
  const etat = await etatPourRegles(ctx.business.id, l);
  const [stats, commande, client, prospect, nbDemandes] = await Promise.all([
    statsCarte(l.id),
    l.bookingId ? db.booking.findUnique({ where: { id: l.bookingId }, select: { id: true, service: { select: { name: true } }, customer: { select: { fullName: true } } } }) : null,
    l.customerId ? db.customer.findUnique({ where: { id: l.customerId }, select: { fullName: true, email: true } }) : null,
    db.prospect.findFirst({ where: { businessId: ctx.business.id, carteCode: l.code }, select: { entreprise: true, nom: true, lotCourrier: { select: { id: true, nom: true, statut: true } } } }),
    db.contactDemande.count({ where: { shortLinkId: l.id } }),
  ]);
  const type = typeCarte(l);
  const lien = appUrl(`/r/${l.code}`);
  const sup = peutSupprimer(etat);
  const reinit = regleReinitialisation(etat);
  const circule = enCirculation(etat);
  const offerteVierge = !!l.codeReclamation && !l.customerId && !l.bookingId;
  const profil = profilSchema.safeParse(l.profil).data ?? profilSchema.parse({});
  const titulaire = commande?.customer.fullName ?? client?.fullName ?? null;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="space-y-1">
        <Link href="/dashboard/cartes#liste" className="text-sm text-muted-foreground underline">← Toutes les cartes</Link>
        <h1 className="flex flex-wrap items-center gap-2 text-2xl font-bold">
          <span className="font-mono">{l.code}</span>
          <Badge variant="secondary">{TYPES_CARTE[type]}</Badge>
          {l.suspendu && <Badge variant="destructive">suspendue</Badge>}
          {l.archive && <Badge variant="muted">archivée</Badge>}
        </h1>
        {l.libelle && <p className="text-lg">{l.libelle}</p>}
        <p className="text-sm text-muted-foreground">
          Créée le {fr(l.createdAt)}{l.lot ? ` · lot ${l.lot}` : ""}{titulaire ? ` · titulaire : ${titulaire}` : ""}
          {prospect ? ` · prévue pour ${prospect.entreprise || prospect.nom}` : ""} · {PUCES[puceDe(l)]}{l.puceEcritePar ? ` par ${l.puceEcritePar}` : ""}
        </p>
        {sp.nouvelle && <p className="text-sm text-emerald-600">Carte créée. Écrivez sa puce dans l&apos;Atelier NFC ou imprimez son QR.</p>}
        {sp.remplace && <p className="text-sm text-emerald-600">Carte de remplacement créée ; l&apos;ancienne ({sp.remplace}) est suspendue et archivée. Écrivez cette nouvelle puce.</p>}
      </div>

      <Card>
        <CardHeader><CardTitle>Raccourcis</CardTitle></CardHeader>
        <CardContent className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
          <a className="underline" href={`/r/${l.code}`} target="_blank" rel="noreferrer">Ouvrir la page publique</a>
          <a className="underline" href={`/r/${l.code}/qr`} download={`qr-${l.code}.svg`}>QR (SVG)</a>
          <a className="underline" href={`/r/${l.code}/qr?format=png`} download={`qr-${l.code}.png`}>QR (PNG)</a>
          <a className="underline" href={`/dashboard/cartes/selection?op=pdf&id=${l.id}`} target="_blank" rel="noreferrer">Étiquette à imprimer (PDF)</a>
          <a className="underline" href={`/dashboard/cartes/scans/${l.id}`}>Historique des scans (CSV)</a>
          {!l.archive && <a className="underline" href={`/dashboard/cartes?nfc=${l.code}#atelier`}>Ouvrir dans l&apos;Atelier NFC</a>}
          {commande && <a className="underline" href={`/dashboard/bookings/${commande.id}`}>Commande</a>}
          {prospect?.lotCourrier && <a className="underline" href={`/dashboard/postal/${prospect.lotCourrier.id}`}>Tournée {prospect.lotCourrier.nom}</a>}
          <p className="w-full break-all font-mono text-xs text-muted-foreground">{lien}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Nom et équipe</CardTitle></CardHeader>
        <CardContent>
          <ActionForm action={infosAction} hidden={{ id: l.id }} bouton="Enregistrer" className="flex flex-wrap items-end gap-2 text-sm">
            <label className="min-w-48 flex-1 space-y-1"><span className="block text-xs text-muted-foreground">Nom interne</span>
              <Input name="libelle" defaultValue={l.libelle ?? ""} maxLength={60} placeholder="ex. Démo Hugo" /></label>
            <label className="space-y-1"><span className="block text-xs text-muted-foreground">En main</span>
              <Select name="proprietaire" defaultValue={l.proprietaireInterne ?? ""} className="w-36">
                <option value="">Personne</option>{MEMBRES_EQUIPE.map((m) => <option key={m} value={m}>{m}</option>)}
              </Select></label>
          </ActionForm>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Ce qui s&apos;ouvre au scan</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          <p className="text-xs text-muted-foreground">
            Lien vers une page, ou carte de contact numérique. La puce et le QR contiennent seulement {lien} : changer ici ne demande ni réimpression ni réécriture.
            {offerteVierge && " Carte offerte pas encore réclamée : au scan, la personne voit d'abord l'invitation à la personnaliser."}
            {titulaire && " Cette carte appartient à un client : vos changements sont visibles tout de suite par ses contacts."}
          </p>
          <CarteContactForm id={l.id} code={l.code} mode={l.mode} url={l.url} action={profilAction} profil={profil} />
        </CardContent>
      </Card>

      {l.codeReclamation && (
        <Card>
          <CardHeader><CardTitle>Carte offerte</CardTitle></CardHeader>
          <CardContent className="space-y-4 text-sm">
            <p>État : <strong>{etatOffreLisible(l)}</strong> · à réclamer avant le {fr(limiteReclamation(l))}
              {offerteVierge && <> · code secret <span className="font-mono font-semibold">{l.codeReclamation}</span></>}
              {l.reclameeLe && <> · réclamée le {fr(l.reclameeLe)}</>}</p>
            {offerteVierge && (
              <div className="grid gap-4 sm:grid-cols-2">
                <ActionForm action={prolongerOffreAction} hidden={{ id: l.id }} bouton="Prolonger" className="flex flex-wrap items-end gap-2 text-sm">
                  <label className="space-y-1"><span className="block text-xs text-muted-foreground">Prolonger la validité de</span>
                    <Select name="mois" defaultValue="6" className="w-32">{[1, 3, 6, 12].map((m) => <option key={m} value={m}>{m} mois</option>)}</Select></label>
                </ActionForm>
                <ActionForm action={nouveauCodeSecretAction} hidden={{ id: l.id }} bouton="Nouveau code secret">
                  <Confirmer texte="Le code déjà imprimé avec la carte ne marchera plus." />
                </ActionForm>
              </div>
            )}
            <div className="rounded-md border p-3">
              <p className="mb-2 font-medium">Remettre la carte à blanc</p>
              {reinit.possible ? (
                <ActionForm action={reinitialiserAction} hidden={{ id: l.id }} bouton="Remettre à blanc" variante="destructive">
                  <p className="text-xs text-muted-foreground">Supprime le titulaire, son profil et les messages reçus, et crée un nouveau code secret. Le lien de la puce ne change pas.</p>
                  {reinit.confirmationRequise ? (
                    <label className="block space-y-1 text-xs">
                      <span className="text-destructive">Attention : cette carte a été réclamée{titulaire ? ` par ${titulaire}` : ""}. Sa carte de contact disparaîtra et elle ne la verra plus dans son espace. Tapez le code de la carte ({l.code}) pour confirmer.</span>
                      <Input name="confirmation" autoComplete="off" placeholder={l.code} className="max-w-48" />
                    </label>
                  ) : <Confirmer texte="Je confirme." />}
                </ActionForm>
              ) : <p className="text-xs text-muted-foreground">{reinit.raison}</p>}
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle>Commande et client</CardTitle></CardHeader>
        <CardContent className="grid gap-4 text-sm sm:grid-cols-2">
          <div className="space-y-2">
            <p>Commande : {commande ? <a className="underline" href={`/dashboard/bookings/${commande.id}`}>{commande.service.name} · {commande.customer.fullName}</a> : "aucune"}</p>
            {commande ? (
              <ActionForm action={rattacherAction} hidden={{ id: l.id, quoi: "detacher-commande" }} bouton="Détacher la commande">
                <Confirmer texte="Le client ne verra plus cette carte dans son espace." />
              </ActionForm>
            ) : (
              <ActionForm action={rattacherAction} hidden={{ id: l.id, quoi: "commande" }} bouton="Rattacher" className="flex flex-wrap items-end gap-2 text-sm">
                <Input name="commande" placeholder="Identifiant de la commande" className="max-w-64" aria-label="Identifiant de la commande" />
              </ActionForm>
            )}
          </div>
          <div className="space-y-2">
            <p>Client : {client ? `${client.fullName} (${client.email})` : "aucun"}</p>
            {client ? (
              <ActionForm action={rattacherAction} hidden={{ id: l.id, quoi: "detacher-client" }} bouton="Détacher le client">
                <Confirmer texte="La personne ne verra plus cette carte dans son espace." />
              </ActionForm>
            ) : (
              <ActionForm action={rattacherAction} hidden={{ id: l.id, quoi: "client" }} bouton="Rattacher" className="flex flex-wrap items-end gap-2 text-sm">
                <Input name="email" type="email" placeholder="Email du client" className="max-w-64" aria-label="Email du client" />
              </ActionForm>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Carte perdue ou cassée</CardTitle></CardHeader>
        <CardContent className="grid gap-4 text-sm sm:grid-cols-2">
          <div className="space-y-2">
            <p className="font-medium">Réimprimer avec le même lien</p>
            <p className="text-xs text-muted-foreground">La nouvelle carte remplace l&apos;ancienne sans rien changer : même QR, même puce à écrire. L&apos;ancienne continue de marcher.</p>
            <div className="flex flex-wrap gap-3 text-xs">
              <a className="underline" href={`/r/${l.code}/qr?format=png`} download={`qr-${l.code}.png`}>QR (PNG)</a>
              <a className="underline" href={`/r/${l.code}/qr`} download={`qr-${l.code}.svg`}>QR (SVG)</a>
              <a className="underline" href={`/dashboard/cartes/selection?op=pdf&id=${l.id}`} target="_blank" rel="noreferrer">Étiquette (PDF)</a>
              {!l.archive && <a className="underline" href={`/dashboard/cartes?nfc=${l.code}#atelier`}>Écrire la puce</a>}
            </div>
          </div>
          <ActionForm action={remplacerAction} hidden={{ id: l.id }} bouton="Créer une carte de remplacement">
            <p className="font-medium">Nouveau lien, l&apos;ancien coupé</p>
            <p className="text-xs text-muted-foreground">Nouveau code avec la même destination, le même profil, le même titulaire{l.stripeSubscriptionId ? " et l'abonnement" : ""}. L&apos;ancienne carte est suspendue et archivée : si quelqu&apos;un la trouve, elle n&apos;affiche plus rien.</p>
            <Confirmer texte="L'ancienne carte affichera « Carte désactivée »." />
          </ActionForm>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Scans</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {l.statsDesactivees ? <p className="text-sm text-muted-foreground">Statistiques détaillées coupées par le titulaire. Total : {l.clics} scan(s).</p>
            : <CarteStatsVue s={stats} total={l.clics} />}
          {nbDemandes > 0 && <p className="text-xs text-muted-foreground">{nbDemandes} demande(s) « Me recontacter » reçue(s).</p>}
        </CardContent>
      </Card>

      <Card className="border-destructive/40">
        <CardHeader><CardTitle>Suspendre, archiver, supprimer</CardTitle></CardHeader>
        <CardContent className="grid gap-4 text-sm sm:grid-cols-3">
          <ActionForm action={suspensionAction} hidden={{ id: l.id, suspendre: l.suspendu ? "0" : "1" }} bouton={l.suspendu ? "Réactiver" : "Suspendre"} variante={l.suspendu ? "outline" : "destructive"}>
            <p className="text-xs text-muted-foreground">{l.suspendu ? "La carte est suspendue : le scan affiche « Carte désactivée »." : "Le scan affichera « Carte désactivée » jusqu'à la réactivation."}</p>
            {!l.suspendu && circule && <Confirmer texte="Cette carte est peut-être déjà entre les mains de quelqu'un : je confirme." />}
          </ActionForm>
          <ActionForm action={archiveAction} hidden={{ id: l.id, archiver: l.archive ? "0" : "1" }} bouton={l.archive ? "Sortir des archives" : "Archiver"}>
            <p className="text-xs text-muted-foreground">{l.archive ? "Archivée : masquée des listes et de l'Atelier NFC." : "Masque la carte des listes et de l'Atelier NFC."}</p>
            {!l.archive && <label className="flex items-center gap-2 text-xs"><input type="checkbox" name="desactiver" /> Désactiver aussi le lien</label>}
          </ActionForm>
          {sup.ok ? (
            <ActionForm action={supprimerAction} hidden={{ id: l.id }} bouton="Supprimer définitivement" variante="destructive">
              <p className="text-xs text-muted-foreground">Carte jamais servie : elle peut être supprimée. C&apos;est définitif.</p>
              <Confirmer texte="Supprimer cette carte et son lien, définitivement." />
            </ActionForm>
          ) : (
            <div className="space-y-1">
              <p className="font-medium">Suppression impossible</p>
              <p className="text-xs text-muted-foreground">Parce que {sup.raisons.join(", ")}. Archivez-la plutôt.</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
