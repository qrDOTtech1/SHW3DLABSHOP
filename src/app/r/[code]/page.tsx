import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { profilSchema } from "@/lib/contact";
import { CarteContact } from "@/components/carte-contact";

export const dynamic = "force-dynamic";

async function lien(code: string) {
  return /^[a-z0-9]{4,16}$/.test(code) ? db.shortLink.findUnique({ where: { code } }) : null;
}

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const l = await lien((await params).code);
  const p = l?.mode === "carte" ? profilSchema.safeParse(l.profil) : null;
  return p?.success ? { title: p.data.nom || p.data.entreprise || "Carte de contact", robots: { index: false } } : { robots: { index: false } };
}

/** Lien imprimé dans le QR / écrit dans la puce : carte de contact numérique, ou redirection vers le lien choisi. */
export default async function LienCourt({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const l = await lien(code);
  if (!l) redirect("/");
  await db.shortLink.update({ where: { id: l.id }, data: { clics: { increment: 1 } } }).catch(() => null);
  const p = profilSchema.safeParse(l.profil);
  if (l.mode !== "carte" || !p.success) redirect(l.url);
  return (
    <main className="mx-auto min-h-screen max-w-md">
      <CarteContact p={p.data} vcfHref={`/r/${code}/vcf`} logoSrc={p.data.logoId ? `/r/${code}/image/logo` : null}
        photoSrc={p.data.photoId ? `/r/${code}/image/photo` : null} couvertureSrc={p.data.couvertureId ? `/r/${code}/image/couverture` : null} />
    </main>
  );
}
