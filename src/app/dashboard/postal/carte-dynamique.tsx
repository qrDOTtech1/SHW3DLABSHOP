"use client";
import dynamic from "next/dynamic";

/** Leaflet a besoin du navigateur : chargement côté client uniquement. */
export const CarteDynamique = dynamic(() => import("./carte-tournee"), {
  ssr: false,
  loading: () => <div className="flex h-[420px] items-center justify-center rounded-md border text-sm text-muted-foreground">Chargement de la carte…</div>,
});
export type { PointCarte } from "./carte-tournee";
