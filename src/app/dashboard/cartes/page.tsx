import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";
import { appUrl } from "@/lib/stripe";
import { etatOffre } from "@/lib/cartes-nfc";
import { listeCartes, type LigneCarte } from "@/lib/cartes-admin";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import { AtelierNfc } from "./atelier-nfc";
import { chargerCartesAtelier } from "@/lib/nfc-atelier-serveur";
import { LotForm } from "./lot-form";

export const dynamic = "force-dynamic";

const pct = (n: number, t: number) => (t ? `${Math.round((n * 100) / t)} %` : "—");

/** Admin : écrire les puces, cartes offertes, suivi et QR de toutes les cartes NFC / QR. */
export default async function CartesPage({ searchParams }: { searchParams: Promise<{ q?: string; lot?: string }> }) {
  const ctx = await requireBusiness();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 60);
  const lotNfc = sp.lot?.trim().slice(0, 120) || null;
  const [cartes, offertes, atelier, tournees] = await Promise.all([
    listeCartes(ctx.business.id, q),
    db.shortLink.findMany({ where: { businessId: ctx.business.id, codeReclamation: { not: null } },
      select: { lot: true, codeReclamation: true, customerId: true, bookingId: true, premierScan: true, createdAt: true }, orderBy: { createdAt: "desc" } }),
    chargerCartesAtelier(ctx.business.id),
    db.lotCourrier.findMany({ where: { businessId: ctx.business.id }, select: { nom: true, lotCartes: true } }),
  ]);
  const nomsLots = Object.fromEntries(tournees.map((t) => [t.lotCartes, t.nom]));
  const lots = [...new Set(offertes.map((o) => o.lot ?? "Sans lot"))].map((lot) => {
    const l = offertes.filter((o) => (o.lot ?? "Sans lot") === lot);
    const n = (e: string) => l.filter((o) => etatOffre(o) === e).length;
    return { lot, total: l.length, stock: n("stock"), attente: n("en_attente"), reclamees: n("reclamee"), expirees: n("expiree") };
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Cartes NFC / QR</h1>

      <Card>
        <CardHeader><CardTitle>Atelier NFC</CardTitle></CardHeader>
        <CardContent><AtelierNfc cartes={atelier} base={appUrl("")} lotInitial={lotNfc} nomsLots={nomsLots} /></CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Cartes offertes</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Chaque carte reçoit un lien vierge et un code secret à imprimer au verso ou sur le mot. Au scan, la personne voit
            « Cette carte vous est offerte » et doit saisir le code pour la personnaliser. Elle se réclame pendant 1 an à compter de sa création ; ensuite l'offre expire.
          </p>
          <LotForm />
          {lots.length > 0 && (
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-muted-foreground"><th className="py-1">Lot</th><th>Cartes</th><th>En stock</th><th>Scannées, à réclamer</th><th>Réclamées</th><th>Expirées</th><th /></tr></thead>
              <tbody>{lots.map((l) => (
                <tr key={l.lot} className="border-t">
                  <td className="py-1.5">{l.lot}</td><td>{l.total}</td><td>{l.stock}</td><td>{l.attente}</td><td>{l.reclamees} ({pct(l.reclamees, l.total)})</td><td>{l.expirees}</td>
                  <td className="text-right"><a className="underline" href={`/dashboard/cartes/lot/${encodeURIComponent(l.lot)}`}>Codes (CSV)</a></td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Toutes les cartes</CardTitle>
          <form className="mt-2 flex gap-2"><input name="q" defaultValue={q} placeholder="Code, lot ou destination" className="h-9 flex-1 rounded-md border bg-background px-2 text-sm" /><button className="rounded-md border px-3 text-sm">Chercher</button></form>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-xs">
            <thead><tr className="text-left text-muted-foreground">
              <th className="py-1">Carte</th><th>Produit / client</th><th>Créée</th><th>Destination</th><th>Scans</th>
              <th>30 j : iOS / Android / autre</th><th>Conversions</th><th>QR</th><th>Scans</th>
            </tr></thead>
            <tbody>{cartes.map((c: LigneCarte) => (
              <tr key={c.id} className="border-t align-top">
                <td className="py-1.5"><a className="font-mono underline" href={`/r/${c.code}`} target="_blank" rel="noreferrer">{c.code}</a>
                  {c.suspendu && <span className="ml-1 text-destructive">désactivée</span>}</td>
                <td>{c.produit}{c.client && <span className="block text-muted-foreground">{c.client}</span>}
                  {c.offre === "en_attente" && <span className="block text-amber-600">scannée, pas réclamée</span>}
                  {c.offre === "expiree" && <span className="block text-muted-foreground">offre expirée</span>}</td>
                <td>{c.creeLe.toLocaleDateString("fr-FR")}</td>
                <td className="max-w-48 truncate" title={c.destination}>{c.destination}</td>
                <td>{c.scans}</td>
                <td>{c.statsCoupees ? <span className="text-muted-foreground">coupées par le titulaire</span>
                  : `${c.scans30} : ${pct(c.ios, c.scans30)} / ${pct(c.android, c.scans30)} / ${pct(c.autre, c.scans30)}`}</td>
                <td>{c.contacts} contact(s) ajouté(s) · {c.modifs} modif.{c.commande && <a className="block underline" href={`/dashboard/bookings/${c.commande}`}>commande</a>}</td>
                <td className="whitespace-nowrap"><a className="underline" href={`/r/${c.code}/qr`} download={`qr-${c.code}.svg`}>SVG</a> · <a className="underline" href={`/r/${c.code}/qr?format=png`} download={`qr-${c.code}.png`}>PNG</a></td>
                <td><a className="underline" href={`/dashboard/cartes/scans/${c.id}`}>CSV</a></td>
              </tr>
            ))}</tbody>
          </table>
          {cartes.length === 0 && <p className="py-4 text-sm text-muted-foreground">Aucune carte.</p>}
          <p className="mt-3 text-[11px] text-muted-foreground">Suivi sans adresse IP ni position : date à la minute et type d&apos;appareil seulement. Les robots et aperçus de liens (WhatsApp, Facebook…) ne sont pas comptés.</p>
        </CardContent>
      </Card>
    </div>
  );
}
