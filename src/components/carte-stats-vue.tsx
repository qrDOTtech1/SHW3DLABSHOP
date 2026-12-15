import type { StatsCarte } from "@/lib/carte-stats";

const NOMS: [string, string][] = [
  ["scan", "Scans"], ["contact", "Contacts ajoutés"], ["appel", "Appels"], ["whatsapp", "WhatsApp"], ["sms", "SMS"], ["email", "Emails"],
  ["avis", "Avis Google"], ["rdv", "Rendez-vous"], ["paiement", "Paiements"], ["site", "Site"], ["itineraire", "Itinéraires"], ["reseau", "Réseaux"],
  ["partage", "Partages"], ["recontact", "Demandes de rappel"],
];

/** Statistiques des 30 derniers jours : scans par jour (barres) et total par bouton. */
export function CarteStatsVue({ s, total }: { s: StatsCarte; total: number }) {
  const max = Math.max(1, ...s.jours.map((j) => j.scans));
  const lignes = NOMS.filter(([k]) => s.totaux[k as keyof typeof s.totaux]);
  return (
    <div className="space-y-2 rounded-md bg-muted/50 p-3">
      <div className="flex items-baseline justify-between text-xs">
        <span className="font-medium">30 derniers jours</span>
        <span className="text-muted-foreground">{total} scan(s) depuis le début</span>
      </div>
      <div className="flex h-14 items-end gap-[2px]" aria-label="Scans par jour">
        {s.jours.map((j) => (
          <div key={j.jour} title={`${j.jour} : ${j.scans} scan(s)`} className="flex-1 rounded-sm bg-primary/70"
            style={{ height: `${Math.max(4, (j.scans / max) * 100)}%`, opacity: j.scans ? 1 : 0.15 }} />
        ))}
      </div>
      {lignes.length ? (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-xs sm:grid-cols-3">
          {lignes.map(([k, l]) => (
            <div key={k} className="flex justify-between gap-2"><dt className="text-muted-foreground">{l}</dt><dd className="font-medium">{s.totaux[k as keyof typeof s.totaux]}</dd></div>
          ))}
        </dl>
      ) : <p className="text-xs text-muted-foreground">Pas encore de scan sur cette période.</p>}
    </div>
  );
}
