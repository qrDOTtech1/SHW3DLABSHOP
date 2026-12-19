"use client";
import { sourceVisite } from "@/lib/source-visite";
/**
 * Mesure d'audience SANS cookie ni identifiant : chaque événement part seul (aucun lien entre deux visites, aucune IP
 * stockée côté serveur). Exemptée de consentement (mesure anonyme, strictement interne). Types : voir /api/t.
 */
export type TrackData = { produit?: string; modele?: string; objet?: string; valeur?: number; detail?: string };

export function track(type: string, data: TrackData = {}) {
  try {
    const body = JSON.stringify({
      type, path: location.pathname, ...data,
      ...sourceVisite(type),
      appareil: window.matchMedia("(max-width: 768px)").matches ? "mobile" : "ordinateur",
    });
    if (navigator.sendBeacon) navigator.sendBeacon("/api/t", new Blob([body], { type: "application/json" }));
    else fetch("/api/t", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true });
  } catch { /* la mesure ne doit jamais gêner la boutique */ }
}
