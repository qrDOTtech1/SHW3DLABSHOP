import Link from "next/link";
import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";
import { appUrl } from "@/lib/stripe";
import { listeCartes, type LigneCarte } from "@/lib/cartes-admin";
import { compterParFiltre, courrierBloquant, filtrerCartes, FILTRES, MEMBRES_EQUIPE, PUCES, TRIS, TYPES_CARTE, type Criteres } from "@/lib/cartes-gestion";
import { CODE_CARTE, LOT_TOUTES } from "@/lib/nfc-atelier";
import { METIERS } from "@/lib/metiers";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui";
import { AtelierNfc } from "./atelier-nfc";
import { chargerCartesAtelier } from "@/lib/nfc-atelier-serveur";
import { NouvelleCarte } from "./nouvelle-carte";
import { ActionForm, ToutCocher } from "./action-form";
import { archiverSelection, desarchiverSelection, renommerLotAction, supprimerLotAction } from "./actions";

export const dynamic = "force-dynamic";

const pct = (n: number, t: number) => (t ? `${Math.round((n * 100) / t)} %` : "—");
type SP = { q?: string; lot?: string; filtre?: string; puce?: string; proprietaire?: string; tri?: string; nfc?: string; supprimee?: string };

/** Admin : créer, retrouver, gérer et imprimer toutes les cartes NFC / QR, et écrire les puces (Atelier NFC). */
export default async function CartesPage({ searchParams }: { searchParams: Promise<SP> }) {
  const ctx = await requireBusiness();
  const sp = await searchParams;
  const crit: Criteres = {
    q: (sp.q ?? "").trim().slice(0, 60), lot: sp.lot?.trim().slice(0, 120) || "", filtre: sp.filtre && sp.filtre in FILTRES ? sp.filtre : "actives",
    puce: sp.puce && sp.puce in PUCES ? sp.puce : "", proprietaire: sp.proprietaire ?? "", tri: sp.tri && sp.tri in TRIS ? sp.tri : "recent",
  };
  const nfc = sp.nfc && CODE_CARTE.test(sp.nfc) ? sp.nfc : null;
  const [toutes, atelier, tournees] = await Promise.all([
    listeCartes(ctx.business.id),
    chargerCartesAtelier(ctx.business.id),
    db.lotCourrier.findMany({ where: { businessId: ctx.business.id }, select: { id: true, nom: true, lotCartes: true, statut: true } }),
  ]);
  const cartes = filtrerCartes(toutes, crit);
  const comptes = compterParFiltre(toutes, crit);
  const nomsLots = Object.fromEntries(tournees.map((t) => [t.lotCartes, t.nom]));
  const nomsLotsListe = [...new Set(toutes.map((c) => c.lot).filter((l): l is string => !!l))].sort();

  const offertes = toutes.filter((c) => c.codeReclamation && c.lot);
  const lots = [...new Set(offertes.map((o) => o.lot!))].map((lot) => {
    const l = offertes.filter((o) => o.lot === lot);
    const n = (e: string) => l.filter((o) => o.offre === e).length;
    const t = tournees.filter((x) => x.lotCartes === lot);
    return { lot, total: l.length, stock: n("stock"), attente: n("en_attente"), reclamees: n("reclamee"), expirees: n("expiree"),
      archivees: l.filter((o) => o.archive).length, tournees: t, bloquant: t.some((x) => courrierBloquant(x.statut)) };
  });

  const lienFiltre = (p: Partial<SP>) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries({ q: crit.q, lot: crit.lot, filtre: crit.filtre, puce: crit.puce, proprietaire: crit.proprietaire, tri: crit.tri, ...p }))
      if (v && !(k === "filtre" && v === "actives") && !(k === "tri" && v === "recent")) u.set(k, String(v));
    const s = u.toString();
    return `/dashboard/cartes${s ? `?${s}` : ""}#liste`;
  };

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold">Cartes NFC / QR</h1>
        <nav className="flex flex-wrap gap-2 text-sm">
          {[["#nouvelle", "Nouvelle carte"], ["#liste", "Toutes les cartes"], ["#lots", "Lots à offrir"], ["#atelier", "Atelier NFC"]].map(([h, t]) =>
            <a key={h} href={h} className="rounded-full border px-3 py-1 hover:bg-accent">{t}</a>)}
        </nav>
        {sp.supprimee && <p className="text-sm text-emerald-600">Carte supprimée.</p>}
      </div>

      <Card id="nouvelle">
        <CardHeader><CardTitle>Nouvelle carte</CardTitle></CardHeader>
        <CardContent><NouvelleCarte base={appUrl("")} metiers={METIERS.map((m) => ({ slug: m.slug, nom: m.nom }))} /></CardContent>
      </Card>

      <Card id="liste">
        <CardHeader className="space-y-3">
          <CardTitle>Toutes les cartes</CardTitle>
          <div className="flex flex-wrap gap-1.5 text-xs">
            {(Object.keys(FILTRES) as (keyof typeof FILTRES)[]).map((f) => (
              <Link key={f} href={lienFiltre({ filtre: f })}
                className={`rounded-full border px-2.5 py-1 ${crit.filtre === f ? "border-primary bg-primary text-primary-foreground" : "hover:bg-accent"}`}>
                {FILTRES[f]} <span className="opacity-70">{comptes[f]}</span>
              </Link>
            ))}
          </div>
          <form className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-6" action="/dashboard/cartes#liste">
            <input type="hidden" name="filtre" value={crit.filtre} />
            <Input name="q" defaultValue={crit.q} placeholder="Code, nom, client, lot, lien" className="lg:col-span-2" />
            <Select name="lot" defaultValue={crit.lot}>
              <option value="">Tous les lots</option><option value="-">Sans lot</option>
              {nomsLotsListe.map((l) => <option key={l} value={l}>{nomsLots[l] ? `Tournée : ${nomsLots[l]}` : l}</option>)}
            </Select>
            <Select name="puce" defaultValue={crit.puce}>
              <option value="">Toutes les puces</option>
              {Object.entries(PUCES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
            <Select name="proprietaire" defaultValue={crit.proprietaire}>
              <option value="">Toute l&apos;équipe</option>
              {MEMBRES_EQUIPE.map((m) => <option key={m} value={m}>{m}</option>)}
            </Select>
            <div className="flex gap-2">
              <Select name="tri" defaultValue={crit.tri} className="flex-1">
                {Object.entries(TRIS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Select>
              <Button size="sm" variant="outline" className="h-9">OK</Button>
            </div>
          </form>
        </CardHeader>
        <CardContent className="space-y-3">
          <form id="selection" method="post" action="/dashboard/cartes/selection" className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-xs text-muted-foreground">{cartes.length} carte(s) affichée(s). Cartes cochées :</span>
            <Button size="sm" variant="outline" name="op" value="csv">Exporter (CSV)</Button>
            <Button size="sm" variant="outline" name="op" value="pdf" formTarget="_blank">Planche à imprimer (PDF)</Button>
            {crit.filtre === "archivee"
              ? <Button size="sm" variant="outline" formAction={desarchiverSelection}>Sortir des archives</Button>
              : <Button size="sm" variant="outline" formAction={archiverSelection}>Archiver</Button>}
          </form>

          {/* téléphone : une fiche par carte */}
          <ul className="divide-y md:hidden">
            {cartes.map((c) => (
              <li key={c.id} className="flex gap-3 py-2 text-sm">
                <input type="checkbox" name="ids" value={c.id} form="selection" aria-label={`Cocher ${c.code}`} className="mt-1" />
                <Link href={`/dashboard/cartes/${c.id}`} className="min-w-0 flex-1">
                  <span className="font-mono">{c.code}</span> <Etiquettes c={c} />
                  <span className="block truncate">{c.libelle || c.client || c.produit}</span>
                  <span className="block truncate text-xs text-muted-foreground">{c.destination} · {c.scans} scan(s) · {PUCES[c.puce]}</span>
                </Link>
              </li>
            ))}
          </ul>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[980px] text-xs">
              <thead><tr className="text-left text-muted-foreground">
                <th className="w-6 py-1"><ToutCocher form="selection" /></th>
                <th>Carte</th><th>Type / client</th><th>Puce</th><th>Destination</th><th>Scans</th>
                <th>30 j : iOS / Android / autre</th><th>Conversions</th><th>QR</th>
              </tr></thead>
              <tbody>{cartes.map((c) => (
                <tr key={c.id} className="border-t align-top">
                  <td className="py-1.5"><input type="checkbox" name="ids" value={c.id} form="selection" aria-label={`Cocher ${c.code}`} /></td>
                  <td className="py-1.5">
                    <Link className="font-mono font-medium underline" href={`/dashboard/cartes/${c.id}`}>{c.code}</Link> <Etiquettes c={c} />
                    {c.libelle && <span className="block">{c.libelle}</span>}
                    {c.proprietaire && <span className="block text-muted-foreground">en main : {c.proprietaire}</span>}
                  </td>
                  <td>{c.produit}{c.client && <span className="block text-muted-foreground">{c.client}</span>}
                    {c.offreLisible && c.offre !== "reclamee" && <span className={`block ${c.offre === "en_attente" ? "text-amber-600" : "text-muted-foreground"}`}>{c.offreLisible}</span>}
                    {c.lot && <span className="block text-muted-foreground">lot {nomsLots[c.lot] ? `tournée ${nomsLots[c.lot]}` : c.lot}</span>}</td>
                  <td>{PUCES[c.puce]}</td>
                  <td className="max-w-48 truncate" title={c.destination}>{c.destination}</td>
                  <td>{c.scans}</td>
                  <td>{c.statsCoupees ? <span className="text-muted-foreground">coupées par le titulaire</span>
                    : `${c.scans30} : ${pct(c.ios, c.scans30)} / ${pct(c.android, c.scans30)} / ${pct(c.autre, c.scans30)}`}</td>
                  <td>{c.contacts} contact(s) ajouté(s) · {c.modifs} modif.{c.commande && <a className="block underline" href={`/dashboard/bookings/${c.commande}`}>commande</a>}</td>
                  <td className="whitespace-nowrap"><a className="underline" href={`/r/${c.code}/qr`} download={`qr-${c.code}.svg`}>SVG</a> · <a className="underline" href={`/r/${c.code}/qr?format=png`} download={`qr-${c.code}.png`}>PNG</a></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          {cartes.length === 0 && <p className="py-4 text-sm text-muted-foreground">Aucune carte pour ces critères.</p>}
          <p className="text-[11px] text-muted-foreground">Suivi sans adresse IP ni position : date à la minute et type d&apos;appareil seulement. Les robots et aperçus de liens (WhatsApp, Facebook…) ne sont pas comptés.</p>
        </CardContent>
      </Card>

      <Card id="lots">
        <CardHeader><CardTitle>Lots de cartes à offrir</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">Créez un lot depuis « Nouvelle carte » › « Cartes à offrir ». Une carte offerte se réclame pendant un an (prolongeable depuis sa fiche).</p>
          {lots.length === 0 && <p className="text-sm text-muted-foreground">Aucun lot.</p>}
          {lots.map((l) => (
            <details key={l.lot} className="rounded-md border p-2 text-sm">
              <summary className="cursor-pointer">
                <span className="font-medium">{l.lot}</span>{l.tournees.length > 0 && <span className="text-muted-foreground"> · tournée {l.tournees.map((t) => t.nom).join(", ")}</span>}
                <span className="block text-xs text-muted-foreground sm:inline sm:pl-2">{l.total} carte(s) · {l.stock} en stock · {l.attente} scannée(s) à réclamer · {l.reclamees} réclamée(s) ({pct(l.reclamees, l.total)}) · {l.expirees} expirée(s){l.archivees ? ` · ${l.archivees} archivée(s)` : ""}</span>
              </summary>
              <div className="mt-3 space-y-3">
                <div className="flex flex-wrap gap-2 text-xs">
                  <Link className="underline" href={lienFiltre({ lot: l.lot, filtre: "actives" })}>Voir les cartes</Link>
                  <a className="underline" href={`/dashboard/cartes/lot/${encodeURIComponent(l.lot)}`}>Codes (CSV)</a>
                  <a className="underline" href={`/dashboard/cartes/selection?op=pdf&lot=${encodeURIComponent(l.lot)}`} target="_blank" rel="noreferrer">Planche à imprimer (PDF)</a>
                  <a className="underline" href={`/dashboard/cartes?lot=${encodeURIComponent(l.lot)}#atelier`}>Écrire les puces</a>
                  {l.tournees.map((t) => <a key={t.id} className="underline" href={`/dashboard/postal/${t.id}`}>Tournée {t.nom}</a>)}
                </div>
                <ActionForm action={renommerLotAction} hidden={{ lot: l.lot }} bouton="Renommer" className="flex flex-wrap items-end gap-2 text-sm">
                  <Input name="nom" defaultValue={l.lot} maxLength={60} className="max-w-xs" aria-label="Nouveau nom du lot" />
                </ActionForm>
                <ActionForm action={supprimerLotAction} hidden={{ lot: l.lot }} bouton="Supprimer le lot" variante="destructive" className="space-y-2 rounded-md bg-destructive/5 p-2 text-sm">
                  <p className="text-xs">Les cartes jamais servies sont supprimées ; celles déjà scannées, réclamées ou dont la puce est écrite sont seulement archivées (leur lien continue de marcher).</p>
                  {l.bloquant ? (
                    <label className="block space-y-1 text-xs">
                      <span>Ce lot sert à une tournée courrier en cours : ses prospects perdront leur carte. Tapez le nom exact du lot pour confirmer.</span>
                      <Input name="confirmation" autoComplete="off" placeholder={l.lot} />
                    </label>
                  ) : (
                    <label className="flex items-center gap-2 text-xs"><input type="checkbox" name="confirmer" /> Je confirme</label>
                  )}
                </ActionForm>
              </div>
            </details>
          ))}
        </CardContent>
      </Card>

      <Card id="atelier">
        <CardHeader><CardTitle>Atelier NFC</CardTitle></CardHeader>
        <CardContent>
          <AtelierNfc cartes={atelier} base={appUrl("")} lotInitial={nfc ? LOT_TOUTES : crit.lot && crit.lot !== "-" ? crit.lot : null} nomsLots={nomsLots} codeInitial={nfc} />
        </CardContent>
      </Card>
    </div>
  );
}

function Etiquettes({ c }: { c: LigneCarte }) {
  return (
    <>
      <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-[10px]">{TYPES_CARTE[c.type]}</Badge>
      {c.suspendu && <Badge variant="destructive" className="ml-1 px-1.5 py-0 text-[10px]">suspendue</Badge>}
      {c.archive && <Badge variant="muted" className="ml-1 px-1.5 py-0 text-[10px]">archivée</Badge>}
    </>
  );
}
