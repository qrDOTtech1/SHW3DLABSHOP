"use client";
/**
 * Mesure d'audience SANS cookie ni identifiant : chaque événement part seul (aucun lien entre deux visites, aucune IP
 * stockée côté serveur). Exemptée de consentement (mesure anonyme, strictement interne). Types : voir /api/t.
 */
export type TrackData = { produit?: string; modele?: string; objet?: string; valeur?: number; detail?: string };

export function track(type: string, data: TrackData = {}) {
  try {
    const ref = document.referrer ? new URL(document.referrer) : null;
    const interne = ref?.host === location.host;
    const utm = new URLSearchParams(location.search).get("utm_source");
    const body = JSON.stringify({
      type, path: location.pathname, ...data,
      source: utm || (ref && !interne ? ref.host : interne ? null : "direct"),
      appareil: window.matchMedia("(max-width: 768px)").matches ? "mobile" : "ordinateur",
      nouvelle: !interne,
    });
    if (navigator.sendBeacon) navigator.sendBeacon("/api/t", new Blob([body], { type: "application/json" }));
    else fetch("/api/t", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true });
  } catch { /* la mesure ne doit jamais gêner la boutique */ }
}
