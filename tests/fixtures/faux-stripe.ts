/** Faux Stripe : pages de paiement en mémoire, pannes à la demande. Sert aussi de moteur au petit serveur d'essai. */
export type Seance = { id: string; status: "open" | "complete" | "expired"; payment_status: string; url: string | null; amount_total: number; metadata: Record<string, string>; expires_at: number };
export const faux = { seances: [] as Seance[], appels: [] as string[], panne: "" as string, avantExpirer: null as null | ((s: Seance) => void) };
export const remettre = () => { faux.seances = []; faux.appels = []; faux.panne = ""; faux.avantExpirer = null; };
const erreur = (type: string, message: string, code?: string) => Object.assign(new Error(message), { type, code }), vu = (a: string) => { faux.appels.push(a); if (faux.panne.split(" ").includes(a) || faux.panne === "tout") throw erreur("StripeConnectionError", "Stripe ne répond pas"); };
const trouver = (id: string) => { const s = faux.seances.find((x) => x.id === id); if (!s) throw erreur("StripeInvalidRequestError", "No such session", "resource_missing"); return s; };
export const payer = (id: string) => Object.assign(trouver(id), { status: "complete", payment_status: "paid", url: null });
export class FauxStripe {
  checkout = { sessions: {
    create: async (p: { line_items: { price_data: { unit_amount: number } }[]; metadata: Record<string, string>; expires_at: number }) => { await new Promise((ok) => setTimeout(ok, 5)); vu("create"); const id = `cs_test_${faux.seances.length + 1}`, s: Seance = { id, status: "open", payment_status: "unpaid", url: `https://checkout.stripe.test/${id}`, amount_total: p.line_items[0].price_data.unit_amount, metadata: p.metadata, expires_at: p.expires_at }; faux.seances.push(s); return { ...s }; },
    retrieve: async (id: string) => { vu("retrieve"); return { ...trouver(id) }; },
    expire: async (id: string) => { vu("expire"); const s = trouver(id); faux.avantExpirer?.(s); if (s.status !== "open") throw erreur("StripeInvalidRequestError", "Only open sessions can be expired"); Object.assign(s, { status: "expired", url: null }); return { ...s }; },
  } };
}
