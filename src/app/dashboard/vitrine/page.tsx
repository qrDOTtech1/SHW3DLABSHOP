import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";
import { Button, Card, CardContent, CopyButton } from "@/components/ui";
import { SITE } from "@/lib/seo";
import { creerConstruit, interrupteurs, produitsCreer } from "@/lib/vitrine/etat";
import { META } from "@/lib/vitrine/rendu";
import { cleCreer, cleEssai, frein, lienCreer, PAGES_VITRINE, type PageVitrine } from "@/lib/vitrine/routes";
import { basculer } from "./actions";

export const dynamic = "force-dynamic";
const NOMS: Record<PageVitrine, string> = { accueil: "Accueil", services: "Tous nos services", solution: "Trouver ma solution", pourquoi: "Pourquoi SHW3D", boutique: "Boutique", "carte-nfc": "Cartes NFC", configurateur: "Configurateur 3D (premier dessin, carte Pro)", ville: "La ville (intro à part)", produit: "Fiches produit", "creation-site": "Création de site", "exemples-sites": "Liste des exemples de sites" };

export default async function Vitrine() {
  await requireBusiness();
  const [actives, r, cle, produits] = await Promise.all([interrupteurs(), db.vitrineReglages.findUnique({ where: { id: "vitrine" } }), cleEssai(), produitsCreer()]);
  const lien = `${SITE}/vitrine/essai?cle=${cle}`, bloque = frein(), construit = creerConstruit(), nb = produits.filter((p) => actives.includes(cleCreer(p.code!))).length;
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold">Vitrine</h1>
        <p className="text-sm text-muted-foreground">Chaque page du site peut passer de l&apos;ancienne à la nouvelle version, et revenir. Le changement prend moins de 30 secondes. Commandes, paiements et cartes vendues ne sont pas concernés.</p>
      </div>
      {bloque && <p className="rounded-lg border border-destructive/50 p-3 text-sm font-medium">Frein d&apos;urgence serré (VITRINE=ancienne dans Railway) : tout le monde voit l&apos;ancien site, quels que soient les réglages ci-dessous.</p>}
      <Card><CardContent className="divide-y p-0">
        {PAGES_VITRINE.map((p) => {
          const on = actives.includes(p);
          return (
            <form key={p} action={basculer} className="flex flex-wrap items-center gap-3 p-3 text-sm">
              <input type="hidden" name="page" value={p} />
              <span className="min-w-0 flex-1"><b>{NOMS[p]}</b> <a className="text-muted-foreground underline" href={META[p].chemin} target="_blank">{META[p].chemin}</a></span>
              <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${on ? "bg-emerald-600 text-white" : "bg-muted"}`}>{on ? "Nouvelle" : "Ancienne"}</span>
              <Button size="sm" variant="outline" disabled={bloque}>{on ? "Revenir à l'ancienne" : "Passer à la nouvelle"}</Button>
            </form>
          );
        })}
      </CardContent></Card>
      <div className="flex flex-wrap gap-2">
        <form action={basculer}><input type="hidden" name="page" value="tout" /><Button size="sm" disabled={bloque}>Tout passer à la nouvelle</Button></form>
        <form action={basculer}><input type="hidden" name="page" value="rien" /><Button size="sm" variant="outline" disabled={bloque}>Tout remettre à l&apos;ancienne</Button></form>
      </div>
      <p className="text-xs text-muted-foreground">« Tout passer à la nouvelle » ne touche pas aux produits ci-dessous. « Tout remettre à l&apos;ancienne » les éteint aussi.</p>
      <div className="pt-3">
        <h2 className="text-lg font-bold">Nouveau configurateur, produit par produit</h2>
        <p className="text-sm text-muted-foreground">Un produit allumé se dessine et se commande entièrement dans le nouveau configurateur : tous ses boutons « Personnaliser » et ses anciens liens y mènent. Éteint, il garde l&apos;ancien parcours. Prix, paiements et commandes sont les mêmes dans les deux cas. {nb} sur {produits.length} allumés.</p>
      </div>
      {!construit && <p className="rounded-lg border p-3 text-sm font-medium">La page du nouveau configurateur n&apos;est pas encore construite : en attendant, tous les produits gardent l&apos;ancien parcours, même allumés.</p>}
      <Card><CardContent className="divide-y p-0">
        {produits.map((p) => {
          const on = actives.includes(cleCreer(p.code!));
          return (
            <form key={p.id} action={basculer} className="flex flex-wrap items-center gap-3 p-3 text-sm">
              <input type="hidden" name="page" value={cleCreer(p.code!)} />
              <span className="min-w-0 flex-1"><b>{p.name}</b>{p.code!.startsWith("offre-") && <span className="text-muted-foreground"> (lien envoyé à la main)</span>} <a className="break-all text-muted-foreground underline" href={lienCreer(p.code!)} target="_blank">{p.code}</a></span>
              <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${on ? "bg-emerald-600 text-white" : "bg-muted"}`}>{on ? "Nouveau" : "Ancien"}</span>
              <Button size="sm" variant="outline" disabled={bloque}>{on ? "Revenir à l'ancien" : "Passer au nouveau"}</Button>
            </form>
          );
        })}
      </CardContent></Card>
      <div className="flex flex-wrap gap-2">
        <form action={basculer}><input type="hidden" name="page" value="creer:tous" /><Button size="sm" disabled={bloque}>Passer tous les produits au nouveau</Button></form>
        <form action={basculer}><input type="hidden" name="page" value="creer:aucun" /><Button size="sm" variant="outline" disabled={bloque}>Remettre tous les produits à l&apos;ancien</Button></form>
      </div>
      {r && <p className="text-xs text-muted-foreground">Dernier changement : {r.updatedAt.toLocaleString("fr-FR", { timeZone: "Europe/Paris" })}{r.modifiePar ? ` par ${r.modifiePar}` : ""}.</p>}
      <Card><CardContent className="space-y-2 p-4 text-sm">
        <p className="font-semibold">Lien d&apos;essai</p>
        <p className="text-muted-foreground">Ouvrez-le sur un téléphone : cet appareil voit toute la nouvelle vitrine pendant 14 jours, même les pages restées à l&apos;ancienne, et tous les produits dans le nouveau configurateur. À garder entre vous.</p>
        <div className="flex flex-wrap items-center gap-2"><code className="break-all rounded bg-muted px-2 py-1 text-xs">{lien}</code><CopyButton value={lien} /></div>
        <p className="text-xs text-muted-foreground">Pour en sortir : {SITE}/vitrine/essai?fin=1</p>
      </CardContent></Card>
    </div>
  );
}
