"use client";
import { useEffect, useMemo, useState, useTransition } from "react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Label } from "@/components/ui";
import { formatEuros } from "@/lib/utils";
import { MODES, RESPONSABLES, type Mode } from "@/lib/postal";
import type { Apercu, Filtres } from "@/lib/postal-serveur";
import { METIERS_SIRENE } from "@/lib/sirene";
import { apercuTournee, chercherAutourDuDepart, localiserProspects, validerTournee } from "../actions";
import { CarteDynamique } from "../carte-dynamique";

const STATUTS_CHOIX: [string, string][] = [["a_contacter", "À contacter"], ["interesse", "Intéressé"], ["rdv", "Rendez-vous"], ["devis", "Devis envoyé"], ["perdu", "Perdu"]];

function Multi({ titre, options, valeurs, change }: { titre: string; options: string[]; valeurs: string[]; change: (v: string[]) => void }) {
  return (
    <div className="space-y-1">
      <Label className="text-xs">{titre} {valeurs.length ? `(${valeurs.length})` : "(toutes)"}</Label>
      <div className="max-h-40 overflow-y-auto rounded-md border p-2 text-sm">
        {options.length === 0 && <p className="text-xs text-muted-foreground">Aucune valeur.</p>}
        {options.map((o) => (
          <label key={o} className="flex items-center gap-2 py-0.5">
            <input type="checkbox" checked={valeurs.includes(o)} onChange={(e) => change(e.target.checked ? [...valeurs, o] : valeurs.filter((x) => x !== o))} />
            {o}
          </label>
        ))}
      </div>
    </div>
  );
}

