import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { Button } from "@/components/ui";

export const metadata: Metadata = { title: "Ne plus recevoir nos emails", robots: { index: false } };

/** Desinscription d'un client des emails non transactionnels (suivi, parrainage) ; les emails de commande restent. */
export default async function DesinscriptionClient({ params, searchParams }: { params: Promise<{ jeton: string }>; searchParams: Promise<{ ok?: string }> }) {
  const { jeton } = await params;
  const { ok } = await searchParams;
  async function confirmer() {
    "use server";
    await db.customer.updateMany({ where: { jetonEmail: jeton }, data: { refusEmails: true } });
    redirect(`/desinscription/c/${jeton}?ok=1`);
  }
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center p-6 text-center">
      {ok ? (
        <><h1 className="text-xl font-bold">C&apos;est noté</h1>
          <p className="mt-2 text-muted-foreground">Vous ne recevrez plus nos emails de suivi. Les emails liés à vos commandes (paiement, expédition) restent envoyés.</p></>
      ) : (
        <><h1 className="text-xl font-bold">Ne plus recevoir nos emails de suivi</h1>
          <form action={confirmer} className="mt-6"><Button size="lg">Me désinscrire</Button></form></>
      )}
    </main>
  );
}
