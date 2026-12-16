import Link from "next/link";
import { Paperclip, ShieldAlert, Star } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";
import { Badge, Button, Card, CardContent, Input, Label, Select } from "@/components/ui";
import { DOSSIERS, authentificationDouteuse, extrait, type Dossier } from "@/lib/courriels";
import { boitesConnues } from "./boites";
import { NoticeReglages } from "./notice";

export const dynamic = "force-dynamic";

type SP = Promise<Record<string, string | string[] | undefined>>;
const un = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function Emails({ searchParams }: { searchParams: SP }) {
  const ctx = await requireBusiness();
  const sp = await searchParams;
  const boite = un(sp.boite).toLowerCase();
  const dossier = (un(sp.dossier) in DOSSIERS ? un(sp.dossier) : "reception") as Dossier;
  const nonLus = un(sp.nonlus) === "1";
  const q = un(sp.q).trim().slice(0, 200);
  const du = un(sp.du);
  const au = un(sp.au);

  const where: Prisma.CourrielWhereInput = { businessId: ctx.business.id };
  if (dossier === "reception") Object.assign(where, { sens: "recu", archive: false });
  if (dossier === "envoyes") Object.assign(where, { sens: "envoye", archive: false });
  if (dossier === "etoiles") Object.assign(where, { etoile: true });
  if (dossier === "archives") Object.assign(where, { archive: true });
  if (nonLus) where.lu = false;
  const et: Prisma.CourrielWhereInput[] = [];
  if (boite) et.push({ OR: [{ a: { has: boite } }, { cc: { has: boite } }, { de: boite }] });
  if (q) et.push({ OR: [
    { objet: { contains: q, mode: "insensitive" } }, { de: { contains: q, mode: "insensitive" } },
    { deNom: { contains: q, mode: "insensitive" } }, { texte: { contains: q, mode: "insensitive" } },
  ] });
  const recu: Prisma.DateTimeFilter = {};
  if (/^\d{4}-\d{2}-\d{2}$/.test(du)) recu.gte = new Date(`${du}T00:00:00`);
  if (/^\d{4}-\d{2}-\d{2}$/.test(au)) recu.lte = new Date(`${au}T23:59:59`);
  if (recu.gte || recu.lte) where.recuLe = recu;
  if (et.length) where.AND = et;

  const [courriels, boites, nonLusTotal] = await Promise.all([
    db.courriel.findMany({
      where, orderBy: { recuLe: "desc" }, take: 500,
      select: { id: true, sens: true, threadKey: true, de: true, deNom: true, a: true, objet: true, texte: true, html: true, lu: true, etoile: true, pieces: true, spf: true, dkim: true, recuLe: true },
    }),
    boitesConnues(ctx.business.id),
    db.courriel.count({ where: { businessId: ctx.business.id, sens: "recu", lu: false, archive: false } }),
  ]);

  // regroupement par fil : le plus récent d'abord
  const fils = new Map<string, { dernier: (typeof courriels)[number]; n: number; nonLu: boolean; pieces: boolean; alerte: boolean; etoile: boolean }>();
  for (const c of courriels) {
    const f = fils.get(c.threadKey);
    const pj = Array.isArray(c.pieces) && c.pieces.length > 0;
    const al = c.sens === "recu" && authentificationDouteuse(c.spf, c.dkim);
    if (!f) fils.set(c.threadKey, { dernier: c, n: 1, nonLu: !c.lu, pieces: pj, alerte: al, etoile: c.etoile });
    else { f.n++; f.nonLu ||= !c.lu; f.pieces ||= pj; f.alerte ||= al; f.etoile ||= c.etoile; }
  }
  const liste = [...fils.values()];

  const lien = (p: Record<string, string>) => {
    const u = new URLSearchParams();
    const base: Record<string, string> = { boite, dossier, nonlus: nonLus ? "1" : "", q, du, au, ...p };
    for (const [k, v] of Object.entries(base)) if (v) u.set(k, v);
    return `/dashboard/emails?${u.toString()}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Emails</h1>
          <p className="text-sm text-muted-foreground">La boîte partagée de toutes les adresses @shw3d.pro{nonLusTotal ? ` : ${nonLusTotal} non lu${nonLusTotal > 1 ? "s" : ""}` : ""}.</p>
        </div>
        <Link href="/dashboard/emails/nouveau"><Button size="sm">Nouvel email</Button></Link>
      </div>

      <NoticeReglages />

      <div className="grid gap-6 md:grid-cols-[220px_1fr]">
        <aside className="space-y-5 text-sm">
          <div className="space-y-1">
            <p className="text-xs font-medium uppercase text-muted-foreground">Dossiers</p>
            {(Object.keys(DOSSIERS) as Dossier[]).map((d) => (
              <Link key={d} href={lien({ dossier: d })} className={`block rounded-md px-2 py-1 ${d === dossier ? "bg-accent font-medium" : "hover:bg-accent/50"}`}>{DOSSIERS[d]}</Link>
            ))}
          </div>
          <div className="space-y-1">
            <p className="text-xs font-medium uppercase text-muted-foreground">Boîtes</p>
            <Link href={lien({ boite: "" })} className={`block rounded-md px-2 py-1 ${!boite ? "bg-accent font-medium" : "hover:bg-accent/50"}`}>Toutes</Link>
            {boites.map((b) => (
              <Link key={b} href={lien({ boite: b })} className={`block truncate rounded-md px-2 py-1 ${b === boite ? "bg-accent font-medium" : "hover:bg-accent/50"}`}>{b}</Link>
            ))}
          </div>
          <form method="get" action="/dashboard/emails" className="space-y-2">
            <input type="hidden" name="dossier" value={dossier} />
            {boite && <input type="hidden" name="boite" value={boite} />}
            <div className="space-y-1"><Label className="text-xs">Recherche</Label><Input name="q" defaultValue={q} placeholder="Objet, expéditeur, texte" /></div>
            <div className="space-y-1"><Label className="text-xs">Du</Label><Input type="date" name="du" defaultValue={du} /></div>
            <div className="space-y-1"><Label className="text-xs">Au</Label><Input type="date" name="au" defaultValue={au} /></div>
            <div className="space-y-1"><Label className="text-xs">Affichage</Label>
              <Select name="nonlus" defaultValue={nonLus ? "1" : ""}><option value="">Tous les emails</option><option value="1">Non lus seulement</option></Select>
            </div>
            <div className="flex gap-2"><Button size="sm" type="submit">Filtrer</Button><Link href={`/dashboard/emails?dossier=${dossier}`}><Button size="sm" variant="outline" type="button">Effacer</Button></Link></div>
          </form>
        </aside>

        <Card>
          <CardContent className="p-0">
            {liste.length === 0 && <p className="p-6 text-sm text-muted-foreground">Aucun email dans ce dossier.</p>}
            <ul className="divide-y">
              {liste.map(({ dernier: c, n, nonLu, pieces, alerte, etoile }) => {
                const boiteBadge = c.sens === "recu" ? c.a.find((x) => x.endsWith("@shw3d.pro")) ?? c.a[0] : c.de;
                const qui = c.sens === "recu" ? (c.deNom || c.de) : `À : ${c.a.join(", ")}`;
                return (
                  <li key={c.id}>
                    <Link href={`/dashboard/emails/${c.id}`} className="flex gap-3 px-4 py-3 hover:bg-accent/40">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className={`truncate text-sm ${nonLu ? "font-bold" : ""}`} title={c.de}>{qui}</span>
                          {n > 1 && <span className="text-xs text-muted-foreground">({n})</span>}
                          {boiteBadge && <Badge variant="muted" className="shrink-0">{boiteBadge.replace("@shw3d.pro", "@")}</Badge>}
                        </div>
                        <p className={`truncate text-sm ${nonLu ? "font-semibold" : ""}`}>{c.objet || "(sans objet)"}</p>
                        <p className="truncate text-xs text-muted-foreground">{extrait(c.texte, c.html)}</p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1 text-xs text-muted-foreground">
                        <span>{c.recuLe.toLocaleString("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</span>
                        <span className="flex gap-1">
                          {etoile && <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" aria-label="Étoilé" />}
                          {pieces && <Paperclip className="h-3.5 w-3.5" aria-label="Pièce jointe" />}
                          {alerte && <ShieldAlert className="h-3.5 w-3.5 text-rose-600" aria-label="Authentification SPF ou DKIM en échec" />}
                        </span>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
            {courriels.length === 500 && <p className="p-3 text-xs text-muted-foreground">Seuls les 500 emails les plus récents sont affichés : affinez les filtres.</p>}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
