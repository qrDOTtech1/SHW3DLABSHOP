import { notFound } from "next/navigation";
import { geocoder, MODES, type Mode } from "@/lib/postal";
import { chargerLot } from "@/lib/postal-fichiers";
import { estResultat } from "@/lib/tournee";
import { EcranTournee, type ArretTournee } from "./ecran";

export const dynamic = "force-dynamic";

export default async function TourneePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const l = await chargerLot(id);
  if (!l) notFound();
  const { lot, prospects, cartes } = l;
  const mode = (lot.modeTournee && lot.modeTournee in MODES ? lot.modeTournee : "pied") as Mode;
  const depart = await geocoder(lot.depart);
  const arrets: ArretTournee[] = prospects.map((p) => {
    const c = p.carteCode ? cartes.get(p.carteCode) : undefined;
    return {
      id: p.id, entreprise: p.entreprise || p.nom, adresse: [p.adresse, `${p.codePostal} ${p.ville}`.trim()].filter(Boolean).join(", "),
      metier: p.metier, telephone: p.telephone, notes: p.notes, lat: p.lat, lon: p.lon,
      carte: c?.code ?? p.carteCode ?? null, codeSecret: c?.codeReclamation ?? null,
      resultat: estResultat(p.tourneeResultat) ? p.tourneeResultat : null, stop: p.statut === "stop" && !p.tourneeResultat,
      avant: { statut: p.statut, prochaineAction: p.prochaineAction?.toISOString() ?? null, distribueLe: p.distribueLe?.toISOString() ?? null, geoEchec: p.geoEchec, notes: p.notes },
    };
  });
  return <EcranTournee lot={{ id: lot.id, nom: lot.nom }} mode={mode} depart={depart} arretsInitiaux={arrets} />;
}
