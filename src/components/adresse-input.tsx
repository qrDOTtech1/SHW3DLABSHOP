"use client";

import * as React from "react";
import { Input, Label } from "@/components/ui";
import { depuisBan, formaterAdresse, PAYS_DEFAUT, urlRechercheBan, type AdresseLivraison, type BanFeature } from "@/lib/adresse";

/**
 * Adresse de livraison vérifiée : autocomplétion Base Adresse Nationale (appel direct du navigateur),
 * complément facultatif, saisie manuelle pour DOM-TOM / étranger / adresse très récente.
 * La valeur structurée remonte par onChange (null tant qu'aucune adresse n'est choisie ou saisie).
 */
export function AdresseInput({ onChange }: { onChange: (a: AdresseLivraison | null) => void }) {
  const id = React.useId();
  const [manuel, setManuel] = React.useState(false);
  const [q, setQ] = React.useState("");
  const [items, setItems] = React.useState<AdresseLivraison[]>([]);
  const [ouvert, setOuvert] = React.useState(false);
  const [actif, setActif] = React.useState(-1);
  const [statut, setStatut] = React.useState<"" | "charge" | "vide" | "erreur">("");
  const [choix, setChoix] = React.useState<AdresseLivraison | null>(null);
  const [complement, setComplement] = React.useState("");
  const [m, setM] = React.useState({ rue: "", cp: "", ville: "", pays: PAYS_DEFAUT });
  const ctrl = React.useRef<AbortController | null>(null);

  // remonte la valeur courante
  React.useEffect(() => {
    if (manuel) onChange({ mode: "manuel", ...m, complement, lat: null, lon: null });
    else onChange(choix ? { ...choix, complement } : null);
  }, [manuel, m, choix, complement]); // eslint-disable-line react-hooks/exhaustive-deps

  // recherche BAN : 250 ms après la frappe, 3 caractères min., requête précédente annulée
  React.useEffect(() => {
    if (manuel || choix) return;
    const t = q.trim();
    if (t.length < 3) { ctrl.current?.abort(); setItems([]); setStatut(""); return; }
    const h = setTimeout(async () => {
      ctrl.current?.abort();
      const c = new AbortController(); ctrl.current = c;
      setStatut("charge");
      try {
        const r = await fetch(urlRechercheBan(t), { signal: c.signal });
        if (!r.ok) throw new Error(String(r.status));
        const j = (await r.json()) as { features?: BanFeature[] };
        const l = (j.features ?? []).map(depuisBan).filter((a): a is AdresseLivraison => a !== null);
        setItems(l); setActif(l.length ? 0 : -1); setOuvert(true); setStatut(l.length ? "" : "vide");
      } catch (e) {
        if ((e as Error).name !== "AbortError") { setItems([]); setStatut("erreur"); }
      }
    }, 250);
    return () => clearTimeout(h);
  }, [q, manuel, choix]);

  React.useEffect(() => () => ctrl.current?.abort(), []);

  function choisir(a: AdresseLivraison) { setChoix(a); setOuvert(false); setItems([]); setStatut(""); }
  function modifier() { setChoix(null); setQ(choix?.label ?? ""); setTimeout(() => document.getElementById(`${id}-q`)?.focus(), 0); }

  function clavier(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") { e.preventDefault(); setOuvert(true); setActif((i) => (items.length ? (i + 1) % items.length : -1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActif((i) => (items.length ? (i - 1 + items.length) % items.length : -1)); }
    else if (e.key === "Enter") { if (ouvert && actif >= 0 && items[actif]) { e.preventDefault(); choisir(items[actif]); } }
    else if (e.key === "Escape") { if (ouvert) { e.preventDefault(); e.stopPropagation(); setOuvert(false); } }
  }

  const listeId = `${id}-liste`;
  const lien = "text-sm text-primary underline underline-offset-2";
  const complementChamp = (
    <div className="space-y-1.5">
      <Label htmlFor={`${id}-cpl`}>Complément d&apos;adresse (étage, appartement, bâtiment, interphone)</Label>
      <Input id={`${id}-cpl`} value={complement} maxLength={120} autoComplete="address-line2" onChange={(e) => setComplement(e.target.value)} placeholder="Facultatif" />
    </div>
  );

  if (manuel) {
    const set = (k: keyof typeof m) => (e: React.ChangeEvent<HTMLInputElement>) => setM({ ...m, [k]: e.target.value });
    return (
      <div className="space-y-3">
        <div className="space-y-1.5"><Label htmlFor={`${id}-rue`}>Adresse (numéro et rue)</Label>
          <Input id={`${id}-rue`} value={m.rue} onChange={set("rue")} required maxLength={150} autoComplete="address-line1" /></div>
        {complementChamp}
        <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3">
          <div className="space-y-1.5"><Label htmlFor={`${id}-cp`}>Code postal</Label>
            <Input id={`${id}-cp`} value={m.cp} onChange={set("cp")} required maxLength={12} inputMode={m.pays.trim().toLowerCase() === "france" ? "numeric" : "text"} autoComplete="postal-code" /></div>
          <div className="space-y-1.5"><Label htmlFor={`${id}-ville`}>Ville</Label>
            <Input id={`${id}-ville`} value={m.ville} onChange={set("ville")} required maxLength={80} autoComplete="address-level2" /></div>
        </div>
        <div className="space-y-1.5"><Label htmlFor={`${id}-pays`}>Pays</Label>
          <Input id={`${id}-pays`} value={m.pays} onChange={set("pays")} required maxLength={60} autoComplete="country-name" /></div>
        <button type="button" className={lien} onClick={() => setManuel(false)}>Rechercher l&apos;adresse automatiquement</button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {choix ? (
        <div className="space-y-1.5">
          <Label>Adresse</Label>
          <div className="flex flex-wrap items-start justify-between gap-2 rounded-md border border-primary/50 bg-accent/40 px-3 py-2 text-sm" role="status">
            <span className="min-w-0 break-words">✓ {choix.rue}, {choix.cp} {choix.ville}</span>
            <button type="button" className={lien} onClick={modifier}>Modifier</button>
          </div>
        </div>
      ) : (
        <div className="relative space-y-1.5">
          <Label htmlFor={`${id}-q`}>Adresse</Label>
          <Input id={`${id}-q`} value={q} placeholder="Commencez à saisir l'adresse : 8 rue de…"
            role="combobox" aria-autocomplete="list" aria-expanded={ouvert && items.length > 0} aria-controls={listeId}
            aria-activedescendant={ouvert && actif >= 0 ? `${listeId}-${actif}` : undefined} autoComplete="off"
            onChange={(e) => { setQ(e.target.value); setOuvert(true); }} onKeyDown={clavier}
            onFocus={() => items.length && setOuvert(true)} onBlur={() => setTimeout(() => setOuvert(false), 150)} />
          {ouvert && items.length > 0 && (
            <ul id={listeId} role="listbox" aria-label="Adresses proposées"
              className="absolute left-0 right-0 top-full z-20 mt-1 max-h-64 overflow-auto rounded-md border bg-background shadow-lg">
              {items.map((a, i) => (
                <li key={`${a.banId ?? ""}-${i}`} id={`${listeId}-${i}`} role="option" aria-selected={i === actif}
                  className={`cursor-pointer px-3 py-2.5 text-sm ${i === actif ? "bg-accent" : ""}`}
                  onMouseDown={(e) => { e.preventDefault(); choisir(a); }} onMouseEnter={() => setActif(i)}>
                  {a.label}
                </li>
              ))}
            </ul>
          )}
          <p className="text-xs text-muted-foreground" aria-live="polite">
            {statut === "charge" ? "Recherche…" : statut === "vide" ? "Aucune adresse trouvée : vérifiez la saisie ou saisissez-la manuellement."
              : statut === "erreur" ? "Recherche indisponible : saisissez l'adresse manuellement." : "Choisissez votre adresse dans la liste."}
          </p>
        </div>
      )}
      {complementChamp}
      <button type="button" className={lien} onClick={() => { setManuel(true); setOuvert(false);
        if (choix) setM({ rue: choix.rue, cp: choix.cp, ville: choix.ville, pays: choix.pays }); }}>Saisir l&apos;adresse manuellement</button>
    </div>
  );
}
