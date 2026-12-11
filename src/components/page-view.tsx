"use client";
import { useEffect } from "react";
import { track } from "@/lib/track";

/** Compte une vue de page (anonyme). */
export function PageView({ produit }: { produit?: string }) {
  useEffect(() => { track("vue", produit ? { produit } : {}); }, [produit]);
  return null;
}
