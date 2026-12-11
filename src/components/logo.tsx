import Image from "next/image";
import { cn } from "@/lib/utils";

export const BRAND = "SHW3D";
export const BRAND_TAGLINE = "Boutique officielle SHW 3DLAB";

/** Identité SHW3D : icône SHW officielle (orange sur noir) + mot SHW3D + « Boutique officielle ». */
export function Logo({ size = 28, withText = true, tagline = true, className }: {
  size?: number; withText?: boolean; tagline?: boolean; className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <Image src="/brand/shw-icone.png" alt="SHW" width={size} height={size} className="shrink-0 rounded-md" priority />
      {withText && (
        <span className="flex flex-col leading-none">
          <span className="text-lg font-black italic tracking-tight">
            SHW<span className="text-primary">3D</span>
          </span>
          {tagline && (
            <span className="mt-0.5 hidden text-[9px] font-semibold uppercase tracking-[0.18em] text-muted-foreground sm:block">
              {BRAND_TAGLINE}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
