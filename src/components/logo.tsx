"use client";
import * as React from "react";
import { cn } from "@/lib/utils";
import { logoPatriot } from "@/lib/patriot";

export const BRAND = "SHW3D";
export const BRAND_TAGLINE = "Boutique officielle";

const CYCLE = 30_000, ALTERNE = 10_000;   // toutes les 30 s, l'autre version pendant 10 s

/** Logo SHW3D (tools/marque) : orange, et bleu, blanc, rouge 10 s toutes les 30 s (fondu).
 *  Jours patriotiques (lib/patriot) : l'inverse, bleu blanc rouge avec un rappel orange.
 *  Pas d'animation si le visiteur a demandé moins de mouvements. */
export function Logo({ size = 28, className, tagline = false }: { size?: number; withText?: boolean; tagline?: boolean; className?: string }) {
  const [patriot, setPatriot] = React.useState(false);
  React.useEffect(() => {
    const base = logoPatriot();
    setPatriot(base);
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const maj = () => setPatriot(Date.now() % CYCLE >= CYCLE - ALTERNE ? !base : base);   // même rythme sur toutes les pages
    maj();
    const t = setInterval(maj, 500);
    return () => clearInterval(t);
  }, []);
  const h = { height: size * 0.82 };
  const fondu = "w-auto transition-opacity duration-700";
  const couche = (v: string, on: boolean, sombre: boolean) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/brand/shw3d${v}${sombre ? "-sombre" : ""}.svg`} alt={on ? "SHW3D" : ""} aria-hidden={!on} style={h}
      className={`${fondu} ${v ? "absolute left-0 top-1/2 -translate-y-1/2" : ""} ${on ? "opacity-100" : "opacity-0"} ${sombre ? "hidden dark:block" : "dark:hidden"}`} />
  );
  return (
    <span className={cn("inline-flex flex-col items-start leading-none", className)}>
      <span className="relative inline-flex items-center" style={{ height: size }}>
        {couche("", !patriot, false)}{couche("", !patriot, true)}
        {couche("-patriot", patriot, false)}{couche("-patriot", patriot, true)}
      </span>
      {tagline && (
        <span className={`mt-1 text-[10px] font-bold uppercase tracking-[0.22em] transition-colors duration-700 ${patriot ? "text-[#2F6FE6]" : "text-primary"}`}>
          {BRAND_TAGLINE}
        </span>
      )}
    </span>
  );
}
