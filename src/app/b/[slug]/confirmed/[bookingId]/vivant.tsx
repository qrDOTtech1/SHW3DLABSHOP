"use client";
import * as React from "react";
import { useFormStatus } from "react-dom";
import { useTheme } from "next-themes";
import s from "./confirmed.module.css";

/** Photo exacte de la commande. Pas encore prête : on le dit et on la surveille, sans jamais montrer l'objet de quelqu'un d'autre. */
export function Photo({ hash, pret, rate, dos, nom }: { hash: string; pret: boolean; rate: boolean; dos: boolean; nom: string }) {
  const [e, setE] = React.useState(pret ? "pret" : rate ? "rate" : "attente"), [aDos, setDos] = React.useState(dos), [vue, setVue] = React.useState("trois_quarts");
  React.useEffect(() => {
    if (e !== "attente") return;
    let m: ReturnType<typeof setTimeout>, fini = false; const debut = Date.now();
    const voir = async () => {
      try {
        const r = await (await fetch(`/api/nfc/render/${hash}`, { cache: "no-store" })).json();
        if (fini) return;
        if (r.status === "done") { setDos(Boolean(r.dos)); return setE("pret"); }
        if (r.status === "failed") return setE("rate");
      } catch { /* réseau coupé un instant */ }
      if (!fini && Date.now() - debut < 20 * 60e3) m = setTimeout(voir, Date.now() - debut < 120e3 ? 4000 : 15000);
    };
    m = setTimeout(voir, 2500);
    return () => { fini = true; clearTimeout(m); };
  }, [e, hash]);
  if (e !== "pret") return <div className={s.attente} role="status">
    {e === "attente" ? <><b>La photo de votre objet se prépare.</b><span>Elle s&apos;affichera ici toute seule.</span></> : <><b>La photo n&apos;est pas disponible.</b><span>Cela ne change rien à votre commande : votre dessin est bien enregistré.</span></>}
  </div>;
  const vues = [["trois_quarts", "Vue générale"], ["face", "De face"], ...(aDos ? [["dos", "Le dos"]] : [])];
  return <div className={s.photo}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={`/api/nfc/render/${hash}/${vue}`} alt={`Photo de votre commande : ${nom}`} width={1200} height={900} onError={() => (vue === "trois_quarts" ? setE("rate") : setVue("trois_quarts"))} />
    <div className={s.vues} role="group" aria-label="Autres vues">{vues.map(([k, t]) => <button key={k} type="button" aria-pressed={vue === k} onClick={() => setVue(k)}>{t}</button>)}</div>
  </div>;
}

export function Payer({ children }: { children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return <button className={s.bt} type="submit" disabled={pending}>{pending ? "Un instant…" : children}</button>;
}

/** Commande terminée : sa clé d'essai est rangée dans la liste que lit le configurateur (CLE_FINIS, vitrine/sources/creer/etat.js).
 *  Le dessin reste, et il pourra être recommandé avec une clé neuve, même depuis un autre onglet. */
export function Rangement({ cle }: { cle: string }) {
  React.useEffect(() => {
    try {
      const l = JSON.parse(localStorage.getItem("shw-creer-finis") || "[]"), finis: string[] = Array.isArray(l) ? l : [];
      if (!finis.includes(cle)) localStorage.setItem("shw-creer-finis", JSON.stringify([...finis, cle].slice(-20)));
    } catch { /* stockage refusé */ }
  }, [cle]);
  return null;
}

export function Theme() {
  const { resolvedTheme, setTheme } = useTheme(), [la, setLa] = React.useState(false);
  React.useEffect(() => setLa(true), []);
  const clair = la && resolvedTheme === "light";
  return <button type="button" className={s.theme} onClick={() => setTheme(clair ? "dark" : "light")}>{clair ? "Fond sombre" : "Fond clair"}</button>;
}
