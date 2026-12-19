import { redirect } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { SHOP_SLUG } from "@/lib/seo";

export const dynamic = "force-dynamic";

/** Raccourci public : ouvre le configurateur NFC du premier atelier qui vend des cartes / porte-clés NFC. */
export default async function ConfigurateurPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const recu = await searchParams, un = (k: string) => { const v = recu[k]; return (Array.isArray(v) ? v[0] : v)?.slice(0, 160); }, objet = un("objet"), code = un("produit");
  if (code) {          // ?produit=<code> arrivé jusqu'ici : pas allumé dans le nouveau configurateur. L'ancien parcours, tout ouvert ; produit inconnu : la boutique
    const p = await db.service.findFirst({ where: { code, isActive: true, business: { slug: SHOP_SLUG } }, select: { id: true } });
    if (!p) redirect(`/b/${SHOP_SLUG}`);
    const q = new URLSearchParams({ p: p.id, ouvrir: "1" });
    for (const k of ["m", "v", "parrain", "name", "email", "phone"]) { const v = un(k); if (v) q.set(k, v); }
    redirect(`/b/${SHOP_SLUG}?${q}`);
  }
  const category = objet === "porte_cle" ? "keychain" : objet === "support" ? "card_holder" : objet === "presentoir" || objet === "souvenir" ? objet : "nfc";
  const product = await db.service.findFirst({
    where: { isActive: true, category, business: { slug: process.env.SHOP_SLUG?.trim() || "shw-3dlab" } },
    orderBy: [{ withNfc: "desc" }, { createdAt: "asc" }],
    select: { id: true, business: { select: { slug: true } } },
  });
  if (product) redirect(`/b/${product.business.slug}?p=${product.id}`);

  return (
    <main className="flex min-h-screen items-center justify-center p-4 text-center">
      <div>
        <h1 className="text-2xl font-bold">Le configurateur NFC arrive bientôt</h1>
        <p className="mt-2 text-muted-foreground">Les premières cartes et porte-clés NFC seront disponibles très vite.</p>
        <Link href="/" className="mt-4 inline-block underline">← Retour à la boutique</Link>
      </div>
    </main>
  );
}
