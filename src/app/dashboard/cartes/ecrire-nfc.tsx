"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui";

type NdefWriter = { write: (m: { records: { recordType: string; data: string }[] }) => Promise<void>; makeReadOnly?: () => Promise<void> };
declare global { interface Window { NDEFReader?: new () => NdefWriter } }

/**
 * Écrit le lien court dans une puce NFC depuis un téléphone Android (Web NFC : Chrome ou Edge, en HTTPS).
 * On écrit toujours shw3d.pro/r/<code> : la destination se change côté serveur, la puce ne change jamais.
 */
export function EcrireNfc({ cartes, base }: { cartes: { code: string; libelle: string }[]; base: string }) {
  const [compatible, setCompatible] = useState<boolean | null>(null);
  const [code, setCode] = useState(cartes[0]?.code ?? "");
  const [verrou, setVerrou] = useState(false);
  const [etat, setEtat] = useState<{ t: "info" | "ok" | "err"; m: string } | null>(null);
  useEffect(() => setCompatible(typeof window !== "undefined" && "NDEFReader" in window && window.isSecureContext), []);
  const url = `${base}/r/${code}`;

  async function ecrire() {
    if (!window.NDEFReader || !/^[a-z0-9]{4,16}$/.test(code)) return;
    if (verrou && !confirm("Verrouiller la puce la rend définitivement non réinscriptible. Continuer ?")) return;
    const ndef = new window.NDEFReader();
    try {
      setEtat({ t: "info", m: "Approchez la puce du dos du téléphone…" });
      await ndef.write({ records: [{ recordType: "url", data: url }] });
      if (verrou) {
        if (!ndef.makeReadOnly) throw new Error("Ce navigateur ne sait pas verrouiller les puces.");
        setEtat({ t: "info", m: "Lien écrit. Gardez la puce contre le téléphone pour la verrouiller…" });
        await ndef.makeReadOnly();
      }
      setEtat({ t: "ok", m: `Écrit : ${url}${verrou ? " (puce verrouillée)" : ""}. Testez en scannant la carte.` });
    } catch (e) {
      const n = (e as Error).name;
      setEtat({ t: "err", m: n === "NotAllowedError" ? "Autorisation NFC refusée : autorisez le NFC pour ce site dans Chrome."
        : n === "NotSupportedError" ? "Cette puce n'accepte pas l'écriture (déjà verrouillée ou format non NDEF)."
        : n === "NetworkError" ? "La puce s'est éloignée pendant l'écriture : recommencez sans bouger."
        : `Écriture impossible : ${(e as Error).message}` });
    }
  }

  if (compatible === false) {
    return (
      <div className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">
        Ce navigateur ne peut pas écrire de puce NFC. Ouvrez cette page sur un téléphone <strong>Android</strong> avec
        <strong> Chrome</strong> (ou Edge), sur le site en <strong>https</strong>, NFC activé. iPhone et ordinateurs ne le permettent pas.
        <p className="mt-2 font-mono text-xs">Lien à écrire : {url}</p>
      </div>
    );
  }
  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <select value={code} onChange={(e) => setCode(e.target.value)} className="h-10 min-w-0 flex-1 rounded-md border bg-background px-2">
          {cartes.map((c) => <option key={c.code} value={c.code}>{c.libelle}</option>)}
        </select>
        <input value={code} onChange={(e) => setCode(e.target.value.trim().toLowerCase())} placeholder="ou un code" className="h-10 w-36 rounded-md border bg-background px-2 font-mono" />
      </div>
      <p className="font-mono text-xs text-muted-foreground">{url}</p>
      <label className="flex items-center gap-2 text-xs">
        <input type="checkbox" checked={verrou} onChange={(e) => setVerrou(e.target.checked)} />
        Verrouiller la puce en lecture seule (définitif ; inutile puisque la destination se change côté serveur)
      </label>
      <Button type="button" onClick={ecrire} disabled={!compatible || !code}>Écrire la puce</Button>
      {etat && <p className={etat.t === "ok" ? "text-emerald-600" : etat.t === "err" ? "text-destructive" : "text-muted-foreground"}>{etat.m}</p>}
    </div>
  );
}
