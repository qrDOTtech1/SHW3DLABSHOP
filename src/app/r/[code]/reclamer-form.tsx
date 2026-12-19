"use client";
import { useActionState } from "react";
import { reclamerCarte } from "./actions";

/** Page d'une carte offerte non encore personnalisée. */
export function ReclamerForm({ code, limite, destinataire, logoSrc }: { code: string; limite: string; destinataire?: string | null; logoSrc?: string | null }) {
  const [state, action, pending] = useActionState(reclamerCarte, null);
  const champ = "h-11 w-full rounded-lg border border-neutral-200 bg-white px-3 text-sm outline-none focus:border-neutral-400";
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center bg-[#f4f3f0] px-6 py-10 text-[#1d1d1f]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {logoSrc && <img src={logoSrc} alt="" className="mb-4 h-20 w-20 rounded-2xl bg-white object-contain p-1.5 shadow-sm" />}
      <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">SHW3D</p>
      {destinataire ? (
        <h1 className="mt-1 text-2xl font-bold leading-tight">Bonjour. Cette carte vous a été offerte par SHW3D.
          <span className="mt-1 block text-lg font-semibold text-neutral-700">Si vous êtes bien {destinataire}, personnalisez-la en 2 minutes.</span></h1>
      ) : (
        <h1 className="mt-1 text-2xl font-bold leading-tight">Cette carte vous est offerte : personnalisez-la</h1>
      )}
      <p className="mt-2 text-sm text-neutral-600">
        Elle deviendra votre carte de visite : vos clients l&apos;approchent de leur téléphone, touchent la notification et arrivent sur votre fiche
        (appeler, WhatsApp, avis Google, horaires…). Trois mois de modifications offerts.
      </p>
      {state?.success ? (
        <p className="mt-6 rounded-xl bg-white p-4 text-sm">{state.success}</p>
      ) : (
        <form action={action} className="mt-6 space-y-3">
          <input type="hidden" name="code" value={code} />
          <input name="reclamation" required autoComplete="off" autoCapitalize="characters" placeholder="Code de la carte (ex. K7M2Q9X)"
            className={`${champ} font-mono tracking-widest`} />
          <input name="nom" required maxLength={80} placeholder="Votre nom" className={champ} />
          <input name="email" type="email" required maxLength={120} placeholder="Votre email" className={champ} />
          {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
          <button disabled={pending} className="h-11 w-full rounded-full bg-[#1d1d1f] text-sm font-semibold text-white disabled:opacity-60">
            Recevoir mon lien pour la personnaliser
          </button>
          <p className="text-center text-xs text-neutral-500">
            À personnaliser avant le {limite}. Sans le code, la carte ne peut pas être attribuée.
          </p>
        </form>
      )}
    </main>
  );
}
