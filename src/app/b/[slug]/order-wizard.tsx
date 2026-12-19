"use client";
import { carteVersCommande } from "@/lib/vitrine/carte";
import * as React from "react";
import { useRouter } from "next/navigation";
import { createPublicOrder } from "./actions";
import { formatCents, formatEuros } from "@/lib/utils";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Label, Textarea } from "@/components/ui";
import { NfcConfigurator, resumeConfig } from "@/components/nfc-configurator";
import { defaultConfig, legibilite, MODELES, objetOf, productImage, supplement, type NfcConfig, applyVariante, VARIANTES } from "@/lib/nfc-catalog";
import { applyOffers, type OfferLike } from "@/lib/offers";
import { libellePalier, paliers, prixUnitaire, prochainPalier } from "@/lib/prix";
import { OBJETS, type NfcObjet } from "@/lib/nfc-catalog";
import { mentionAbonnement } from "@/lib/mention-abonnement";
import { track } from "@/lib/track";
import { X } from "lucide-react";
import { AdresseInput } from "@/components/adresse-input";
import { formaterAdresse, type AdresseLivraison } from "@/lib/adresse";

type Addon = { id: string; name: string; price_cents: number };
export type Product = {
  id: string; name: string; description: string | null; category: string; with_nfc: boolean;
  price_cents: number; compare_at_cents: number | null; lead_days: number; image_url: string | null; addons: Addon[];
  price_tiers: unknown; couleurs_max: number; surface_imposee: string | null; logo_client: boolean; noms_multiples: boolean;
  sans_abonnement?: boolean; bi_tag?: boolean; code?: string | null; outil?: string | null; option_braille?: boolean; option_led?: boolean; option_grattoir?: boolean; contact_mois?: number | null; contact_abonnement?: number | null;
  pack_contents: { objet: NfcObjet; sansNfc?: boolean; quantite: number; libelle?: string }[] | null;
};

const FAMILLES = [["tout", "Tout"], ["cartes", "Cartes"], ["bitag", "Bi Tag"], ["porte_cle", "Porte-clés"], ["outils", "Cartes-outils"],
  ["presentoirs", "Présentoirs"], ["souvenirs", "Pour offrir"], ["packs", "Packs"]] as const;
type Famille = (typeof FAMILLES)[number][0];
function familleDe(p: Product): Famille {
  if (p.bi_tag) return "bitag";
  if (p.outil) return "outils";
  if (p.category === "pack") return "packs";
  if (p.category === "keychain") return "porte_cle";
  if (p.category === "souvenir") return "souvenirs";
  if (p.category === "card_holder" || p.category === "presentoir") return "presentoirs";
  return "cartes";
}

const CHOIX_CARTE = [
  ["carte-qr", "Carte QR", "Pour distribuer en nombre", "QR code imprimé, sans puce. Se scanne avec l'appareil photo."],
  ["carte-nfc-essentiel", "NFC Essentiel", "Pour démarrer avec le NFC", "Une couleur, puce NFC et QR de secours au dos."],
  ["carte-nfc-pro", "NFC Pro", "La plus complète", "Deux couleurs, votre logo, carte de contact modifiable."],
] as const;

const mention = (p: Product) => mentionAbonnement({ category: p.category, sansAbonnement: p.sans_abonnement, contactMoisInclus: p.contact_mois, contactAbonnementCents: p.contact_abonnement });

function objetProduit(p: Product): NfcObjet | null {
  return p.category === "pack" ? "carte" : objetOf(p.category);
}

