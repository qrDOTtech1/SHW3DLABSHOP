import Link from "next/link";
import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";
import { filtresParDefaut, lireFiltres } from "@/lib/postal-serveur";
import { Assistant } from "./assistant";

export const dynamic = "force-dynamic";

export default async function NouvelleTournee({ searchParams }: { searchParams: Promise<{ dupliquer?: string; repassage?: string }> }) {
  const ctx = await requireBusiness();
  const { dupliquer, repassage } = await searchParams;
  const source = dupliquer ? await db.lotCourrier.findFirst({ where: { id: dupliquer, businessId: ctx.business.id } }) : null;
  // tournée de repassage : les absents (« fermé / absent ») du lot donné
  const lotRep = repassage ? await db.lotCourrier.findFirst({ where: { id: repassage, businessId: ctx.business.id } }) : null;
  const absents = lotRep ? (await db.prospect.findMany({ where: { lotCourrierId: lotRep.id, tourneeResultat: "absent", statut: { not: "stop" } }, select: { id: true } })).map((p) => p.id) : [];
  const lu = lotRep?.filtres ? lireFiltres(lotRep.filtres) : source?.filtres ? lireFiltres(source.filtres) : filtresParDefaut();
  const base = { ...lu, ids: undefined };   // « Dupliquer » repart des filtres, jamais d'une liste figée
  const initial = absents.length ? { ...base, ids: absents, nombre: absents.length } : base;
  const ps = await db.prospect.findMany({ where: { businessId: ctx.business.id, statut: { notIn: ["stop", "contacte"] }, adresse: { not: "" } }, select: { ville: true, metier: true } });
  const villes = [...new Set(ps.map((p) => p.ville).filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr"));
  const metiers = [...new Set(ps.map((p) => p.metier).filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr"));
  return (
    <div className="space-y-6">
      <div>
        <Link href="/dashboard/postal" className="text-xs text-muted-foreground hover:underline">← Postal</Link>
        <h1 className="text-xl font-bold">Nouvelle tournée</h1>
        <p className="text-sm text-muted-foreground">
          {lotRep ? `Repassage de « ${lotRep.nom} » : ${absents.length} commerce(s) fermé(s) ou absent(s) au premier passage.` : source ? `Mêmes filtres que « ${source.nom} », avec de nouveaux commerces (ceux déjà dans un lot ouvert sont exclus).` : "Choisissez la zone et les métiers : la sélection, la carte et le trajet se mettent à jour à chaque changement."}
        </p>
      </div>
      <Assistant initial={initial} villes={villes} metiers={metiers} nomInitial={lotRep ? `${lotRep.nom} (repassage)` : source ? `${source.nom} (suite)` : ""} />
    </div>
  );
}
