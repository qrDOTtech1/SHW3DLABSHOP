"use client";
import { useEffect, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";
import type * as Leaflet from "leaflet";

export type PointCarte = { lat: number; lon: number; titre: string; adresse: string; couleur: string; href?: string; numero?: number };
const OSRM: Record<string, string> = { pied: "foot", velo: "bike", voiture: "driving" };
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Carte OpenStreetMap (Leaflet) : arrêts colorés, tracé OSRM si disponible, sinon segments droits. */
export default function CarteTournee({ depart, points, mode, hauteur = 420 }: { depart: { lat: number; lon: number } | null; points: PointCarte[]; mode: string; hauteur?: number }) {
  const div = useRef<HTMLDivElement>(null);
  const carte = useRef<Leaflet.Map | null>(null);
  const couche = useRef<Leaflet.LayerGroup | null>(null);
  const [trace, setTrace] = useState<"route" | "droit" | null>(null);

  useEffect(() => {
    let annule = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (annule || !div.current) return;
      if (!carte.current) {
        carte.current = L.map(div.current, { scrollWheelZoom: false });
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "&copy; contributeurs OpenStreetMap" }).addTo(carte.current);
        couche.current = L.layerGroup().addTo(carte.current);
      }
      const g = couche.current!; g.clearLayers();
      const chemin: [number, number][] = [...(depart ? [[depart.lat, depart.lon] as [number, number]] : []), ...points.map((p) => [p.lat, p.lon] as [number, number])];
      if (depart) L.circleMarker([depart.lat, depart.lon], { radius: 8, color: "#111", fillColor: "#facc15", fillOpacity: 1, weight: 2 }).bindPopup("Départ").addTo(g);
      for (const p of points) {
        L.circleMarker([p.lat, p.lon], { radius: 7, color: "#fff", weight: 1.5, fillColor: p.couleur, fillOpacity: 0.95 })
          .bindPopup(`<b>${p.numero ? p.numero + ". " : ""}${esc(p.titre)}</b><br>${esc(p.adresse)}${p.href ? `<br><a href="${p.href}">Fiche prospect</a>` : ""}`).addTo(g);
      }
      if (chemin.length) carte.current!.fitBounds(L.latLngBounds(chemin).pad(0.1));
      else carte.current!.setView([46.6, 2.4], 5);
      if (chemin.length < 2) { setTrace(null); return; }
      let ligne: [number, number][] | null = null;
      if (chemin.length <= 90) {
        try {
          const coords = chemin.map(([la, lo]) => `${lo},${la}`).join(";");
          const r = await fetch(`https://router.project-osrm.org/route/v1/${OSRM[mode] ?? "driving"}/${coords}?overview=full&geometries=geojson`, { signal: AbortSignal.timeout(10000) });
          const j = await r.json();
          const c = j?.routes?.[0]?.geometry?.coordinates as [number, number][] | undefined;
          if (c?.length) ligne = c.map(([lo, la]) => [la, lo]);
        } catch { /* service de démo indisponible : segments droits */ }
      }
      if (annule) return;
      L.polyline(ligne ?? chemin, { color: "#2563eb", weight: 3, opacity: 0.8, dashArray: ligne ? undefined : "6 6" }).addTo(g);
      setTrace(ligne ? "route" : "droit");
    })();
    return () => { annule = true; };
  }, [depart, points, mode]);

  useEffect(() => () => { carte.current?.remove(); carte.current = null; }, []);

  return (
    <div className="space-y-1">
      <div ref={div} style={{ height: hauteur }} className="w-full rounded-md border" />
      {trace === "droit" && <p className="text-xs text-muted-foreground">Tracé routier indisponible : segments en ligne droite.</p>}
    </div>
  );
}