function configPour(p: Product, avant: NfcConfig | null, modeleDefaut = "mecanique"): NfcConfig | null {
  const o = objetProduit(p);
  if (!o) return null;
  if (p.outil && o === "carte") modeleDefaut = `outil_${p.outil}`;                 // carte-outil : son modèle
  else if (avant && avant.modele.startsWith("outil_")) avant = null;
  const base = avant && avant.objet === o && avant.modele === (p.outil ? `outil_${p.outil}` : avant.modele) ? { ...avant, qr: !p.with_nfc ? true : avant.qr }
    : { ...defaultConfig(o, avant?.modele ?? modeleDefaut, !p.with_nfc), qr: !p.with_nfc || (o === "carte" && !["jauge", "pied"].includes(p.outil ?? "")) || o === "presentoir" || o === "souvenir" };   // QR de secours (promis sur la fiche) ; jauge et pied à coulisse : pas la place au dos, la puce suffit
  return {
    ...base, sansNfc: !p.with_nfc, unicolore: p.couleurs_max <= 1, biTag: Boolean(p.bi_tag) && p.with_nfc,
    outil: (p.outil && o === "carte" ? p.outil : "aucun") as NfcConfig["outil"],
    grattoir: p.option_grattoir ? base.grattoir : false, braille: p.option_braille ? base.braille : false, lumiere: p.option_led ? base.lumiere : "aucune",
    surface: (p.surface_imposee as NfcConfig["surface"]) ?? (base.surface === "carbone" && o !== "carte" ? "originale" : base.surface),
    logoId: p.logo_client ? base.logoId : undefined, noms: p.noms_multiples ? base.noms : [],
  };
}

