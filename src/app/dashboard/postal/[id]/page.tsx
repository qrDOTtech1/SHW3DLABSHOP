import Link from "next/link";
import { notFound } from "next/navigation";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Label } from "@/components/ui";
import { formatEuros } from "@/lib/utils";
import { etapes, geocoder, liensGoogleMaps, MODES, RESPONSABLES, STATUTS_LOT, type Mode, type StatutLot } from "@/lib/postal";
import { STATUTS, type Statut } from "@/lib/prospection";
import { statsLot } from "@/lib/postal-serveur";
import { chargerLot } from "@/lib/postal-fichiers";
import { calculerItineraire, changerStatutLot, marquerDistribue, marquerImprime, modifierLot, recupererLogos, relocaliser } from "../actions";
import { CarteDynamique } from "../carte-dynamique";
import { compterResultats } from "@/lib/tournee";

export const dynamic = "force-dynamic";

const TELECHARGEMENTS = [
  ["etiquettes.pdf", "Étiquettes 80 x 50 mm"], ["mots.pdf", "Mots A6 (4 par A4)"], ["gabarit-fentes.pdf", "Gabarit des fentes"],
  ["cartes.csv", "Cartes (CSV)"], ["prospects.csv", "Prospects (CSV)"], ["itineraire.pdf", "Feuille de tournée (PDF)"], ["itineraire.gpx", "Itinéraire GPX"],
] as const;

