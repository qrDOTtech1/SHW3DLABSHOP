/** Petite base en mémoire qui parle comme Prisma, pour les essais de commande. Seulement ce que ces parcours utilisent ; un filtre inconnu lève une erreur au lieu de passer en silence. */
type L = Record<string, unknown> & { id: string };
const T: Record<string, L[]> = {}, table = (t: string) => (T[t] ??= []);
let n = 0;
const DEFAUTS: Record<string, object> = { booking: { status: "pending", depositPaid: false, depositAmountCents: 0, discountCents: 0, avoirUtiliseCents: 0, trackingNumber: null }, customer: { avoirCents: 0, refusEmails: false, codeParrain: null, jetonEmail: "j" },
  nfcRender: { status: "pending", attempts: 0, claimedAt: null }, payment: { status: "pending" }, parrainage: { statut: "en_attente" }, shortLink: { clics: 0, puceEcriteLe: null, walletObjetId: null, stripeSubscriptionId: null, suspendu: false }, emailLog: { status: "sent" } };
/** Relations : [table, est-ce une liste, clé chez moi, clé chez l'autre]. */
const REL: Record<string, Record<string, [string, boolean, string, string]>> = {
  booking: { customer: ["customer", false, "customerId", "id"], service: ["service", false, "serviceId", "id"], business: ["business", false, "businessId", "id"], payments: ["payment", true, "id", "bookingId"], parrainage: ["parrainage", false, "id", "bookingId"], bookingAddons: ["bookingAddon", true, "id", "bookingId"] },
  parrainage: { parrain: ["customer", false, "parrainId", "id"], booking: ["booking", false, "bookingId", "id"], filleul: ["customer", false, "filleulId", "id"] }, customer: { bookings: ["booking", true, "id", "customerId"] }, business: { settings: ["businessSettings", false, "id", "businessId"] },
};
const val = (x: unknown) => (x instanceof Date ? x.getTime() : x);
function convient(t: string, l: L, w: Record<string, unknown> = {}): boolean {
  return Object.entries(w).every(([k, c]) => {
    if (c === undefined) return true;
    if (k === "OR") return (c as object[]).some((x) => convient(t, l, x as Record<string, unknown>));
    if (k === "NOT") return !convient(t, l, c as Record<string, unknown>);
    if (k === "businessId_code") return convient(t, l, c as Record<string, unknown>);
    const r = REL[t]?.[k];
    if (r) {
      const liees = table(r[0]).filter((x) => x[r[3]] === l[r[2]]), f = c as Record<string, Record<string, unknown>>;
      if (!r[1]) return liees.length > 0 && convient(r[0], liees[0], f as Record<string, unknown>);
      return (!f.some || liees.some((x) => convient(r[0], x, f.some))) && (!f.none || !liees.some((x) => convient(r[0], x, f.none)));
    }
    const v = val(l[k] ?? null);
    if (c === null || typeof c !== "object" || c instanceof Date) return v === val(c);
    return Object.entries(c as Record<string, unknown>).every(([op, x]) => {
      const a = v as number, b = val(x) as number;
      switch (op) {
        case "path": return (x as string[]).reduce<unknown>((o, p) => (o as Record<string, unknown> | null)?.[p], l[k]) === (c as { equals: unknown }).equals;
        case "equals": return "path" in (c as object) || ((c as { mode?: string }).mode ? String(v).toLowerCase() === String(x).toLowerCase() : v === val(x));
        case "mode": return true;
        case "in": return (x as unknown[]).includes(v); case "not": return v !== val(x);
        case "gt": return v !== null && a > b; case "gte": return v !== null && a >= b; case "lt": return v !== null && a < b; case "lte": return v !== null && a <= b;
        default: throw new Error(`filtre non prévu : ${t}.${k}.${op}`);
      }
    });
  });
}
function habiller(t: string, l: L, inc?: Record<string, unknown>): L {
  const o: L = { ...l };
  for (const [k, c] of Object.entries(inc ?? {})) { const r = REL[t]?.[k]; if (!c || !r) continue; const p = c as { include?: Record<string, unknown>; select?: Record<string, unknown> }, v = table(r[0]).filter((x) => x[r[3]] === l[r[2]]).map((x) => habiller(r[0], x, p.include ?? p.select)); o[k] = r[1] ? v.sort((a, b) => Number(b.createdAt) - Number(a.createdAt)) : v[0] ?? null; }
  return o;
}
const poser = (l: L, d: Record<string, unknown>) => { for (const [k, v] of Object.entries(d)) { const x = v as { increment?: number; decrement?: number } | null; l[k] = x && typeof x === "object" && "increment" in x ? Number(l[k]) + x.increment! : x && typeof x === "object" && "decrement" in x ? Number(l[k]) - x.decrement! : v; } };
type A = { where?: Record<string, unknown>; data?: unknown; include?: Record<string, unknown>; select?: Record<string, unknown>; orderBy?: Record<string, string>; take?: number };
const passe = () => new Promise((ok) => setImmediate(ok));                    // laisse la main : deux demandes simultanées s'entrelacent vraiment
function modele(t: string) {
  const creer = (d: Record<string, unknown>) => { if (t === "parrainage" && table(t).some((x) => x.bookingId === d.bookingId)) throw new Error("unique"); const l = { id: `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`, createdAt: new Date(), ...(t === "booking" ? { publicCancelToken: `t${n}` } : {}), ...DEFAUTS[t], ...d } as L; table(t).push(l); return l; };
  const trouver = async (a: A = {}) => { await passe(); let l = table(t).filter((x) => convient(t, x, a.where)); const [k, s] = Object.entries(a.orderBy ?? {})[0] ?? []; if (k) l = l.map((x, i) => [x, i] as const).sort((x, y) => (Number(val(x[0][k])) - Number(val(y[0][k])) || x[1] - y[1]) * (s === "desc" ? -1 : 1)).map((x) => x[0]); return l.slice(0, a.take ?? l.length).map((x) => habiller(t, x, a.include ?? a.select)); };
  const un = async (a: A) => (await trouver(a))[0] ?? null;
  return { findMany: trouver, findFirst: un, findUnique: un, count: async (a: A) => (await trouver(a)).length, create: async (a: A) => { await passe(); return { ...creer(a.data as Record<string, unknown>) }; },
    createMany: async (a: A) => { (a.data as Record<string, unknown>[]).forEach(creer); }, update: async (a: A) => { await passe(); const l = table(t).find((x) => convient(t, x, a.where)); if (!l) throw new Error(`${t} introuvable`); poser(l, a.data as Record<string, unknown>); return { ...l }; },
    updateMany: async (a: A) => { await passe(); const l = table(t).filter((x) => convient(t, x, a.where)); l.forEach((x) => poser(x, a.data as Record<string, unknown>)); return { count: l.length }; },
    deleteMany: async (a: A) => { await passe(); const avant = table(t).length; T[t] = table(t).filter((x) => !convient(t, x, a.where)); return { count: avant - T[t].length }; } };
}
/** Verrous : tenus jusqu'à la fin de la transaction, comme pg_advisory_xact_lock. */
const verrous = new Map<string, Promise<void>>();
export const tables = T;
export const base: Record<string, unknown> = new Proxy({} as Record<string, unknown>, { get: (o, t: string) => (t === "then" ? undefined : t === "$transaction" ? transaction : (o[t] ??= modele(t))) });
async function transaction(f: unknown) {
  if (Array.isArray(f)) return Promise.all(f);
  const rendre: (() => void)[] = [];
  const tx = new Proxy({}, { get: (_, t: string) => t === "$executeRaw" ? async (_s: unknown, cle: string) => { const precedent = verrous.get(cle); let ok!: () => void; verrous.set(cle, new Promise<void>((r) => { ok = r; })); rendre.push(ok); await precedent; } : base[t] });
  try { return await (f as (t: unknown) => Promise<unknown>)(tx); } finally { rendre.forEach((r) => r()); }
}
export function vider(contenu: Record<string, object[]>) { for (const k of Object.keys(T)) delete T[k]; for (const [t, l] of Object.entries(contenu)) T[t] = l.map((x) => ({ id: `${t}-${++n}`, createdAt: new Date(0), ...DEFAUTS[t], ...x })) as L[]; }
