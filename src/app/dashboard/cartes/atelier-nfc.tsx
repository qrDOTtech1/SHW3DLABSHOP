"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  cartesDuLot, chercher, codeDepuisLien, deciderAction, libelleCarte, libelleStatut, LOT_COMMANDES, LOT_TOUTES,
  nomCourt, progression, statutPuce, TEXTES, type CarteAtelier, type ContenuPuce, diagnosticNfc } from "@/lib/nfc-atelier";
import { enregistrerPuce } from "./actions";

/* ---------- Web NFC et BarcodeDetector (types minimaux, pas dans lib.dom) ---------- */
type NdefRecord = { recordType: string; data?: DataView; encoding?: string };
type NdefEvent = { message: { records: NdefRecord[] } };
type Ndef = {
  scan: (o?: { signal?: AbortSignal }) => Promise<void>;
  write: (m: { records: { recordType: string; data: string }[] }, o?: { signal?: AbortSignal; overwrite?: boolean }) => Promise<void>;
  makeReadOnly?: (o?: { signal?: AbortSignal }) => Promise<void>;
  onreading: ((e: NdefEvent) => void) | null;
  onreadingerror: (() => void) | null;
};
type Detecteur = { detect: (s: CanvasImageSource | ImageBitmap) => Promise<{ rawValue: string }[]> };
type Fenetre = Window & { NDEFReader?: new () => Ndef; BarcodeDetector?: new (o?: { formats: string[] }) => Detecteur };
const fen = () => window as Fenetre;

/** Texte des enregistrements lus (liens et textes) ; null = puce vide. */
function contenuDe(e: NdefEvent | null): ContenuPuce {
  if (!e) return null;
  const liens = e.message.records.flatMap((r) => {
    if (!r.data) return [];
    if (r.recordType === "url" || r.recordType === "absolute-url") return [new TextDecoder().decode(r.data)];
    if (r.recordType === "text") { try { return [new TextDecoder(r.encoding || "utf-8").decode(r.data)]; } catch { return []; } }
    return [];
  });
  return liens.length ? { liens } : null;
}

class Delai extends Error {}
/** Attend la prochaine puce présentée pendant un scan en cours. Une puce illisible (non formatée) compte comme vide. */
function attendrePuce(ndef: Ndef, signal: AbortSignal, ms: number): Promise<ContenuPuce> {
  return new Promise((ok, ko) => {
    const t = setTimeout(() => ko(new Delai()), ms);
    signal.addEventListener("abort", () => { clearTimeout(t); ko(new DOMException("annulé", "AbortError")); }, { once: true });
    ndef.onreading = (e) => { clearTimeout(t); ok(contenuDe(e)); };
    ndef.onreadingerror = () => { clearTimeout(t); ok(null); };
  });
}

function messageErreur(e: unknown) {
  if (e instanceof Delai) return TEXTES.erreurs.delai;
  const n = (e as Error)?.name;
  if (n === "NotAllowedError") return TEXTES.erreurs.refus;
  if (n === "NotSupportedError") return TEXTES.erreurs.nonSupporte;
  if (n === "NotReadableError") return TEXTES.erreurs.indispo;
  if (n === "NetworkError") return TEXTES.erreurs.bouge;
  return TEXTES.erreurs.autre((e as Error)?.message ?? String(e));
}

const vibrer = (p: number | number[]) => { try { navigator.vibrate?.(p); } catch { /* sans vibreur */ } };

type Phase =
  | { t: "pret" }
  | { t: "lecture" } | { t: "ecriture" } | { t: "relecture" }
  | { t: "conflit"; codeActuel: string; confirmer: boolean }
  | { t: "ok"; m: string } | { t: "err"; m: string };

type Verif = { t: "attente" } | { t: "resultat"; contenu: ContenuPuce } | { t: "err"; m: string } | null;

type Lot = { cle: string; titre: string; sousTitre?: string };

