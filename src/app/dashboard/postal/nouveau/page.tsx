import Link from "next/link";
import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";
import { filtresParDefaut, lireFiltres } from "@/lib/postal-serveur";
import { Assistant } from "./assistant";

export const dynamic = "force-dynamic";

export default async function NouvelleTournee({ searchParams }: { searchParams: Promise<{ dupliquer?: string }> }) {
  const ctx = await requireBusiness();
  const { dupliquer } = await searchParams;
  const source = dupliquer ? await db.lotCourrier.findFirst({ where: { id: dupliquer, businessId: ctx.business.id } }) : null;
  const initial = source?.filtres ? lireFiltres(source.filtres) : filtresParDefaut();
  const ps = await db.prospect.findMany({ where: { businessId: ctx.business.id, statut: { notIn: ["stop", "contacte"] }, adresse: { not: "" } }, select: { ville: true, metier: true } });
  const villes = [...new Set(ps.map((p) => p.ville).filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr"));
  const metiers = [...new Set(ps.map((p) => p.metier).filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr"));
  return (
    <div className="space-y-6">
      <div>
        <Link href="/dashboard/postal" className="text-xs text-muted-foreground hover:underline">← Postal</Link>
        <h1 className="text-xl font-bold">Nouvelle tournée</h1>
        <p className="text-sm text-muted-foreground">
          {source ? `Mêmes filtres que « ${source.nom} », avec de nouveaux commerces (ceux déjà dans un lot ouvert sont exclus).` : "Choisissez la zone et les métiers : la sélection, la carte et le trajet se mettent à jour à chaque changement."}
        </p>
      </div>
      <Assistant initial={initial} villes={villes} metiers={metiers} nomInitial={source ? `${source.nom} (suite)` : ""} />
    </div>
  );
}
