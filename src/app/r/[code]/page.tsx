import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { db } from "@/lib/db";
import { carteActive, carteVierge, imagesCarte, langueVisiteur, profilSchema } from "@/lib/contact";
import { compter } from "@/lib/carte-stats";
import { appUrl } from "@/lib/stripe";
import { CarteContact } from "@/components/carte-contact";
import { walletEligible } from "@/lib/google-wallet-objet";
import { walletConfigure } from "@/lib/google-wallet";
import { etatOffre, limiteReclamation } from "@/lib/cartes-nfc";
import { ReclamerForm } from "./reclamer-form";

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
  if (l.suspendu) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center bg-[#f4f3f0] px-8 text-center text-[#1d1d1f]">
        <p className="text-lg font-semibold">Carte désactivée</p>
        <p className="mt-2 text-sm text-neutral-600">Son propriétaire a désactivé cette carte.</p>
        <p className="mt-10 text-[10px] text-neutral-400">Carte SHW3D · shw3d.pro</p>
      </main>
    );
  }
  await compter(l, "scan", (await headers()).get("user-agent") ?? "");
  // carte offerte pas encore réclamée : on propose de la personnaliser (code secret obligatoire)
  const offre = etatOffre(l);
  if (offre === "stock" || offre === "en_attente") {
    const lim = limiteReclamation(l).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });
    return <ReclamerForm code={code} limite={lim} destinataire={l.destinataire} logoSrc={l.destinataireLogoId ? `/r/${code}/image/destinataire` : null} />;
  }
  if (offre === "expiree") {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center bg-[#f4f3f0] px-8 text-center text-[#1d1d1f]">
        <p className="text-lg font-semibold">Offre expirée</p>
        <p className="mt-2 text-sm text-neutral-600">Cette carte offerte pouvait être personnalisée pendant un an. Pour en obtenir une, rendez-vous sur shw3d.pro.</p>
        <a href="/" className="mt-6 rounded-full bg-[#1d1d1f] px-5 py-2.5 text-sm font-semibold text-white">Découvrir SHW3D</a>
      </main>
    );
  }
  const p = profilSchema.safeParse(l.profil);
  if (l.mode !== "carte" || !p.success) redirect(l.url);
  if (carteVierge(p.data)) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center bg-[#f4f3f0] px-8 text-center text-[#1d1d1f]">
        <p className="text-lg font-semibold">Carte en cours de configuration</p>
        <p className="mt-2 text-sm text-neutral-600">Son propriétaire n&apos;a pas encore renseigné ses coordonnées. Revenez bientôt : ce lien restera le même.</p>
        <p className="mt-10 text-[10px] text-neutral-400">Carte SHW3D · shw3d.pro</p>
      </main>
    );
  }
  // Google Wallet : seulement si configuré, carte éligible, et pas sur iPhone (Google Wallet n'existe pas sur iOS)
  const ua = (await headers()).get("user-agent") ?? "";
  const wallet = walletConfigure() && walletEligible(l, p.data) && !/iPhone|iPad|iPod/.test(ua);
  const pageUrl = appUrl(`/r/${code}`);
  const qrSvg = await QRCode.toString(pageUrl, { type: "svg", margin: 0, errorCorrectionLevel: "M" }).catch(() => undefined);
  const langue = langueVisiteur((await headers()).get("accept-language"));
  return (
    <main className="mx-auto min-h-screen max-w-md" lang={langue} style={{ background: p.data.theme === "sombre" ? "#0f0f10" : undefined }}>
      <CarteContact p={p.data} vcfHref={`/r/${code}/vcf`} {...imagesCarte(code, p.data)}
        code={code} langue={langue} active={carteActive(l)} qrSvg={qrSvg} pageUrl={pageUrl}
        walletHref={wallet ? `/r/${code}/wallet` : null} />
    </main>
  );
}
