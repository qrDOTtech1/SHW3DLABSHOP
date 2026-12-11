import { cn } from "@/lib/utils";

export const BRAND = "SHW3D";
export const BRAND_TAGLINE = "Boutique officielle";

/** Logo SHW3D vectoriel (tools/marque/generer_marque.py) : version claire ou sombre selon le thème. */
export function Logo({ size = 28, className }: { size?: number; withText?: boolean; tagline?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex items-center", className)} style={{ height: size }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/shw3d.svg" alt="SHW3D" style={{ height: size * 0.82 }} className="w-auto dark:hidden" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/shw3d-sombre.svg" alt="SHW3D" style={{ height: size * 0.82 }} className="hidden w-auto dark:block" />
    </span>
  );
}
