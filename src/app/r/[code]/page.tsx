import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { db } from "@/lib/db";
import { carteActive, imagesCarte, langueVisiteur, profilSchema } from "@/lib/contact";
import { compter } from "@/lib/carte-stats";
import { appUrl } from "@/lib/stripe";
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
  await compter(l, "scan");
  const p = profilSchema.safeParse(l.profil);
  if (l.mode !== "carte" || !p.success) redirect(l.url);
  const pageUrl = appUrl(`/r/${code}`);
  const qrSvg = await QRCode.toString(pageUrl, { type: "svg", margin: 0, errorCorrectionLevel: "M" }).catch(() => undefined);
  const langue = langueVisiteur((await headers()).get("accept-language"));
  return (
    <main className="mx-auto min-h-screen max-w-md" lang={langue} style={{ background: p.data.theme === "sombre" ? "#0f0f10" : undefined }}>
      <CarteContact p={p.data} vcfHref={`/r/${code}/vcf`} {...imagesCarte(code, p.data)}
        code={code} langue={langue} active={carteActive(l)} qrSvg={qrSvg} pageUrl={pageUrl} />
    </main>
  );
}
