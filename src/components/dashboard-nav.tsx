"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const items = [
  ["/dashboard", "Aperçu"],
  ["/dashboard/bookings", "Commandes"],
  ["/dashboard/demandes", "Demandes"],
  ["/dashboard/services", "Produits"],
  ["/dashboard/cartes", "Cartes NFC/QR"],
  ["/dashboard/offres", "Offres"],
  ["/dashboard/vitrine", "Vitrine"],
  ["/dashboard/stats", "Statistiques"],
  ["/dashboard/invoices", "Factures"],
  ["/dashboard/customers", "Clients"],
  ["/dashboard/prospection", "Prospection"],
  ["/dashboard/demos", "Sites démo"],
  ["/dashboard/postal", "Postal"],
  ["/dashboard/emails", "Emails"],
  ["/dashboard/posts", "Posts Google"],
  ["/dashboard/parrainages", "Parrainages"],
  ["/dashboard/ateliers", "Ateliers"],
  ["/dashboard/settings", "Réglages"],
] as const;

export function DashboardNav({ emailsNonLus = 0 }: { emailsNonLus?: number }) {
  const pathname = usePathname();
  return (
    <nav className="-mb-px flex items-center gap-1 overflow-x-auto">
      {items.map(([href, label]) => {
        const active = href === "/dashboard" ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              "whitespace-nowrap border-b-2 px-3 py-3 text-sm transition-colors",
              active
                ? "border-primary font-medium text-foreground"
                : "border-transparent text-muted-foreground hover:border-border hover:text-foreground"
            )}
          >
            {label}
            {href === "/dashboard/emails" && emailsNonLus > 0 && (
              <span className="ml-1 rounded-full bg-primary px-1.5 text-[10px] font-semibold text-primary-foreground">{emailsNonLus > 99 ? "99+" : emailsNonLus}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