export default async function LotPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const l = await chargerLot(id);
  if (!l) notFound();
  const { lot, prospects, cartes } = l;
  const s = await statsLot(lot);
  const mode = (lot.modeTournee && lot.modeTournee in MODES ? lot.modeTournee : "pied") as Mode;
  const loc = prospects.filter((p) => p.lat != null && p.lon != null);
  const sansCoord = prospects.filter((p) => p.lat == null || p.lon == null);
  const departGeo = await geocoder(lot.depart);
  const depart = departGeo ?? (loc[0] ? { lat: loc[0].lat!, lon: loc[0].lon! } : null);
  const pts = loc.map((p) => ({ lat: p.lat!, lon: p.lon! }));
  const et = depart ? etapes(depart, pts, mode) : [];
  const cumul = new Map(loc.map((p, i) => [p.id, et[i]]));
  const fin = et[et.length - 1];
  const liens = depart ? liensGoogleMaps(depart, pts, mode) : [];
  const couleur = (p: (typeof prospects)[number]) => (p.statut === "stop" ? "#dc2626" : p.distribueLe ? "#16a34a" : "#2563eb");
  const points = loc.map((p) => ({ lat: p.lat!, lon: p.lon!, titre: p.entreprise || p.nom, adresse: `${p.adresse}, ${p.codePostal} ${p.ville}`,
    couleur: couleur(p), numero: prospects.indexOf(p) + 1, href: `/dashboard/prospection/${p.id}` }));
  const avecSite = prospects.filter((p) => p.site).length, avecLogo = prospects.filter((p) => p.logoData).length;
  const fige = lot.statut === "clos";
  const tr = compterResultats(prospects.map((p) => p.tourneeResultat));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/dashboard/postal" className="text-xs text-muted-foreground hover:underline">← Postal</Link>
          <h1 className="text-xl font-bold">{lot.nom}</h1>
          <p className="text-sm text-muted-foreground">
            {lot.responsable} · {STATUTS_LOT[lot.statut as StatutLot] ?? lot.statut} · créé le {lot.creeLe.toLocaleDateString("fr-FR")}
            {lot.imprimeLe ? ` · imprimé le ${lot.imprimeLe.toLocaleDateString("fr-FR")}` : ""}
            {lot.distribueLe ? ` · distribué le ${lot.distribueLe.toLocaleDateString("fr-FR")}` : ""}
            {lot.closLe ? ` · clos le ${lot.closLe.toLocaleDateString("fr-FR")}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/dashboard/cartes?lot=${encodeURIComponent(lot.lotCartes)}`}><Button size="sm" variant="outline">Écrire les puces de cette tournée</Button></Link>
          <Link href={`/dashboard/postal/nouveau?dupliquer=${lot.id}`}><Button size="sm" variant="outline">Dupliquer la tournée</Button></Link>
          {!fige && <>
            <form action={marquerImprime}><input type="hidden" name="id" value={lot.id} /><Button size="sm" variant="outline">Marquer imprimé</Button></form>
            <form action={marquerDistribue}><input type="hidden" name="id" value={lot.id} /><Button size="sm">Marquer distribué (tout)</Button></form>
            {lot.statut === "distribue" && <form action={changerStatutLot}><input type="hidden" name="id" value={lot.id} /><input type="hidden" name="statut" value="relance" /><Button size="sm" variant="outline">Marquer relancé</Button></form>}
            <form action={changerStatutLot}><input type="hidden" name="id" value={lot.id} /><input type="hidden" name="statut" value="clos" /><Button size="sm" variant="ghost">Clore</Button></form>
          </>}
        </div>
      </div>

      {!fige && prospects.length > 0 && (
        <Link href={`/dashboard/postal/${lot.id}/tournee`} className="flex min-h-14 items-center justify-center rounded-lg bg-primary px-6 text-lg font-semibold text-primary-foreground hover:opacity-90">
          Démarrer la tournée
        </Link>
      )}

      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[["Commerces", `${s.prospects} (${s.distribues} distribués)`], ["Cartes réclamées", String(s.cartesReclamees)], ["Désinscriptions", String(s.desinscrits)],
          ["Commandes", String(s.commandes)], ["CA attribué", formatEuros(s.caCents)], ["ROI", s.roiCents == null ? "coût non saisi" : formatEuros(s.roiCents)],
          ["Remis en main propre", String(tr.remis)], ["Boîte aux lettres", String(tr.bal)], ["Absents à repasser", String(tr.absent)],
          ["Refus", String(tr.refus)], ["Adresses introuvables", String(tr.introuvable)]].map(([t, v]) => (
          <Card key={t}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{t}</p><p className="text-lg font-bold">{v}</p></CardContent></Card>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        Commandes attribuées : clients dont l&apos;email est celui d&apos;un commerce du lot, ou qui ont réclamé une carte du lot, commandes passées depuis la création du lot (paiements réussis).
        {s.parrainageCents ? ` Crédits de parrainage gagnés par ces clients : ${formatEuros(s.parrainageCents)}.` : ""}
      </p>

      <Card>
        <CardHeader><CardTitle className="text-base">Téléchargements</CardTitle></CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <a href={`/dashboard/postal/${lot.id}/tout.zip`}><Button size="sm">Tout télécharger (ZIP)</Button></a>
          {TELECHARGEMENTS.map(([f, t]) => <a key={f} href={`/dashboard/postal/${lot.id}/${f}`}><Button size="sm" variant="outline">{t}</Button></a>)}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-3">
          <CarteDynamique depart={depart} points={points} mode={mode} />
          <p className="text-xs text-muted-foreground">
            Bleu : à distribuer · vert : distribué · rouge : ne plus contacter.
            {fin ? ` Trajet ${MODES[mode].nom.toLowerCase()} : ${fin.cumulKm.toFixed(1).replace(".", ",")} km, environ ${Math.round(fin.cumulMin)} min (estimation : vol d'oiseau x 1,3, sans les arrêts).` : ""}
            {lot.depart && !departGeo ? " Adresse de départ introuvable : le trajet part du premier commerce." : ""}
          </p>
          {sansCoord.length > 0 && (
            <div className="rounded-md border border-amber-500/50 bg-amber-500/10 p-3 text-sm">
              <p className="font-medium">{sansCoord.length} adresse(s) non localisée(s)</p>
              <p className="text-xs text-muted-foreground">{sansCoord.map((p) => `${p.entreprise || p.nom} (${p.adresse}, ${p.codePostal} ${p.ville})`).join(" ; ")}</p>
              <form action={relocaliser} className="mt-2"><input type="hidden" name="id" value={lot.id} /><Button size="sm" variant="outline">Relocaliser</Button></form>
            </div>
          )}
        </div>
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Itinéraire</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              <form action={calculerItineraire} className="flex gap-2">
                <input type="hidden" name="id" value={lot.id} />
                <select name="mode" defaultValue={mode} className="h-9 flex-1 rounded-md border border-input bg-background px-2 text-sm">
                  {Object.entries(MODES).map(([k, v]) => <option key={k} value={k}>{v.nom}</option>)}
                </select>
                <Button size="sm">Calculer l&apos;itinéraire</Button>
              </form>
              {liens.length > 0 && <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Google Maps (10 arrêts par lien) :</p>
                {liens.map((u, i) => <a key={u} href={u} target="_blank" rel="noopener noreferrer" className="block text-xs underline">Étape {i + 1} : arrêts {i * 10 + 1} à {Math.min((i + 1) * 10, pts.length)}</a>)}
              </div>}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-base">Réglages du lot</CardTitle></CardHeader>
            <CardContent>
              <form action={modifierLot} className="space-y-2">
                <input type="hidden" name="id" value={lot.id} />
                <div className="space-y-1"><Label className="text-xs">Responsable</Label>
                  <select name="responsable" defaultValue={lot.responsable} className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm">
                    {Object.keys(RESPONSABLES).map((r) => <option key={r}>{r}</option>)}
                  </select></div>
                <div className="space-y-1"><Label className="text-xs">Coût total du kit (€)</Label>
                  <Input name="cout" inputMode="decimal" defaultValue={lot.coutCents != null ? (lot.coutCents / 100).toFixed(2).replace(".", ",") : ""} placeholder="non saisi" /></div>
                <div className="space-y-1"><Label className="text-xs">Point de départ</Label><Input name="depart" defaultValue={lot.depart} /></div>
                <label className="flex items-start gap-2 text-xs"><input type="checkbox" name="logoMot" defaultChecked={lot.logoMot} className="mt-0.5" />
                  Imprimer le logo du commerce sur le mot (15 x 15 mm, coin bas). Jamais sur la carte.</label>
                <Button size="sm" className="w-full">Enregistrer</Button>
              </form>
              {avecSite > 0 && <form action={recupererLogos} className="mt-3 space-y-1">
                <input type="hidden" name="id" value={lot.id} />
                <Button size="sm" variant="outline" className="w-full">Récupérer les logos</Button>
                <p className="text-xs text-muted-foreground">{avecLogo} logo(s) sur {avecSite} commerce(s) avec un site. Icône du site lui-même uniquement (PNG, JPEG ou WebP, 32 px minimum).</p>
              </form>}
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr>{["N°", "Entreprise", "Adresse", "Carte", "Code secret", "Statut", "Cumul", "Distribué"].map((h) => <th key={h} className="p-2">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y">
              {prospects.map((p, i) => {
                const c = p.carteCode ? cartes.get(p.carteCode) : undefined;
                const e = cumul.get(p.id);
                const st = STATUTS[p.statut as Statut] ?? STATUTS.a_contacter;
                return (
                  <tr key={p.id}>
                    <td className="p-2">{i + 1}</td>
                    <td className="p-2"><Link href={`/dashboard/prospection/${p.id}`} className="font-medium hover:underline">{p.entreprise || p.nom}</Link>
                      {p.metier && <p className="text-xs text-muted-foreground">{p.metier}</p>}</td>
                    <td className="p-2 text-muted-foreground">{p.adresse}, {p.codePostal} {p.ville}</td>
                    <td className="p-2 font-mono text-xs">{c?.code ?? "—"}{c?.reclameeLe ? <span className="ml-1 rounded bg-emerald-600 px-1 text-[10px] text-white">réclamée</span> : null}</td>
                    <td className="p-2 font-mono text-xs">{c?.codeReclamation ?? "—"}</td>
                    <td className="p-2"><span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-medium text-white ${st.couleur}`}>{st.nom}</span></td>
                    <td className="p-2 text-xs">{e ? `${e.cumulKm.toFixed(1).replace(".", ",")} km` : "non localisé"}</td>
                    <td className="p-2 text-xs">{p.distribueLe ? p.distribueLe.toLocaleDateString("fr-FR") : !fige && p.statut !== "stop" ? (
                      <form action={marquerDistribue}><input type="hidden" name="id" value={lot.id} /><input type="hidden" name="prospectId" value={p.id} />
                        <Button size="sm" variant="ghost" className="h-7 px-2 text-xs">Distribué</Button></form>) : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
