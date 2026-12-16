"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Mode, Point } from "@/lib/postal";
import { aFaire, arretPlusProche, compterResultats, lienGoogle, lienWaze, progression, resteAParcourir, RESULTATS, suivant, type Resultat } from "@/lib/tournee";
import { CarteDynamique, type PointCarte } from "../../carte-dynamique";
import { annulerResultat, enregistrerResultat, reporterFin } from "./actions";

export type ArretTournee = {
  id: string; entreprise: string; adresse: string; metier: string; telephone: string; notes: string;
  lat: number | null; lon: number | null; carte: string | null; codeSecret: string | null;
  resultat: Resultat | null; stop: boolean;
  avant: { statut: string; prochaineAction: string | null; distribueLe: string | null; geoEchec: boolean; notes: string };
};

type Op =
  | { k: string; type: "resultat"; prospectId: string; resultat: Resultat; note: string; photo: string | null; quand: string }
  | { k: string; type: "annuler"; prospectId: string }
  | { k: string; type: "reporter"; prospectId: string };

const ORDRE_BOUTONS: Resultat[] = ["remis", "bal", "absent", "refus", "introuvable"];
const fmtKm = (km: number) => `${km.toFixed(1).replace(".", ",")} km`;
const fmtMin = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h ${String(Math.round(m % 60)).padStart(2, "0")}` : `${Math.round(m)} min`);
const lire = <T,>(cle: string, defaut: T): T => { try { const v = localStorage.getItem(cle); return v ? (JSON.parse(v) as T) : defaut; } catch { return defaut; } };
const ecrire = (cle: string, v: unknown) => { try { localStorage.setItem(cle, JSON.stringify(v)); return true; } catch { return false; } };

/** Réduit une photo (1600 px max, JPEG) pour l'envoi et la file hors ligne. */
async function reduirePhoto(f: File): Promise<string> {
  const url = URL.createObjectURL(f);
  try {
    const img = await new Promise<HTMLImageElement>((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = url; });
    const k = Math.min(1, 1600 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.75);
  } finally { URL.revokeObjectURL(url); }
}

/** Applique les envois en attente sur l'état venu du serveur (rechargement hors ligne). */
function appliquer(arrets: ArretTournee[], file: Op[]): ArretTournee[] {
  let out = arrets;
  for (const op of file) {
    if (op.type === "reporter") {
      const a = out.find((x) => x.id === op.prospectId);
      if (a) out = [...out.filter((x) => x.id !== op.prospectId), a];
    } else {
      const initial = arrets.find((x) => x.id === op.prospectId)?.resultat ?? null;
      out = out.map((x) => (x.id === op.prospectId ? { ...x, resultat: op.type === "resultat" ? op.resultat : initial } : x));
    }
  }
  return out;
}

export function EcranTournee({ lot, mode, depart, arretsInitiaux }: { lot: { id: string; nom: string }; mode: Mode; depart: Point | null; arretsInitiaux: ArretTournee[] }) {
  const CLE_FILE = `tournee-file-${lot.id}`, CLE_HIST = `tournee-historique-${lot.id}`;
  const [arrets, setArrets] = useState(arretsInitiaux);
  const [courant, setCourant] = useState(() => Math.max(0, arretsInitiaux.findIndex(aFaire)));
  const [file, setFile] = useState<Op[]>([]);
  const [historique, setHistorique] = useState<{ prospectId: string; index: number; precedent: Resultat | null }[]>([]);
  const [enLigne, setEnLigne] = useState(true);
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pos, setPos] = useState<Point | null>(null);
  const [posCarte, setPosCarte] = useState<Point | null>(null);
  const [suivi, setSuivi] = useState(false);
  const watch = useRef<number | null>(null);
  const envoi = useRef(false);
  const charge = useRef(false);

  // rechargement : file et historique locaux
  useEffect(() => {
    const f = lire<Op[]>(CLE_FILE, []);
    setFile(f);
    setHistorique(lire(CLE_HIST, []));
    if (f.length) {
      const a = appliquer(arretsInitiaux, f);
      setArrets(a);
      setCourant(Math.max(0, a.findIndex(aFaire)));
    }
    setEnLigne(navigator.onLine);
    charge.current = true;
  }, [CLE_FILE, CLE_HIST, arretsInitiaux]);
  useEffect(() => { if (charge.current && !ecrire(CLE_FILE, file)) setMessage("Mémoire du téléphone pleine : envoyez les résultats en attente avant d'ajouter des photos."); }, [CLE_FILE, file]);
  useEffect(() => { if (charge.current) ecrire(CLE_HIST, historique.slice(-50)); }, [CLE_HIST, historique]);

  /** Envoie la file dans l'ordre ; s'arrête à la première erreur réseau (nouvel essai plus tard). */
  const vider = useCallback(async () => {
    if (envoi.current) return;
    envoi.current = true;
    try {
      for (;;) {
        const op = lire<Op[]>(CLE_FILE, [])[0];
        if (!op) break;
        let r;
        try {
          if (op.type === "resultat") r = await enregistrerResultat({ lotId: lot.id, prospectId: op.prospectId, resultat: op.resultat, note: op.note, photo: op.photo, quand: op.quand });
          else if (op.type === "reporter") r = await reporterFin({ lotId: lot.id, prospectId: op.prospectId });
          else {
            const a = arretsInitiaux.find((x) => x.id === op.prospectId);
            if (!a) r = { ok: false as const, error: "Arrêt introuvable", definitif: true };
            else r = await annulerResultat({ lotId: lot.id, prospectId: op.prospectId, avant: { ...a.avant, resultat: a.resultat } });
          }
        } catch { setEnLigne(false); break; }
        if (!r.ok && !r.definitif) break;
        if (!r.ok) setMessage(`Envoi refusé : ${r.error}`);
        const reste = lire<Op[]>(CLE_FILE, []).filter((x) => x.k !== op.k);
        ecrire(CLE_FILE, reste);
        setFile(reste);
        setEnLigne(true);
      }
    } finally { envoi.current = false; }
  }, [CLE_FILE, lot.id, arretsInitiaux]);

  useEffect(() => {
    const on = () => { setEnLigne(true); void vider(); };
    const off = () => setEnLigne(false);
    window.addEventListener("online", on); window.addEventListener("offline", off);
    const t = setInterval(() => { if (lire<Op[]>(CLE_FILE, []).length) void vider(); }, 15_000);
    void vider();
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); clearInterval(t); };
  }, [CLE_FILE, vider]);

  const ajouter = (op: Op) => {
    const f = [...lire<Op[]>(CLE_FILE, []), op];
    if (!ecrire(CLE_FILE, f) && op.type === "resultat" && op.photo) {
      ecrire(CLE_FILE, [...f.slice(0, -1), { ...op, photo: null }]);
      setMessage("Photo non gardée hors ligne (mémoire pleine) : le résultat est bien noté.");
    }
    setFile(lire<Op[]>(CLE_FILE, []));
    void vider();
  };

  const a = arrets[courant] as ArretTournee | undefined;
  const prog = progression(arrets);
  const reste = useMemo(() => {
    const tournes = [...arrets.slice(courant), ...arrets.slice(0, courant)];
    return resteAParcourir(pos ?? (prog.faits === 0 ? depart : null), tournes, mode);
  }, [arrets, courant, pos, depart, mode, prog.faits]);
  const compte = compterResultats(arrets.map((x) => x.resultat));

  const choisir = (r: Resultat) => {
    if (!a) return;
    const quand = new Date().toISOString();
    ajouter({ k: `${a.id}-${quand}`, type: "resultat", prospectId: a.id, resultat: r, note: note.trim(), photo, quand });
    setHistorique((h) => [...h, { prospectId: a.id, index: courant, precedent: a.resultat }]);
    const maj = arrets.map((x, i) => (i === courant ? { ...x, resultat: r } : x));
    setArrets(maj);
    setNote(""); setPhoto(null); setMessage(`${a.entreprise} : ${RESULTATS[r].nom.toLowerCase()}.`);
    const n = suivant(maj, courant);
    if (n >= 0) setCourant(n);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const annuler = () => {
    const h = historique[historique.length - 1];
    if (!h) return;
    setHistorique(historique.slice(0, -1));
    const f = lire<Op[]>(CLE_FILE, []);
    const enAttente = [...f].reverse().find((x) => x.type === "resultat" && x.prospectId === h.prospectId);
    if (enAttente && f[0] !== enAttente) {   // pas encore parti : on le retire simplement
      const g = f.filter((x) => x.k !== enAttente.k); ecrire(CLE_FILE, g); setFile(g);
    } else ajouter({ k: `annuler-${h.prospectId}-${Date.now()}`, type: "annuler", prospectId: h.prospectId });
    setArrets((xs) => xs.map((x) => (x.id === h.prospectId ? { ...x, resultat: h.precedent } : x)));
    const i = arrets.findIndex((x) => x.id === h.prospectId);
    if (i >= 0) setCourant(i);
    setMessage("Dernier résultat annulé.");
  };

  const reporter = () => {
    if (!a) return;
    ajouter({ k: `reporter-${a.id}-${Date.now()}`, type: "reporter", prospectId: a.id });
    const maj = [...arrets.filter((x) => x.id !== a.id), a];
    setArrets(maj);
    const n = maj.findIndex(aFaire);
    setCourant(n >= 0 ? n : maj.length - 1);
    setMessage(`${a.entreprise} reporté en fin de tournée.`);
  };

  const localiser = () => {
    if (!("geolocation" in navigator)) { setMessage("Localisation indisponible sur cet appareil."); return; }
    if (watch.current != null) { navigator.geolocation.clearWatch(watch.current); watch.current = null; setSuivi(false); return; }
    setSuivi(true);
    watch.current = navigator.geolocation.watchPosition(
      (p) => {
        const q = { lat: p.coords.latitude, lon: p.coords.longitude };
        setPos(q);
        // la carte ne se redessine qu'après 50 m de déplacement (le tracé routier est recalculé à chaque fois)
        setPosCarte((old) => (!old || Math.hypot((q.lat - old.lat) * 111, (q.lon - old.lon) * 73) > 0.05 ? q : old));
      },
      () => { setMessage("Position refusée ou indisponible."); setSuivi(false); watch.current = null; },
      { enableHighAccuracy: true, maximumAge: 10_000, timeout: 20_000 },
    );
  };
  useEffect(() => () => { if (watch.current != null) navigator.geolocation.clearWatch(watch.current); }, []);

  const plusProche = () => {
    if (!pos) { setMessage("Touchez d'abord « Me localiser »."); return; }
    const p = arretPlusProche(pos, arrets);
    if (!p) { setMessage("Aucun arrêt localisé à faire."); return; }
    setCourant(arrets.indexOf(p.arret));
    setMessage(`Arrêt le plus proche : ${p.arret.entreprise} (${fmtKm(p.km)} à vol d'oiseau).`);
  };

  const points: PointCarte[] = useMemo(() => arrets.filter((x) => x.lat != null && x.lon != null).map((x) => ({
    lat: x.lat!, lon: x.lon!, titre: x.entreprise, adresse: x.adresse, numero: arrets.indexOf(x) + 1,
    couleur: x.id === a?.id ? "#f97316" : aFaire(x) ? "#2563eb" : "#9ca3af",
  })), [arrets, a?.id]);
  const origineCarte = posCarte ?? depart;

  const fini = prog.restants === 0;
  const pt = a && a.lat != null && a.lon != null ? { lat: a.lat, lon: a.lon } : null;

  return (
    <div className="mx-auto max-w-md space-y-4 pb-24">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <Link href={`/dashboard/postal/${lot.id}`} className="inline-flex min-h-12 items-center text-sm text-muted-foreground">← Lot</Link>
          {(!enLigne || file.length > 0) && (
            <span className={`rounded-full px-3 py-1 text-xs font-medium text-white ${enLigne ? "bg-sky-600" : "bg-amber-600"}`}>
              {enLigne ? `envoi, ${file.length} en attente` : `hors ligne, ${file.length} en attente`}
            </span>
          )}
        </div>
        <h1 className="text-lg font-bold leading-tight">{lot.nom}</h1>
        <div className="h-3 w-full overflow-hidden rounded-full bg-muted"><div className="h-full bg-emerald-600 transition-all" style={{ width: `${prog.pourcent}%` }} /></div>
        <p className="text-sm"><b>{prog.faits} / {prog.total} arrêts</b>
          {!fini && <span className="text-muted-foreground"> · reste environ {fmtKm(reste.km)}, {fmtMin(reste.minutes)}</span>}</p>
      </div>

      {message && <p role="status" className="rounded-md bg-muted px-3 py-2 text-sm">{message}</p>}

      {fini ? (
        <div className="space-y-3 rounded-xl border p-4">
          <h2 className="text-lg font-bold">Tournée terminée</h2>
          <ul className="space-y-1 text-sm">
            <li>Remis en main propre : <b>{compte.remis}</b></li>
            <li>Boîte aux lettres : <b>{compte.bal}</b></li>
            <li>Absents à repasser : <b>{compte.absent}</b></li>
            <li>Refus : <b>{compte.refus}</b></li>
            <li>Adresses introuvables : <b>{compte.introuvable}</b></li>
          </ul>
          {compte.absent > 0 && (
            <Link href={`/dashboard/postal/nouveau?repassage=${lot.id}`} className="flex min-h-12 items-center justify-center rounded-lg bg-primary px-4 text-base font-semibold text-primary-foreground">
              Créer une tournée de repassage
            </Link>
          )}
          <Link href={`/dashboard/postal/${lot.id}`} className="flex min-h-12 items-center justify-center rounded-lg border px-4 text-base">Retour au lot</Link>
        </div>
      ) : a && (
        <div className="space-y-4 rounded-xl border-2 border-orange-500 p-4 shadow-sm">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-orange-600">Arrêt {courant + 1} sur {arrets.length}{a.resultat ? ` · déjà noté : ${RESULTATS[a.resultat].court}` : ""}</p>
            <h2 className="text-2xl font-bold leading-tight">{a.entreprise}</h2>
            {a.metier && <p className="text-sm text-muted-foreground">{a.metier}</p>}
            <p className="mt-1 text-base">{a.adresse}</p>
            {a.telephone && <a href={`tel:${a.telephone.replace(/[^\d+]/g, "")}`} className="mt-1 inline-flex min-h-12 items-center text-base font-medium text-sky-700 underline">{a.telephone}</a>}
          </div>
          <div className="rounded-lg bg-amber-100 p-3 text-amber-950">
            <p className="text-xs font-semibold uppercase">Enveloppe à déposer ici</p>
            <p className="font-mono text-lg">Carte {a.carte ?? "—"}</p>
            <p className="font-mono text-lg">Code secret {a.codeSecret ?? "—"}</p>
          </div>
          {a.notes && <p className="whitespace-pre-line rounded-md bg-muted p-2 text-sm">{a.notes}</p>}

          {pt ? (
            <div className="flex gap-2">
              <a href={lienGoogle(pt, mode)} target="_blank" rel="noopener noreferrer" className="flex min-h-14 flex-1 items-center justify-center rounded-lg bg-sky-600 text-lg font-semibold text-white">Y aller</a>
              <a href={lienWaze(pt)} target="_blank" rel="noopener noreferrer" className="flex min-h-14 items-center justify-center rounded-lg border px-4 text-sm">Waze</a>
            </div>
          ) : <p className="text-sm text-muted-foreground">Adresse non localisée : pas de navigation.</p>}

          <div className="grid gap-2">
            {ORDRE_BOUTONS.map((r) => (
              <button key={r} type="button" onClick={() => choisir(r)}
                className={`min-h-14 rounded-lg px-4 text-left text-base font-semibold text-white active:opacity-80 ${RESULTATS[r].puce}`}>
                {RESULTATS[r].nom}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Note (facultatif)"
              className="h-12 w-full rounded-md border border-input bg-background px-3 text-base" />
            <label className="flex min-h-12 cursor-pointer items-center justify-center rounded-lg border border-dashed px-3 text-sm">
              {photo ? "Photo de preuve prête (toucher pour la changer)" : "Photo de preuve (facultatif)"}
              <input type="file" accept="image/*" capture="environment" className="sr-only"
                onChange={async (e) => { const f = e.target.files?.[0]; if (f) { try { setPhoto(await reduirePhoto(f)); } catch { setMessage("Photo illisible."); } } e.target.value = ""; }} />
            </label>
            {photo && <button type="button" onClick={() => setPhoto(null)} className="min-h-12 w-full text-sm text-muted-foreground underline">Retirer la photo</button>}
          </div>

          <button type="button" onClick={reporter} className="min-h-12 w-full rounded-lg border text-base">Reporter à la fin</button>
        </div>
      )}

      {historique.length > 0 && (
        <button type="button" onClick={annuler} className="min-h-12 w-full rounded-lg border border-rose-300 text-base text-rose-700">Annuler le dernier résultat</button>
      )}

      <div className="space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={localiser} className={`min-h-12 rounded-lg border text-sm ${suivi ? "bg-sky-50 border-sky-500" : ""}`}>{suivi ? "Arrêter le suivi" : "Me localiser"}</button>
          <button type="button" onClick={plusProche} className="min-h-12 rounded-lg border text-sm">Arrêt le plus proche</button>
        </div>
        <CarteDynamique depart={origineCarte} points={points} mode={mode} />
        <p className="text-xs text-muted-foreground">Orange : arrêt en cours · bleu : à faire · gris : fait. Le point jaune est {posCarte ? "votre position" : "le départ"}.</p>
      </div>

      <details className="rounded-xl border" open={false}>
        <summary className="flex min-h-12 cursor-pointer items-center px-4 text-base font-semibold">Tous les arrêts ({arrets.length})</summary>
        <ol className="divide-y">
          {arrets.map((x, i) => (
            <li key={x.id}>
              <button type="button" onClick={() => { setCourant(i); window.scrollTo({ top: 0, behavior: "smooth" }); }}
                className={`flex min-h-12 w-full items-center gap-3 px-4 py-2 text-left ${i === courant ? "bg-orange-50" : ""}`}>
                <span className="w-6 text-sm text-muted-foreground">{i + 1}</span>
                <span className="flex-1"><span className="block text-sm font-medium">{x.entreprise}</span><span className="block text-xs text-muted-foreground">{x.adresse}</span></span>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium text-white ${x.resultat ? RESULTATS[x.resultat].puce : x.stop ? "bg-neutral-700" : "bg-slate-400"}`}>
                  {x.resultat ? RESULTATS[x.resultat].court : x.stop ? "ne plus contacter" : "à faire"}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </details>
    </div>
  );
}