export function Assistant({ initial, villes, metiers, nomInitial }: { initial: Filtres; villes: string[]; metiers: string[]; nomInitial: string }) {
  const [f, setF] = useState<Filtres>(initial);
  const [zone, setZone] = useState<"villes" | "rayon">(initial.rayonKm ? "rayon" : "villes");
  const [nom, setNom] = useState(nomInitial);
  const [logoMot, setLogoMot] = useState(false);
  const [ap, setAp] = useState<Apercu | null>(null);
  const [calcul, setCalcul] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [envoi, startEnvoi] = useTransition();
  const [loc, startLoc] = useTransition();
  const [cherche, startCherche] = useTransition();
  const [inclureEI, setInclureEI] = useState(false);
  const optionsMetiers = useMemo(() => [...new Set([...metiers, ...METIERS_SIRENE])].sort((a, b) => a.localeCompare(b, "fr")), [metiers]);
  const [version, setVersion] = useState(0);

  const filtres = useMemo(() => ({ ...f, villes: zone === "villes" ? f.villes : [], rayonKm: zone === "rayon" ? f.rayonKm : null }), [f, zone]);
  const maj = (o: Partial<Filtres>) => setF((x) => ({ ...x, ...o }));

  useEffect(() => {
    let ok = true;
    setCalcul(true);
    const t = setTimeout(async () => {
      try { const r = await apercuTournee(filtres); if (ok) setAp(r); } catch { if (ok) setMessage("Calcul impossible pour le moment."); }
      finally { if (ok) setCalcul(false); }
    }, 400);
    return () => { ok = false; clearTimeout(t); };
  }, [filtres, version]);

  const points = useMemo(() => (ap?.arrets ?? []).filter((a) => a.lat != null && a.lon != null)
    .map((a, i) => ({ lat: a.lat!, lon: a.lon!, titre: a.entreprise, adresse: a.adresse, couleur: "#2563eb", numero: i + 1, href: `/dashboard/prospection/${a.id}` })), [ap]);

  const heures = (min: number) => (min >= 60 ? `${Math.floor(min / 60)} h ${String(Math.round(min % 60)).padStart(2, "0")}` : `${Math.round(min)} min`);

  return (
    <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
      <Card>
        <CardHeader><CardTitle className="text-base">Réglages de la tournée</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1">
            <Label className="text-xs">Responsable</Label>
            <div className="flex gap-4 text-sm">
              {(Object.keys(RESPONSABLES) as (keyof typeof RESPONSABLES)[]).map((r) => (
                <label key={r} className="flex items-center gap-1.5">
                  <input type="radio" name="responsable" checked={f.responsable === r} onChange={() => maj({ responsable: r, depart: RESPONSABLES[r].depart || f.depart })} /> {r}
                </label>
              ))}
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Point de départ</Label>
            <Input value={f.depart} onChange={(e) => maj({ depart: e.target.value })} placeholder="Adresse de départ (rue, code postal, ville)" />
            {ap?.departEchec && <p className="text-xs text-rose-600">Adresse de départ introuvable dans la Base Adresse Nationale.</p>}
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Zone</Label>
            <div className="flex gap-4 text-sm">
              <label className="flex items-center gap-1.5"><input type="radio" checked={zone === "villes"} onChange={() => setZone("villes")} /> Par ville</label>
              <label className="flex items-center gap-1.5"><input type="radio" checked={zone === "rayon"} onChange={() => setZone("rayon")} /> Rayon autour du départ</label>
            </div>
          </div>
          {zone === "villes" ? <Multi titre="Villes" options={villes} valeurs={f.villes} change={(v) => maj({ villes: v })} /> : (
            <div className="space-y-1">
              <Label className="text-xs">Rayon (km)</Label>
              <Input type="number" min={0.5} step={0.5} value={f.rayonKm ?? ""} onChange={(e) => maj({ rayonKm: Number(e.target.value) || null })} />
              <p className="text-xs text-muted-foreground">Seuls les prospects localisés comptent.</p>
            </div>
          )}
          <div className="space-y-1 rounded-md border p-2">
            <Button type="button" size="sm" variant="outline" className="w-full" disabled={cherche || !f.depart.trim()} onClick={() => startCherche(async () => {
              const rayon = f.rayonKm || 2;
              setZone("rayon");
              maj({ rayonKm: rayon, statut: "a_contacter" });
              try {
                const r = await chercherAutourDuDepart({ depart: f.depart, rayonKm: rayon, metiers: f.metiers, nombre: f.nombre, inclureEI });
                if ("error" in r) { setMessage(r.error); return; }
                setMessage(`${r.ajoutes} commerce(s) ajouté(s) autour de ${r.departNom} (${r.deja} déjà connu(s)${r.exclusEI ? `, ${r.exclusEI} entrepreneur(s) individuel(s) sans enseigne écarté(s)` : ""}). Source : SIRENE, Licence Ouverte.`);
              } catch { setMessage("Recherche SIRENE impossible pour le moment."); }
              setVersion((v) => v + 1);
            })}>{cherche ? "Recherche SIRENE en cours…" : "Chercher autour du départ"}</Button>
            <label className="flex items-start gap-2 text-xs">
              <input type="checkbox" checked={inclureEI} onChange={(e) => setInclureEI(e.target.checked)} className="mt-0.5" />
              <span>Inclure les entrepreneurs individuels sans enseigne (adresse souvent personnelle)</span>
            </label>
            <p className="text-xs text-muted-foreground">Commerces actifs du répertoire SIRENE dans le rayon, pour les métiers cochés ci-dessous ; les plus proches sont ajoutés.</p>
          </div>
          <Button type="button" size="sm" variant="outline" disabled={loc} onClick={() => startLoc(async () => {
            const r = await localiserProspects(f.statut);
            if (!r.ok && !r.echecs.length && !r.restants) { setMessage("Aucun prospect à localiser : tous ceux qui ont une adresse sont déjà sur la carte. S'il n'y en a aucun, la liste de prospection est vide : importez un CSV ou activez les sources automatiques (Prospection > Sources automatiques)."); return; }
            setMessage(`${r.ok} prospect(s) localisé(s)${r.echecs.length ? `, ${r.echecs.length} adresse(s) introuvable(s) : ${r.echecs.slice(0, 10).join(", ")}${r.echecs.length > 10 ? "…" : ""}` : ""}${r.restants ? `. Encore ${r.restants} à localiser : cliquez à nouveau.` : "."}`);
            setVersion((v) => v + 1);
          })}>{loc ? "Localisation en cours…" : "Localiser les prospects sans coordonnées"}</Button>
          <Multi titre="Métiers" options={optionsMetiers} valeurs={f.metiers} change={(v) => maj({ metiers: v })} />
          <div className="space-y-1">
            <Label className="text-xs">Statut</Label>
            <select value={f.statut} onChange={(e) => maj({ statut: e.target.value })} className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm">
              {STATUTS_CHOIX.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-xs">Nombre de commerces</Label>
              <Input type="number" min={1} max={Math.max(1, ap?.disponibles ?? 500)} value={f.nombre}
                onChange={(e) => maj({ nombre: Math.max(1, Math.min(Number(e.target.value) || 1, ap?.disponibles || 500)) })} />
              <p className="text-xs text-muted-foreground">{ap ? `${ap.disponibles} disponible(s)` : "…"}</p>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Déplacement</Label>
              <select value={f.mode} onChange={(e) => maj({ mode: e.target.value as Mode })} className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm">
                {Object.entries(MODES).map(([k, v]) => <option key={k} value={k}>{v.nom}</option>)}
              </select>
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Nom du lot</Label>
            <Input value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Ex. : Coiffeurs Le Perreux" />
          </div>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" checked={logoMot} onChange={(e) => setLogoMot(e.target.checked)} className="mt-1" />
            <span>Imprimer le logo du commerce sur le mot (si son site en fournit un). Jamais sur la carte.</span>
          </label>
          <Button className="w-full" disabled={envoi || !ap?.arrets.length} onClick={() => startEnvoi(async () => {
            const r = await validerTournee(filtres, nom, logoMot);
            if (r?.error) setMessage(r.error);
          })}>{envoi ? "Création du lot et des cartes…" : `Valider la tournée (${ap?.arrets.length ?? 0} commerces)`}</Button>
          {message && <p className="text-xs text-muted-foreground">{message}</p>}
        </CardContent>
      </Card>

      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-4">
          {[["Commerces", String(ap?.arrets.length ?? "…")], ["Distance", ap ? `${ap.totalKm.toFixed(1).replace(".", ",")} km` : "…"],
            ["Durée estimée", ap ? heures(ap.minutes) : "…"],
            ["Coût du kit", ap ? (ap.coutUnitaireCents ? formatEuros(ap.coutKitCents) : "coûts non saisis") : "…"]].map(([t, v]) => (
            <Card key={t}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{t}</p><p className="text-lg font-bold">{v}</p></CardContent></Card>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          Estimation : distance à vol d&apos;oiseau x 1,3, à {MODES[f.mode].kmh.toString().replace(".", ",")} km/h, sans le temps passé à chaque arrêt.
          {ap?.sansCoordonnees ? ` ${ap.sansCoordonnees} commerce(s) sans coordonnées, placés en fin de liste.` : ""}
          {calcul ? " Calcul en cours…" : ""}
        </p>
        <CarteDynamique depart={ap?.depart ?? null} points={points} mode={f.mode} />
        <Card>
          <CardHeader><CardTitle className="text-base">Ordre de passage</CardTitle></CardHeader>
          <CardContent className="p-0">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground"><tr><th className="p-2">N°</th><th className="p-2">Commerce</th><th className="p-2">Adresse</th><th className="p-2 text-right">Cumul</th></tr></thead>
              <tbody className="divide-y">
                {(ap?.arrets ?? []).map((a, i) => (
                  <tr key={a.id}>
                    <td className="p-2">{i + 1}</td><td className="p-2 font-medium">{a.entreprise}</td><td className="p-2 text-muted-foreground">{a.adresse}</td>
                    <td className="p-2 text-right">{a.cumulKm != null ? `${a.cumulKm.toFixed(1).replace(".", ",")} km` : "non localisé"}</td>
                  </tr>
                ))}
                {ap && !ap.arrets.length && <tr><td colSpan={4} className="p-4 text-muted-foreground">Aucun commerce avec une adresse complète ne correspond à ces filtres.</td></tr>}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
