"use client";
import * as React from "react";
import { cn } from "@/lib/utils";
import { logoPatriot } from "@/lib/patriot";

export const BRAND = "SHW3D";
export const BRAND_TAGLINE = "Boutique officielle";

/** Logo SHW3D vectoriel (tools/marque) : clair ou sombre selon le thème ; bleu, blanc, rouge certains jours (lib/patriot). */
export function Logo({ size = 28, className, tagline = false }: { size?: number; withText?: boolean; tagline?: boolean; className?: string }) {
  const [patriot, setPatriot] = React.useState(false);
  React.useEffect(() => { setPatriot(logoPatriot()); }, []);
  const v = patriot ? "-patriot" : "";
  return (
    <span className={cn("inline-flex flex-col items-start leading-none", className)}>
      <span className="inline-flex items-center" style={{ height: size }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/brand/shw3d${v}.svg`} alt="SHW3D" style={{ height: size * 0.82 }} className="w-auto dark:hidden" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/brand/shw3d${v}-sombre.svg`} alt="SHW3D" style={{ height: size * 0.82 }} className="hidden w-auto dark:block" />
      </span>
      {tagline && <span className={`mt-1 text-[10px] font-bold uppercase tracking-[0.22em] ${patriot ? "text-[#2F6FE6]" : "text-primary"}`}>{BRAND_TAGLINE}</span>}
    </span>
  );
}