export function OrderWizard({ slug, products, offers, stripeConnected, policy, prefill, initialModele }: {
  slug: string; products: Product[]; offers: OfferLike[]; stripeConnected: boolean; policy: string | null;
  initialProductId?: string; initialModele?: string; prefill?: { name?: string; email?: string; phone?: string; parrain?: string };
}) {
  const router = useRouter();
  // rien ne s'ouvre ni ne défile tout seul : le visiteur parcourt, le plein écran s'ouvre au clic
  const [product, setProduct] = React.useState<Product | null>(null);
  const [cfg, setCfg] = React.useState<NfcConfig | null>(null);

  const [qty, setQty] = React.useState(1);
  const [selectedAddons, setSelectedAddons] = React.useState<string[]>([]);
  const [delivery, setDelivery] = React.useState<"pickup" | "ship">("ship");
  const [adresse, setAdresse] = React.useState<AdresseLivraison | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [etape, setEtape] = React.useState<1 | 2>(1);
  const [famille, setFamille] = React.useState<Famille>("tout");
  const familles = FAMILLES.filter(([f]) => f === "tout" || products.some((p) => familleDe(p) === f));
  const visibles = products.filter((p) => famille === "tout" || familleDe(p) === famille);
  const objet = product ? objetProduit(product) : null;
  const fermer = () => { setProduct(null); setEtape(1); };

  React.useEffect(() => {               // plein écran : on bloque le défilement de la page derrière, Échap ferme
    if (!product) return;
    const avant = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") fermer(); };
    window.addEventListener("keydown", k);
    return () => { document.body.style.overflow = avant; window.removeEventListener("keydown", k); };
  }, [product?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  React.useEffect(() => { document.getElementById("config-corps")?.scrollTo({ top: 0 }); }, [etape]);

  React.useEffect(() => { if (product && objet) track("config_ouvert", { produit: product.id, objet }); }, [product?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  React.useEffect(() => {               // arrivée du nouveau configurateur : la carte déjà dessinée s'ouvre, avec sa quantité
    const q = new URLSearchParams(location.search), voulu = q.get("ouvrir") === "1" ? products.find((x) => x.id === q.get("p")) : undefined;
    if (voulu) {                                              // clic sur « personnaliser » d'une fiche : produit, modèle (?m) et version du présentoir (?v) déjà choisis
      const v = q.get("v"); pick(voulu);
      if (v && Object.hasOwn(VARIANTES, v)) setCfg((c) => (c?.objet === "presentoir" ? applyVariante(c, v) : c));
      return;
    }
    if (q.get("depuis") !== "carte") return;
    const p = products.find((x) => x.code === "carte-nfc-pro");
    let c: ReturnType<typeof carteVersCommande> = null;
    try { c = carteVersCommande(JSON.parse(location.hash.startsWith("#carte=") ? decodeURIComponent(location.hash.slice(7)) : sessionStorage.getItem("shw-commande") ?? "null")); } catch { /* stockage refusé ou lien abîmé */ }
    if (!p) return;
    if (!c) { pick(p); return; }
    setProduct(p); setSelectedAddons([]); setQty(c.quantite); setCfg(configPour(p, c.cfg)); setEtape(1);
    track("produit", { produit: p.id, detail: "configurateur" });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function pick(p: Product) {
    setProduct(p); setSelectedAddons([]); setQty(1); setCfg(configPour(p, cfg, initialModele && initialModele in MODELES ? initialModele : undefined)); setEtape(1);
    track("produit", { produit: p.id });
  }

  const addonsUnit = product ? product.addons.filter((a) => selectedAddons.includes(a.id)).reduce((s, a) => s + a.price_cents, 0) : 0;
  const supp = cfg ? supplement(cfg) : 0;
  const tiers = product ? paliers(product.price_tiers) : [];
  const unit = product ? prixUnitaire(product.price_cents, tiers, qty) + addonsUnit + supp : 0;
  const incitationPalier = product ? prochainPalier(tiers, qty, product.price_cents) : null;
  const gross = unit * qty;
  const off = product ? applyOffers(offers, product.id, qty, gross, unit) : null;
  const total = gross - (off?.discountCents ?? 0);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!product) return;
    if (cfg) { const pb = legibilite(cfg); if (pb.length > 0) { setError(pb[0]); return; } }
    if (delivery === "ship" && !adresse) { setError("Choisissez votre adresse de livraison dans la liste, ou saisissez-la manuellement."); return; }
    setLoading(true); setError(null);
    track("commande_debut", { produit: product.id, valeur: total });
    const fd = new FormData(e.currentTarget);
    const res = await createPublicOrder(slug, {
      service_id: product.id, quantity: qty, addon_ids: selectedAddons,
      customer_name: fd.get("customer_name"), customer_email: fd.get("customer_email"),
      customer_phone: fd.get("customer_phone") ?? "", personalization: fd.get("personalization") ?? "",
      config: cfg ?? undefined, delivery_method: delivery, shipping_address: delivery === "ship" && adresse ? formaterAdresse(adresse) : "",
      adresse: delivery === "ship" && adresse ? adresse : undefined,
      notes: fd.get("notes") ?? "", promo_code: fd.get("promo_code") ?? "",
    });
    setLoading(false);
    if (res.error) { setError(res.error); return; }
    if ("checkoutUrl" in res && res.checkoutUrl) { window.location.href = res.checkoutUrl; return; }
    router.push(`/b/${slug}/confirmed/${res.bookingId}`);
  }

  return (
    <div className="min-w-0 space-y-5">
      <div className="flex max-w-full min-w-0 gap-1 overflow-x-auto border-b [scrollbar-width:none]">
        {familles.map(([f, l]) => (
          <button key={f} type="button" onClick={() => { setFamille(f); track("famille", { detail: f }); }}
            className={`-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm ${famille === f ? "border-primary font-semibold" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
            {l}
          </button>
        ))}
      </div>

      {(famille === "tout" || famille === "cartes") && CHOIX_CARTE.every(([c]) => products.some((p) => p.code === c)) && (
        <div className="rounded-xl border p-4">
          <p className="text-sm font-semibold">Quelle carte choisir ?</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {CHOIX_CARTE.map(([c, nom, pour, quoi]) => {
              const p = products.find((x) => x.code === c)!;
              return (
                <button key={c} type="button" onClick={() => pick(p)} className="rounded-lg bg-muted/50 p-3 text-left hover:bg-accent">
                  <span className="flex items-baseline justify-between"><span className="font-semibold">{nom}</span><span className="font-bold">{formatEuros(p.price_cents)}</span></span>
                  <span className="block text-xs font-medium text-primary">{pour}</span>
                  <span className="mt-1 block text-xs text-muted-foreground">{quoi}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <Card>
        <CardContent className="grid gap-3 pt-6 sm:grid-cols-2 lg:grid-cols-3">
          {products.length === 0 && <p className="text-sm text-muted-foreground">Aucun produit disponible pour le moment.</p>}
          {visibles.map((p) => {
            const img = productImage(p.category, p.image_url, p.code);
            const remise = p.compare_at_cents && p.compare_at_cents > p.price_cents ? Math.round(100 - (p.price_cents * 100) / p.compare_at_cents) : 0;
            return (
              <button key={p.id} id={`produit-${p.id}`} type="button" onClick={() => pick(p)}
                className={`relative overflow-hidden rounded-lg border bg-background text-left transition hover:-translate-y-0.5 hover:shadow-md `}>
                {remise > 0 && <span className="absolute left-2 top-2 z-10 rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-primary-foreground">−{remise} %</span>}
                {!p.with_nfc && objetOf(p.category) && <span className="absolute right-2 top-2 z-10 rounded-full bg-black/75 px-2 py-0.5 text-[11px] font-semibold text-white">QR code</span>}
                {p.bi_tag && <span className="absolute right-2 top-2 z-10 rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-primary-foreground">Bi Tag · 2 liens</span>}
                {mention(p)?.sans && <span className="absolute bottom-2 left-2 z-10 rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] font-bold text-white">Sans abonnement</span>}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {img && <img src={img} alt={p.name} className="aspect-[4/3] w-full bg-white object-cover" loading="lazy" />}
                <div className="p-3">
                  <p className="font-medium leading-tight">{p.name}</p>
                  <p className="mt-1 flex items-baseline gap-2">
                    <span className="text-lg font-bold">{formatCents(p.price_cents)}</span>
                    {remise > 0 && <span className="text-sm text-muted-foreground line-through">{formatCents(p.compare_at_cents!)}</span>}
                  </p>
                  {mention(p) && <p className={`mt-1 text-xs ${mention(p)!.sans ? "font-medium text-emerald-600" : "text-muted-foreground"}`}>{mention(p)!.texte}</p>}
                  {paliers(p.price_tiers).length > 0 && (
                    <p className="mt-1 text-xs font-semibold text-primary">{paliers(p.price_tiers).map(libellePalier).join(" · ")}</p>
                  )}
                  {p.pack_contents && (
                    <ul className="mt-1 text-xs text-muted-foreground">
                      {p.pack_contents.map((x, i) => <li key={i}>• {x.libelle ?? `${x.quantite} × ${OBJETS[x.objet]}${x.sansNfc ? " QR" : " NFC"}`}</li>)}
                    </ul>
                  )}
                  {p.description && <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{p.description}</p>}
                  <span className="mt-3 block rounded-md bg-primary py-2 text-center text-sm font-semibold text-primary-foreground">
                    {objetOf(p.category) || p.category === "pack" ? "Créer la mienne" : "Choisir"}
                  </span>
                </div>
              </button>
            );
          })}
        </CardContent>
      </Card>

      {product && (
      <div className="fixed inset-0 z-50 flex flex-col bg-background" role="dialog" aria-modal="true">
        <div className="flex items-center gap-3 border-b px-4 py-3">
          <p className="min-w-0 flex-1 break-words text-sm font-semibold leading-tight sm:text-base">{product.name}</p>
          <div className="flex gap-1 text-sm">
            {([[1, "Design"], [2, "Commande"]] as const).map(([n, l]) => (
              <button key={n} type="button" onClick={() => setEtape(n)}
                className={`rounded-full px-3 py-1 ${etape === n ? "bg-primary font-semibold text-primary-foreground" : "text-muted-foreground hover:bg-accent"}`}>
                {n}. {l}
              </button>
            ))}
          </div>
          <button type="button" onClick={fermer} aria-label="Fermer" className="rounded-md p-1.5 hover:bg-accent"><X className="h-5 w-5" /></button>
        </div>
        <div id="config-corps" className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-6xl space-y-5 p-4">
        <div className={etape === 1 ? "space-y-4" : "hidden"}>
            {product.category === "pack" && (
              <p className="rounded-md bg-primary/10 p-3 text-sm">Créez votre design une fois : il est décliné sur tout le pack
                {product.pack_contents ? ` (${product.pack_contents.map((x) => x.libelle ?? `${x.quantite} × ${OBJETS[x.objet]}`).join(", ")})` : ""}.</p>
            )}
            {objet && cfg ? <NfcConfigurator value={cfg} onChange={setCfg}
              options={{ surfaceImposee: product.surface_imposee, unicolore: product.couleurs_max <= 1, logoClient: product.logo_client, contactModifiable: Boolean(product.contact_mois), braille: product.option_braille, led: product.option_led, grattoir: product.option_grattoir }} />
              : <p className="text-xs text-muted-foreground">Indiquez votre personnalisation (texte, couleur…) à l&apos;étape suivante.</p>}
            {product.addons.length > 0 && (
              <div className="space-y-2">
                <Label className="text-sm font-semibold">Options</Label>
                {product.addons.map((a) => (
                  <label key={a.id} className="flex cursor-pointer items-center justify-between rounded-md border p-3 text-sm hover:bg-accent">
                    <span className="flex items-center gap-2">
                      <input type="checkbox" checked={selectedAddons.includes(a.id)}
                        onChange={(e) => setSelectedAddons((prev) => e.target.checked ? [...prev, a.id] : prev.filter((id) => id !== a.id))} />
                      {a.name}
                    </span>
                    <span className="font-medium">+{formatCents(a.price_cents)}</span>
                  </label>
                ))}
              </div>
            )}
        </div>
        <div className={etape === 2 ? "mx-auto max-w-2xl" : "hidden"}>
            <form id="form-commande" onSubmit={submit} className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <Label>Quantité</Label>
                <div className="flex items-center rounded-md border">
                  <button type="button" className="px-3 py-1.5 text-lg" onClick={() => setQty((q) => Math.max(1, q - 1))}>−</button>
                  <input type="number" min={1} max={500} value={qty} className="w-14 border-x bg-transparent py-1.5 text-center"
                    onChange={(e) => setQty(Math.max(1, Math.min(500, Number(e.target.value) || 1)))} />
                  <button type="button" className="px-3 py-1.5 text-lg" onClick={() => setQty((q) => Math.min(500, q + 1))}>+</button>
                </div>
                {[incitationPalier, ...(off?.next ?? [])].filter(Boolean).map((n) => (
                  <span key={n} className="text-xs text-muted-foreground">{n}</span>
                ))}
              </div>

              {off?.paliersCadeau.filter((p) => !p.atteint).slice(0, 1).map((p) => (
                <div key={p.label} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span>{p.label} dès {formatEuros(p.minTotalCents)}</span>
                    <span className="text-muted-foreground">encore {formatEuros(p.minTotalCents - gross)}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${Math.min(100, (gross * 100) / p.minTotalCents)}%` }} />
                  </div>
                </div>
              ))}
              {product.noms_multiples && cfg && qty > 1 && (
                <div className="space-y-1.5">
                  <Label>Un nom par carte (optionnel, un par ligne — sinon le même nom partout)</Label>
                  <Textarea rows={Math.min(8, qty)} placeholder={`${cfg.nom}\nPrénom Nom\n…`}
                    value={cfg.noms.join("\n")}
                    onChange={(e) => setCfg({ ...cfg, noms: e.target.value.split("\n").map((x) => x.trim()).filter(Boolean).slice(0, qty) })} />
                </div>
              )}
              {!objet && (
                <div className="space-y-1.5"><Label>Personnalisation (nom, texte, couleur, lien…)</Label>
                  <Textarea name="personalization" maxLength={500} placeholder="Ex. « Garage Martin » — fond noir" /></div>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5"><Label>Nom complet</Label><Input name="customer_name" required defaultValue={prefill?.name ?? ""} /></div>
                <div className="space-y-1.5"><Label>Email</Label><Input name="customer_email" type="email" required defaultValue={prefill?.email ?? ""} /></div>
              </div>
              <div className="space-y-1.5"><Label>Téléphone</Label><Input name="customer_phone" defaultValue={prefill?.phone ?? ""} /></div>
              <div className="flex gap-2 text-sm">
                {([["ship", "Livraison"], ["pickup", "Retrait à l'atelier"]] as const).map(([v, l]) => (
                  <button key={v} type="button" onClick={() => setDelivery(v)}
                    className={`rounded-md border px-3 py-1.5 ${delivery === v ? "border-primary bg-accent font-medium" : ""}`}>{l}</button>
                ))}
              </div>
              {delivery === "ship" && (
                <fieldset className="space-y-1.5"><legend className="mb-1.5 text-sm font-medium">Adresse de livraison</legend>
                  <AdresseInput onChange={setAdresse} /></fieldset>
              )}
              <details className="text-sm" open={Boolean(prefill?.parrain)}>
                <summary className="cursor-pointer text-muted-foreground">Code promo ou message pour l&apos;atelier</summary>
                <div className="mt-2 grid gap-3 sm:grid-cols-2">
                  <Input name="promo_code" placeholder="CODE PROMO OU PARRAINAGE" className="uppercase" defaultValue={prefill?.parrain ?? ""} />
                  <Input name="notes" placeholder="Message (optionnel)" />
                </div>
              </details>

              <div className="space-y-1 rounded-lg border bg-muted/40 p-4 text-sm">
                <div className="flex justify-between"><span>{qty > 1 ? `${qty} × ` : ""}{product.name}</span>
                  <span>{prixUnitaire(product.price_cents, tiers, qty) < product.price_cents && <span className="mr-2 text-muted-foreground line-through">{formatCents(product.price_cents * qty)}</span>}
                    {formatCents(prixUnitaire(product.price_cents, tiers, qty) * qty)}</span></div>
                {addonsUnit > 0 && <div className="flex justify-between text-muted-foreground"><span>Options</span><span>+{formatCents(addonsUnit * qty)}</span></div>}
                {supp > 0 && <div className="flex justify-between text-muted-foreground"><span>Filament spécial</span><span>+{formatCents(supp * qty)}</span></div>}
                {off && off.discountCents > 0 && <div className="flex justify-between font-medium text-emerald-600"><span>{off.offerLabel}</span><span>−{formatCents(off.discountCents)}</span></div>}
                {off?.gifts.map((g) => <div key={g} className="flex justify-between font-medium text-emerald-600"><span>✓ {g}</span><span>offert</span></div>)}
                <div className="flex justify-between border-t pt-2 text-base font-bold"><span>Total</span><span>{formatCents(total)}</span></div>
                <p className="pt-1 text-xs text-muted-foreground">
                  Fabriqué à la commande en ~{product.lead_days} jours · {stripeConnected ? "paiement sécurisé" : "paiement à la remise"} · satisfait ou refait
                </p>
                {mention(product) && !mention(product)!.sans && <p className="text-xs text-muted-foreground">{mention(product)!.texte}. {mention(product)!.precision}</p>}
                {policy && <p className="text-xs text-muted-foreground">{policy}</p>}
              </div>

            </form>
        </div>
        </div>
        </div>
        <div className="border-t bg-background px-4 py-3">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-2">
            <div className="min-w-0 basis-full sm:basis-auto sm:flex-1">
              <p className="text-lg font-bold leading-tight">{formatCents(total)}
                <span className="ml-2 whitespace-nowrap text-xs font-normal text-muted-foreground"><span className="hidden sm:inline">expédiée </span>sous ~{product.lead_days} j<span className="hidden sm:inline">ours</span></span></p>
              {error ? <p className="truncate text-xs text-destructive">{error}</p>
                : <p className="truncate text-xs text-muted-foreground">{qty > 1 ? `${qty} × ` : ""}{cfg ? resumeConfig(cfg) : product.name}{off?.gifts.length ? ` · ${off.gifts.join(", ")} offert` : ""}</p>}
            </div>
            {etape === 2 && <Button type="button" variant="outline" className="shrink-0" onClick={() => setEtape(1)}>Retour</Button>}
            {etape === 1 ? (
              <Button type="button" size="lg" className="flex-1 sm:flex-none" onClick={() => {
                if (cfg) { const pb = legibilite(cfg); if (pb.length > 0) { setError(pb[0]); return; } }
                setError(null); setEtape(2); track("config_suivant", { produit: product.id });
              }}>Continuer</Button>
            ) : (
              <Button type="submit" form="form-commande" size="lg" className="flex-1 sm:flex-none" disabled={loading}>
                {loading ? "…" : stripeConnected ? "Payer" : <>Valider<span className="hidden sm:inline"> ma commande</span></>}
              </Button>
            )}
            {etape === 2 && (
              <p className="basis-full text-center text-[11px] leading-snug text-muted-foreground sm:text-right">
                En commandant, vous acceptez nos <a href="/legal/cgv" target="_blank" rel="noopener" className="underline">conditions générales de vente</a>.
              </p>
            )}
          </div>
        </div>
      </div>
      )}
    </div>
  );
}