export function AtelierNfc({ cartes: initiales, base, lotInitial, nomsLots, codeInitial = null }: {
  cartes: CarteAtelier[]; base: string; lotInitial: string | null; nomsLots: Record<string, string>;
  /** carte ouverte directement depuis sa fiche (« Ouvrir dans l'Atelier NFC ») */
  codeInitial?: string | null;
}) {
  const [nfc, setNfc] = useState<boolean | null>(null);
  const [qrDispo, setQrDispo] = useState<boolean | null>(null);
  const [cartes, setCartes] = useState(initiales);
  const [lot, setLot] = useState<string | null>(lotInitial);
  const [q, setQ] = useState("");
  const [restantes, setRestantes] = useState(false);
  const [code, setCode] = useState<string | null>(codeInitial);  // carte choisie (rien par défaut)
  const [parQr, setParQr] = useState(false);                     // identifiée par son QR
  const [qrScanne, setQrScanne] = useState<string | null>(null); // dernier QR lu (pour « Vérifier une carte »)
  const [phase, setPhase] = useState<Phase>({ t: "pret" });
  const [verif, setVerif] = useState<Verif>(null);
  const [camera, setCamera] = useState(false);
  const [avertQr, setAvertQr] = useState<string | null>(null);
  const [avance, setAvance] = useState(false);
  const [verrou, setVerrou] = useState<0 | 1 | 2>(0);
  const ctrl = useRef<AbortController | null>(null);
  const fichier = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setNfc("NDEFReader" in window && window.isSecureContext);
    setQrDispo("BarcodeDetector" in window);
    return () => ctrl.current?.abort();
  }, []);
  useEffect(() => { setCartes(initiales); }, [initiales]);

  const parCode = useMemo(() => new Map(cartes.map((c) => [c.code, c])), [cartes]);
  const carte = code ? parCode.get(code) ?? null : null;
  const url = (c: string) => `${base}/r/${c}`;

  /* ---------- lots ---------- */
  const lots: Lot[] = useMemo(() => {
    const noms = [...new Set(cartes.map((c) => c.lot).filter((l): l is string => !!l))];
    return [
      ...(cartes.some((c) => c.aFabriquer) ? [{ cle: LOT_COMMANDES, titre: "Commandes à fabriquer" }] : []),
      ...noms.map((l) => nomsLots[l] ? { cle: l, titre: `Tournée : ${nomsLots[l]}`, sousTitre: l } : { cle: l, titre: l }),
      { cle: LOT_TOUTES, titre: "Toutes les cartes" },
    ];
  }, [cartes, nomsLots]);
  const titreLot = (cle: string) => lots.find((l) => l.cle === cle)?.titre ?? cle;

  function choisirLot(cle: string | null) {
    setLot(cle); setQ(""); setRestantes(false); fermer();
    const u = new URL(window.location.href);
    if (cle) u.searchParams.set("lot", cle); else u.searchParams.delete("lot");
    window.history.replaceState(null, "", u);
  }

  const duLot = lot ? cartesDuLot(cartes, lot) : [];
  const prog = progression(duLot);
  const visibles = chercher(duLot, q).filter((c) => !restantes || statutPuce(c) === "a-ecrire");

  /* ---------- sélection ---------- */
  function choisir(c: string, viaQr: boolean) {
    ctrl.current?.abort();
    setCode(c); setParQr(viaQr); setPhase({ t: "pret" }); setVerif(null); setAvance(false); setVerrou(0);
  }
  function fermer() {
    ctrl.current?.abort();
    setCode(null); setPhase({ t: "pret" }); setVerif(null); setAvance(false); setVerrou(0);
  }
  function majLocale(c: string, d: Partial<CarteAtelier>) {
    setCartes((l) => l.map((x) => (x.code === c ? { ...x, ...d } : x)));
  }

  /* ---------- QR ---------- */
  function qrLu(texte: string) {
    setCamera(false);
    const c = codeDepuisLien(texte);
    if (!c) { setAvertQr(TEXTES.carte.qrPasCarte); vibrer(300); return; }
    setQrScanne(c);
    if (verif) { setAvertQr(null); return; }  // en mode vérification, le QR sert seulement de référence
    if (!parCode.has(c)) { setAvertQr(TEXTES.carte.qrInconnu(c)); vibrer(300); return; }
    setAvertQr(null); vibrer(60);
    choisir(c, true);
  }
  async function qrDepuisPhoto(f: File | undefined) {
    if (!f) return;
    const BD = fen().BarcodeDetector;
    if (!BD) return;
    try {
      const img = await createImageBitmap(f);
      const r = await new BD({ formats: ["qr_code"] }).detect(img);
      if (r[0]) qrLu(r[0].rawValue); else setAvertQr(TEXTES.carte.qrPhotoRate);
    } catch { setAvertQr(TEXTES.carte.qrPhotoIllisible); }
    if (fichier.current) fichier.current.value = "";
  }

  /* ---------- écriture guidée ---------- */
  async function ecrire(forcerSur?: string) {
    const N = fen().NDEFReader;
    if (!N || !carte) return;
    const cible = carte.code;
    ctrl.current?.abort();
    const ac = new AbortController(); ctrl.current = ac;
    const ndef = new N();
    try {
      setPhase({ t: "lecture" });
      await ndef.scan({ signal: ac.signal });
      const avant = await attendrePuce(ndef, ac.signal, 15000);
      const d = deciderAction(avant, cible);
      if (d.action === "conflit" && d.codeActuel !== forcerSur) {
        ac.abort(); vibrer([200, 100, 200]);
        setPhase({ t: "conflit", codeActuel: d.codeActuel, confirmer: false }); return;
      }
      if (d.action === "deja-ok") {
        ac.abort();
        const r = await enregistrerPuce(cible, "verifiee");
        if ("ok" in r) majLocale(cible, { puceVerifieeLe: r.le, puceEcriteLe: carte.puceEcriteLe ?? r.le });
        vibrer([80, 60, 80]);
        setPhase({ t: "ok", m: TEXTES.ecrire.dejaOk(nomCourt(carte)) + ("error" in r ? TEXTES.ecrire.nonEnregistre(r.error) : "") }); return;
      }
      setPhase({ t: "ecriture" });
      await ndef.write({ records: [{ recordType: "url", data: url(cible) }] }, { signal: ac.signal, overwrite: true });
      setPhase({ t: "relecture" });
      const apres = await attendrePuce(ndef, ac.signal, 20000);
      ac.abort();
      const lus = apres?.liens ?? [];
      if (lus.length === 1 && codeDepuisLien(lus[0]) === cible) {
        const r = await enregistrerPuce(cible, "ecrite-verifiee");
        if ("ok" in r) majLocale(cible, { puceEcriteLe: r.le, puceEcritePar: r.par, puceVerifieeLe: r.le });
        vibrer([80, 60, 80]);
        setPhase({ t: "ok", m: TEXTES.ecrire.succes(nomCourt(carte)) + ("error" in r ? TEXTES.ecrire.nonEnregistre(r.error) : "") });
      } else {
        vibrer(400);
        const trouve = lus.map(codeDepuisLien).find(Boolean);
        setPhase({ t: "err", m: lus.length === 0 ? TEXTES.ecrire.releVide
          : trouve ? TEXTES.ecrire.releAutre(parCode.get(trouve) ? nomCourt(parCode.get(trouve)!) : trouve)
          : TEXTES.ecrire.releBizarre });
      }
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return;
      ac.abort(); vibrer(400);
      setPhase({ t: "err", m: messageErreur(e) });
    }
  }

  /* ---------- verrouillage (options avancées) ---------- */
  async function verrouiller() {
    const N = fen().NDEFReader;
    if (!N || !carte) return;
    ctrl.current?.abort();
    const ac = new AbortController(); ctrl.current = ac;
    const ndef = new N();
    try {
      if (!new N().makeReadOnly) throw new Error("ce navigateur ne sait pas verrouiller les puces");
      setPhase({ t: "lecture" });
      await ndef.scan({ signal: ac.signal });
      const lu = await attendrePuce(ndef, ac.signal, 15000);
      if (deciderAction(lu, carte.code).action !== "deja-ok") {
        ac.abort(); setVerrou(0);
        setPhase({ t: "err", m: TEXTES.verrou.refus }); return;
      }
      await ndef.makeReadOnly!({ signal: ac.signal });
      ac.abort(); setVerrou(0); vibrer([80, 60, 80]);
      setPhase({ t: "ok", m: TEXTES.verrou.fait(nomCourt(carte)) });
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return;
      ac.abort(); setVerrou(0);
      setPhase({ t: "err", m: messageErreur(e) });
    }
  }

  /* ---------- vérifier une carte ---------- */
  async function verifier() {
    const N = fen().NDEFReader;
    if (!N) return;
    ctrl.current?.abort();
    setCode(null);
    const ac = new AbortController(); ctrl.current = ac;
    const ndef = new N();
    try {
      setVerif({ t: "attente" });
      await ndef.scan({ signal: ac.signal });
      const lu = await attendrePuce(ndef, ac.signal, 20000);
      ac.abort();
      setVerif({ t: "resultat", contenu: lu });
      const c = lu?.liens.map(codeDepuisLien).find(Boolean);
      if (c && qrScanne && c === qrScanne && parCode.has(c)) {
        const r = await enregistrerPuce(c, "verifiee");
        if ("ok" in r) majLocale(c, { puceVerifieeLe: r.le, puceEcriteLe: parCode.get(c)!.puceEcriteLe ?? r.le });
        vibrer([80, 60, 80]);
      } else vibrer(c && qrScanne && c !== qrScanne ? 400 : 60);
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return;
      ac.abort(); setVerif({ t: "err", m: messageErreur(e) });
    }
  }

  /* ---------- rendu ---------- */
  const occupe = phase.t === "lecture" || phase.t === "ecriture" || phase.t === "relecture";
  const gros = "flex min-h-14 w-full items-center justify-center rounded-lg px-4 text-base font-semibold disabled:opacity-50";

  const boutonsQr = qrDispo ? (
    <div className="grid gap-2">
      <button type="button" className={`${gros} bg-primary text-primary-foreground`} onClick={() => { setAvertQr(null); setCamera(true); }}>
        {TEXTES.carte.boutonQr}
      </button>
      <button type="button" className="min-h-12 text-sm underline" onClick={() => fichier.current?.click()}>
        {TEXTES.carte.photoQr}
      </button>
      <input ref={fichier} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => qrDepuisPhoto(e.target.files?.[0])} />
    </div>
  ) : qrDispo === false ? (
    <p className="rounded-md bg-muted p-3 text-sm">{TEXTES.carte.qrIndispo}</p>
  ) : null;

  return (
    <div className="space-y-4 text-sm">
      {nfc === false && (
        <div className="rounded-md bg-amber-50 p-3 text-amber-900">{TEXTES.navigateur}
          <p className="mt-2 font-semibold">{diagnosticNfc(navigator.userAgent, window.isSecureContext)}</p>
          <p className="mt-1 break-all font-mono text-[10px] opacity-60">{navigator.userAgent}</p></div>
      )}

      {camera && <ScannerQr onLu={qrLu} onFermer={() => setCamera(false)} onErreur={(m) => { setCamera(false); setAvertQr(m); }} />}

      {!lot ? (
        <div className="space-y-2">
          <Etape titre={TEXTES.lots.titre} consigne={TEXTES.lots.consigne} />
          {lots.map((l) => {
            const p = progression(cartesDuLot(cartes, l.cle));
            return (
              <button key={l.cle} type="button" onClick={() => choisirLot(l.cle)}
                className="flex min-h-14 w-full items-center justify-between gap-3 rounded-lg border bg-background px-4 py-3 text-left hover:bg-muted">
                <span className="min-w-0">
                  <span className="block truncate text-base font-semibold">{l.titre}</span>
                  {l.sousTitre && <span className="block truncate text-xs text-muted-foreground">{l.sousTitre}</span>}
                </span>
                <span className={`shrink-0 rounded-full px-2 py-1 text-xs ${p.total && p.restantes === 0 ? "bg-emerald-100 text-emerald-800" : "bg-muted"}`}>
                  {p.faites} / {p.total}
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="space-y-3">
          <button type="button" className="min-h-12 text-sm text-muted-foreground underline" onClick={() => choisirLot(null)}>← Tous les lots</button>
          <div>
            <h3 className="text-lg font-bold leading-tight">{titreLot(lot)}</h3>
            <div className="mt-2 flex items-center gap-3">
              <div className="h-3 flex-1 overflow-hidden rounded-full bg-muted">
                <div className="h-full bg-emerald-500" style={{ width: `${prog.total ? (prog.faites * 100) / prog.total : 0}%` }} />
              </div>
              <span className="shrink-0 font-semibold">{prog.texte}</span>
            </div>
          </div>

          {prog.total > 0 && prog.restantes === 0 && <Etat couleur="vert">{TEXTES.fini(prog.total)}</Etat>}
          <Etape titre={TEXTES.carte.titre} consigne={qrDispo === false ? TEXTES.carte.liste : TEXTES.carte.consigne} />
          {boutonsQr}
          {avertQr && <p className="rounded-md bg-red-50 p-3 font-medium text-red-800">{avertQr}</p>}

          {nfc && (
            <button type="button" className={`${gros} border`} onClick={verifier}>{TEXTES.verifier.bouton}</button>
          )}

          <div className="flex gap-2">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher : commerce, ville ou code"
              className="h-12 min-w-0 flex-1 rounded-md border bg-background px-3 text-base" />
            <button type="button" onClick={() => setRestantes((r) => !r)}
              className={`h-12 shrink-0 rounded-md border px-3 text-sm font-medium ${restantes ? "bg-primary text-primary-foreground" : ""}`}>
              Restantes ({prog.restantes})
            </button>
          </div>

          <ul className="space-y-2 pb-80">
            {visibles.map((c) => {
              const l = libelleCarte(c); const s = statutPuce(c);
              return (
                <li key={c.code}>
                  <button type="button" onClick={() => choisir(c.code, false)} disabled={c.suspendu}
                    className={`flex min-h-16 w-full items-center justify-between gap-3 rounded-lg border px-4 py-3 text-left disabled:opacity-50 ${code === c.code ? "border-primary ring-2 ring-primary" : "bg-background"}`}>
                    <span className="min-w-0">
                      <span className="block truncate text-base font-semibold">{l.titre}</span>
                      {l.detail && <span className="block truncate text-muted-foreground">{l.detail}</span>}
                      <span className="block font-mono text-xs text-muted-foreground">{c.code}{c.suspendu ? " · désactivée" : ""}</span>
                    </span>
                    <span className={`shrink-0 rounded-full px-2 py-1 text-xs ${s === "verifiee" ? "bg-emerald-100 text-emerald-800" : s === "ecrite" ? "bg-sky-100 text-sky-800" : "bg-amber-100 text-amber-900"}`}>
                      {libelleStatut(c)}
                    </span>
                  </button>
                </li>
              );
            })}
            {visibles.length === 0 && <li className="py-4 text-muted-foreground">{restantes ? "Toutes les puces de ce lot sont écrites." : "Aucune carte."}</li>}
          </ul>
        </div>
      )}

      {/* ---------- panneau bas : carte choisie ---------- */}
      {carte && (
        <div className="fixed inset-x-0 bottom-0 z-40 max-h-[85vh] overflow-y-auto rounded-t-2xl border-t bg-background p-4 shadow-2xl">
          <div className="mx-auto max-w-lg space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xl font-bold leading-tight">{libelleCarte(carte).titre}</p>
                {libelleCarte(carte).detail && <p className="text-muted-foreground">{libelleCarte(carte).detail}</p>}
                <p className="font-mono text-xs text-muted-foreground">{url(carte.code)}</p>
                <p className="mt-1 text-xs">{libelleStatut(carte)}{carte.lot && lot === LOT_TOUTES ? ` · ${carte.lot}` : ""}</p>
              </div>
              <button type="button" onClick={fermer} className="h-12 shrink-0 rounded-md border px-3">Fermer</button>
            </div>
            {parQr ? <p className="rounded-md bg-emerald-50 p-2 text-emerald-800">{TEXTES.carte.parQr}</p>
              : <p className="rounded-md bg-amber-50 p-2 text-amber-900">{TEXTES.carte.parListe}</p>}
            {nfc && <Etape titre={TEXTES.ecrire.titre} consigne={TEXTES.ecrire.lecture} />}

            {phase.t === "lecture" && <Etat couleur="bleu">{TEXTES.ecrire.lecture}</Etat>}
            {phase.t === "ecriture" && <Etat couleur="bleu">{TEXTES.ecrire.ecriture}</Etat>}
            {phase.t === "relecture" && <Etat couleur="bleu">{TEXTES.ecrire.relecture}</Etat>}
            {phase.t === "ok" && <Etat couleur="vert">{phase.m}</Etat>}
            {phase.t === "err" && <Etat couleur="rouge">{phase.m}</Etat>}
            {phase.t === "conflit" && (() => {
              const autre = parCode.get(phase.codeActuel);
              return (
                <div className="space-y-2 rounded-lg border-2 border-red-500 bg-red-50 p-3 text-red-900">
                  <p className="text-base font-bold">{TEXTES.ecrire.conflit(autre ? nomCourt(autre) : phase.codeActuel)}</p>
                  <p>{TEXTES.ecrire.conflitAide}</p>
                  {!phase.confirmer ? (
                    <button type="button" className={`${gros} border border-red-500 bg-white`} onClick={() => setPhase({ ...phase, confirmer: true })}>{TEXTES.ecrire.remplacer}</button>
                  ) : (
                    <button type="button" className={`${gros} bg-red-600 text-white`} onClick={() => ecrire(phase.codeActuel)}>
                      {TEXTES.ecrire.remplacerOui(autre ? nomCourt(autre) : phase.codeActuel, nomCourt(carte))}
                    </button>
                  )}
                </div>
              );
            })()}

            {nfc && phase.t !== "conflit" && (
              <button type="button" disabled={occupe} onClick={() => ecrire()} className={`${gros} bg-primary text-primary-foreground`}>
                {occupe ? "En cours…" : phase.t === "err" ? TEXTES.ecrire.reessayer : phase.t === "ok" ? TEXTES.ecrire.encore : TEXTES.ecrire.bouton}
              </button>
            )}
            {occupe && <button type="button" className="min-h-12 w-full text-sm underline" onClick={() => { ctrl.current?.abort(); setPhase({ t: "pret" }); }}>Annuler</button>}

            {nfc && (
              <details open={avance} onToggle={(e) => { setAvance((e.target as HTMLDetailsElement).open); setVerrou(0); }} className="rounded-md border p-3">
                <summary className="min-h-10 cursor-pointer text-sm text-muted-foreground">{TEXTES.verrou.resume}</summary>
                <div className="mt-2 space-y-2">
                  <p className="text-xs text-muted-foreground">{TEXTES.verrou.explication}</p>
                  {verrou === 0 && <button type="button" className="min-h-12 w-full rounded-md border px-3" onClick={() => setVerrou(1)}>{TEXTES.verrou.bouton}</button>}
                  {verrou === 1 && (
                    <div className="space-y-2">
                      <p className="font-medium text-red-800">{TEXTES.verrou.attention}</p>
                      <button type="button" className="min-h-12 w-full rounded-md bg-red-600 px-3 font-semibold text-white" onClick={() => { setVerrou(2); verrouiller(); }}>
                        {TEXTES.verrou.oui(nomCourt(carte))}
                      </button>
                      <button type="button" className="min-h-12 w-full text-sm underline" onClick={() => setVerrou(0)}>Annuler</button>
                    </div>
                  )}
                </div>
              </details>
            )}
          </div>
        </div>
      )}

      {/* ---------- panneau bas : vérifier une carte ---------- */}
      {verif && !carte && (
        <div className="fixed inset-x-0 bottom-0 z-40 max-h-[85vh] overflow-y-auto rounded-t-2xl border-t bg-background p-4 shadow-2xl">
          <div className="mx-auto max-w-lg space-y-3">
            <div className="flex items-center justify-between gap-3">
              <p className="text-lg font-bold">{TEXTES.verifier.titre}</p>
              <button type="button" onClick={() => { ctrl.current?.abort(); setVerif(null); }} className="h-12 rounded-md border px-3">Fermer</button>
            </div>
            {qrScanne && <p className="text-xs text-muted-foreground">QR scanné juste avant : {parCode.get(qrScanne) ? nomCourt(parCode.get(qrScanne)!) : qrScanne}</p>}
            {verif.t === "attente" && <Etat couleur="bleu">{TEXTES.verifier.consigne}</Etat>}
            {verif.t === "err" && <Etat couleur="rouge">{verif.m}</Etat>}
            {verif.t === "resultat" && <ResultatVerif contenu={verif.contenu} parCode={parCode} qr={qrScanne} />}
            {verif.t !== "attente" && <button type="button" className={`${gros} bg-primary text-primary-foreground`} onClick={verifier}>{TEXTES.verifier.encore}</button>}
            {boutonsQr && verif.t !== "attente" && <p className="text-xs text-muted-foreground">{TEXTES.verifier.aide}</p>}
          </div>
        </div>
      )}
    </div>
  );
}

function Etape({ titre, consigne }: { titre: string; consigne: string }) {
  return <div><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{titre}</p><p className="text-base font-medium">{consigne}</p></div>;
}

function Etat({ couleur, children }: { couleur: "vert" | "rouge" | "bleu"; children: React.ReactNode }) {
  const c = couleur === "vert" ? "bg-emerald-600 text-white text-xl" : couleur === "rouge" ? "bg-red-600 text-white text-base" : "bg-sky-50 text-sky-900 text-base";
  return <p role="status" className={`rounded-lg p-4 font-semibold ${c}`}>{children}</p>;
}

function ResultatVerif({ contenu, parCode, qr }: { contenu: ContenuPuce; parCode: Map<string, CarteAtelier>; qr: string | null }) {
  if (!contenu) return <Etat couleur="bleu">{TEXTES.verifier.vide}</Etat>;
  const code = contenu.liens.map(codeDepuisLien).find(Boolean) ?? null;
  const c = code ? parCode.get(code) : undefined;
  return (
    <div className="space-y-2">
      {c ? (
        <div className="rounded-lg border p-3">
          <p className="text-xl font-bold">{libelleCarte(c).titre}</p>
          {libelleCarte(c).detail && <p className="text-muted-foreground">{libelleCarte(c).detail}</p>}
          <p className="font-mono text-xs">{c.code}{c.lot ? ` · lot ${c.lot}` : ""}</p>
          <p className="text-xs">{libelleStatut(c)}</p>
        </div>
      ) : (
        <Etat couleur="rouge">{TEXTES.verifier.inconnu(contenu.liens.join(" · "))}</Etat>
      )}
      {qr && code && (code === qr
        ? <Etat couleur="vert">{TEXTES.verifier.ok}</Etat>
        : <Etat couleur="rouge">{TEXTES.verifier.ko(parCode.get(qr) ? nomCourt(parCode.get(qr)!) : qr)}</Etat>)}
    </div>
  );
}

/** Caméra arrière + BarcodeDetector : se ferme dès qu'un QR est lu. */
function ScannerQr({ onLu, onFermer, onErreur }: { onLu: (t: string) => void; onFermer: () => void; onErreur: (m: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    let flux: MediaStream | null = null; let fini = false; let minuterie: ReturnType<typeof setTimeout> | undefined;
    const BD = fen().BarcodeDetector;
    (async () => {
      if (!BD) { onErreur(TEXTES.carte.qrIndispo); return; }
      try {
        flux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        if (fini) { flux.getTracks().forEach((t) => t.stop()); return; }
        const v = video.current!; v.srcObject = flux; await v.play();
        const det = new BD({ formats: ["qr_code"] });
        const boucle = async () => {
          if (fini) return;
          try {
            if (v.readyState >= 2) {
              const r = await det.detect(v);
              if (r[0] && !fini) { fini = true; onLu(r[0].rawValue); return; }
            }
          } catch { /* image pas prête */ }
          minuterie = setTimeout(boucle, 200);
        };
        boucle();
      } catch {
        onErreur(TEXTES.carte.camera);
      }
    })();
    return () => { fini = true; clearTimeout(minuterie); flux?.getTracks().forEach((t) => t.stop()); };
  }, [onLu, onErreur]);
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black">
      <video ref={video} playsInline muted className="min-h-0 flex-1 object-cover" />
      <div className="space-y-2 p-4">
        <p className="text-center text-white">{TEXTES.carte.viseur}</p>
        <button type="button" onClick={onFermer} className="min-h-14 w-full rounded-lg bg-white text-base font-semibold">Annuler</button>
      </div>
    </div>
  );
}
