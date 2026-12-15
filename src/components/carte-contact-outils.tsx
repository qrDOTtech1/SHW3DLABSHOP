"use client";
import { useEffect, useState } from "react";
import { PhoneCall, QrCode, Share2, X } from "lucide-react";
import { TEXTES, type Langue } from "@/lib/contact";

/** Envoie chaque clic sur un bouton marqué data-a aux statistiques de la carte (sans ralentir le visiteur). */
export function SuiviClics({ code }: { code: string }) {
  useEffect(() => {
    const surClic = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest?.("[data-a]")?.getAttribute("data-a");
      if (a) navigator.sendBeacon?.(`/r/${code}/t?a=${encodeURIComponent(a)}`);
    };
    document.addEventListener("click", surClic, true);
    return () => document.removeEventListener("click", surClic, true);
  }, [code]);
  return null;
}

/** Partager la carte, l'afficher en QR à l'écran, « Me recontacter ». */
export function CarteOutils({ apercu, code, langue, couleur, theme, qrSvg, pageUrl, titre, recontact }: {
  apercu: boolean; code?: string; langue: Langue; couleur: string; theme: string; qrSvg?: string; pageUrl?: string; titre: string; recontact: boolean;
}) {
  const t = TEXTES[langue];
  const [fenetre, setFenetre] = useState<null | "qr" | "recontact">(null);
  const [note, setNote] = useState("");
  const [envoi, setEnvoi] = useState<"" | "en_cours" | "ok" | string>("");
  const sombre = theme === "sombre";
  const bouton = "flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full border text-xs font-medium";
  const styleBouton = { borderColor: `${couleur}55`, color: sombre ? "#f5f5f7" : couleur };

  async function partager() {
    if (apercu || !pageUrl) return;
    navigator.sendBeacon?.(`/r/${code}/t?a=partage`);
    try {
      if (navigator.share) await navigator.share({ title: titre, url: pageUrl });
      else { await navigator.clipboard.writeText(pageUrl); setNote(t.copie); setTimeout(() => setNote(""), 2500); }
    } catch { /* partage annulé */ }
  }

  async function envoyer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setEnvoi("en_cours");
    const r = await fetch(`/r/${code}/recontact`, { method: "POST", body: new FormData(e.currentTarget) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    setEnvoi(r?.ok ? "ok" : (j.error ?? "Envoi impossible, réessayez."));
  }

  const champ = `h-10 w-full rounded-lg border px-3 text-sm outline-none ${sombre ? "border-white/15 bg-white/5" : "border-neutral-200 bg-white"}`;
  return (
    <>
      <div className="mt-2 flex gap-2">
        <button type="button" onClick={partager} className={bouton} style={styleBouton}><Share2 className="h-3.5 w-3.5" /> {t.partager}</button>
        {(qrSvg || apercu) && <button type="button" onClick={() => !apercu && setFenetre("qr")} className={bouton} style={styleBouton}><QrCode className="h-3.5 w-3.5" /> {t.qr}</button>}
      </div>
      {recontact && <button type="button" onClick={() => !apercu && setFenetre("recontact")} className={`${bouton} mt-2 w-full`} style={styleBouton}><PhoneCall className="h-3.5 w-3.5" /> {t.recontacter}</button>}
      {note && <p className="mt-2 text-xs opacity-70">{note}</p>}

      {fenetre && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 sm:items-center" onClick={() => setFenetre(null)}>
          <div className={`relative w-full max-w-sm rounded-2xl p-5 text-left ${sombre ? "bg-[#1c1c1e] text-[#f5f5f7]" : "bg-white text-[#1d1d1f]"}`} onClick={(e) => e.stopPropagation()}>
            <button type="button" aria-label={t.fermer} onClick={() => setFenetre(null)} className="absolute right-3 top-3 opacity-60"><X className="h-5 w-5" /></button>
            {fenetre === "qr" && qrSvg && (
              <div className="text-center">
                <p className="font-semibold">{titre}</p>
                <div className="mx-auto mt-3 w-60 rounded-xl bg-white p-3" dangerouslySetInnerHTML={{ __html: qrSvg }} />
                <p className="mt-3 text-xs opacity-70">{t.qrAide}</p>
              </div>
            )}
            {fenetre === "recontact" && (envoi === "ok" ? (
              <p className="py-6 text-center text-sm">{t.envoye}</p>
            ) : (
              <form onSubmit={envoyer} className="space-y-2.5">
                <p className="font-semibold">{t.recontacter}</p>
                <p className="text-xs opacity-70">{t.recontacterAide}</p>
                <input name="nom" required maxLength={80} placeholder={t.votreNom} className={champ} />
                <input name="coordonnee" required maxLength={120} placeholder={t.votreTel} className={champ} />
                <textarea name="message" maxLength={500} rows={3} placeholder={t.votreMessage} className={`${champ} h-auto py-2`} />
                <input name="site_web" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
                {envoi && envoi !== "en_cours" && <p className="text-xs text-red-500">{envoi}</p>}
                <button disabled={envoi === "en_cours"} className="h-10 w-full rounded-full text-sm font-semibold text-white disabled:opacity-60" style={{ background: couleur }}>{t.envoyer}</button>
              </form>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
