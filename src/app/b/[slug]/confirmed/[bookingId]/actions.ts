"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { attendPaiement, avecVerrou, commandeEntiere, essaiDe, PaiementInjoignable, paiementPour } from "@/lib/essai-commande";
import { rateLimit } from "@/lib/rate-limit";

/** « Reprendre le paiement » : la page Stripe encore ouverte, sinon une nouvelle pour LA MÊME commande. Même accès que la page : l'adresse secrète de la commande. */
export async function reprendrePaiement(slug: string, bookingId: string) {
  const ici = `/b/${encodeURIComponent(slug)}/confirmed/${encodeURIComponent(bookingId)}`;
  let vers = `${ici}?paid=0&souci=1`;
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (rateLimit(`reprise:${ip}`, 30, 3600_000)) {
    const business = await db.business.findFirst({ where: { slug, isActive: true }, select: { id: true, name: true, stripeConnected: true, stripeAccountId: true } });
    const b = business && await commandeEntiere(bookingId, business.id);
    if (!business || !b) vers = ici;
    else try {                                                        // même verrou que la commande : le client peut aussi recliquer « Payer » dans un autre onglet
      vers = await avecVerrou(essaiDe(b.configJson)?.cle ?? b.id, async () => {
        const a = await commandeEntiere(b.id, business.id);
        if (!a || !attendPaiement(a) || !a.customer.email) return ici;                // payée ou annulée entre-temps : la page le dira
        const p = await paiementPour(a, business, slug);
        return "url" in p ? p.url : `${ici}?paid=1`;
      });
    } catch (e) { if (!(e instanceof PaiementInjoignable)) console.error("[reprise]", e); }
  }
  redirect(vers);
}
