import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { desinscrire } from "@/lib/campagne";
import { Button } from "@/components/ui";

export const metadata: Metadata = { title: "Ne plus recevoir nos emails", robots: { index: false } };

/** Page du lien de desinscription : un bouton (les antivirus qui ouvrent les liens ne desinscrivent pas par erreur). */
export default async function Desinscription({ params, searchParams }: { params: Promise<{ jeton: string }>; searchParams: Promise<{ ok?: string }> }) {
  const { jeton } = await params;
  const { ok } = await searchParams;
  async function confirmer() {
    "use server";
    await desinscrire(jeton);
    redirect(`/desinscription/${jeton}?ok=1`);
  }
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center p-6 text-center">
      {ok ? (
        <>
          <h1 className="text-xl font-bold">C&apos;est noté</h1>
          <p className="mt-2 text-muted-foreground">Vous ne recevrez plus d&apos;email de notre part. Désolé pour le dérangement.</p>
        </>
      ) : (
        <>
          <h1 className="text-xl font-bold">Ne plus recevoir nos emails</h1>
          <p className="mt-2 text-muted-foreground">Un clic, et nous ne vous écrirons plus.</p>
          <form action={confirmer} className="mt-6"><Button size="lg">Me désinscrire</Button></form>
        </>
      )}
    </main>
  );
}
