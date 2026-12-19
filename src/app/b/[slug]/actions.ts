"use server";

import { db } from "@/lib/db";
import { publicOrderSchema } from "@/lib/validators";
import { appUrl, paiementEnLigne } from "@/lib/stripe";
import { sendEmail } from "@/lib/mailer";
import { bookingConfirmationEmail, newBookingProEmail } from "@/lib/emails";
import { headers } from "next/headers";
import { rateLimit } from "@/lib/rate-limit";
import { legibilite, objetOf, profilEffectif, summarize, supplement, toEngineSettings, type NfcConfig } from "@/lib/nfc-catalog";
import { applyOffers } from "@/lib/offers";
import { paliers, prixUnitaire } from "@/lib/prix";
import { creerLienCourt } from "@/lib/liens";
import { CREDIT, FORMAT_CODE, REMISE, verifierCode } from "@/lib/parrainage";
import { enqueueRender, renderHash } from "@/lib/nfc-render";
import { annulerEssai, attendPaiement, avecVerrou, cleClient, commandeDeLEssai, definitive, DejaPayee, empreinte, essaiDe, fermerPaiements, ouvrirPaiement, PaiementInjoignable, paiementPour, PATIENCE, REESSAYEZ, retiennentAvoir, seancePayee, usagesCode, type CommandeEssai } from "@/lib/essai-commande";
import { banConfirme, formaterAdresse, urlRechercheBan, validerManuelle, type BanFeature } from "@/lib/adresse";

/**
 * Public ordering flow (boutique SHW 3DLAB). The end customer has no account,
 * so every query is scoped by the business resolved from the public slug —
 * never from a client-provided business id.
 */

async function getBusinessBySlug(slug: string) {
  return db.business.findFirst({
    where: { slug, isActive: true },
    select: {
      id: true, name: true, slug: true, email: true, phone: true, address: true,
      logoUrl: true, stripeConnected: true, stripeAccountId: true,
    },
  });
}

/** Au scan : la page de contact, ou le lien choisi (souvenir : toujours le lien choisi). */
const enCarte = (c: NfcConfig, objet: string) => c.contact.mode === "carte" && objet !== "souvenir";

/** paye : déjà réglée (chez Stripe ou dans la base), seule sa page de confirmation est à montrer. enFabrication : pas réglée, mais l'atelier l'a commencée. */
type Reponse = { error?: string; checkoutUrl?: string | null; bookingId?: string; paye?: true; enFabrication?: true };

/**
 * Creates the order (+customer). Returns a Stripe checkout URL when online payment is possible.
 * Avec une clé d'essai (nouveau configurateur), la même demande rend la même commande : voir lib/essai-commande.
 */
export async function createPublicOrder(slug: string, input: unknown): Promise<Reponse> {
  const parsed = publicOrderSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = { ...parsed.data, customer_email: parsed.data.customer_email.toLowerCase() };

  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const trop = () => !rateLimit(`order:${ip}`, 8, 3600_000) || !rateLimit(`order:${slug}`, 60, 3600_000), TROP = { error: "Trop de commandes en peu de temps. Réessayez plus tard." };
  // avec une clé, revenir de Stripe et recliquer ne crée rien : la limite des commandes n'est comptée qu'à la création
  if (d.essai ? !rateLimit(`essai:${ip}`, 40, 3600_000) : trop()) return TROP;

  const business = await getBusinessBySlug(slug);
  if (!business) return { error: "Boutique introuvable." };

  // adresse de livraison : re-vérifiée côté serveur (BAN) ou contrôlée (saisie manuelle), puis reformatée ici
  let adresseCols: { adresseCp: string; adresseVille: string; adresseLat: number | null; adresseLon: number | null } | null = null;
  if (d.delivery_method === "ship" && d.adresse) {
    const a = d.adresse;
    if (a.mode === "ban") {
      if (!a.label || !a.rue.trim() || !a.cp.trim() || !a.ville.trim()) return { error: "Adresse incomplète : choisissez-la à nouveau dans la liste." };
      let f: BanFeature | undefined;
      try {
        const r = await fetch(urlRechercheBan(a.label, 1, false), { signal: AbortSignal.timeout(5000), cache: "no-store" });
        if (r.ok) f = ((await r.json()) as { features?: BanFeature[] }).features?.[0];
        else return { error: "Vérification de l'adresse indisponible pour le moment. Réessayez, ou saisissez l'adresse manuellement." };
      } catch {
        return { error: "Vérification de l'adresse indisponible pour le moment. Réessayez, ou saisissez l'adresse manuellement." };
      }
      if (!banConfirme(a, f)) return { error: "Adresse non reconnue par la Base Adresse Nationale : choisissez-la à nouveau dans la liste, ou saisissez-la manuellement." };
      a.pays = "France";
    } else {
      const pb = validerManuelle(a);
      if (pb) return { error: pb };
      a.lat = null; a.lon = null;
    }
    d.shipping_address = formaterAdresse(a);
    adresseCols = { adresseCp: a.cp.trim(), adresseVille: a.ville.trim(), adresseLat: a.lat ?? null, adresseLon: a.lon ?? null };
  }

  const service = await db.service.findFirst({
    where: { id: d.service_id, businessId: business.id, isActive: true },
  });
  if (!service) return { error: "Produit introuvable." };

  // produits configurables (cartes / porte-clés NFC) : config obligatoire, cohérente avec le produit
  // un pack se configure comme une carte (le même design décline tout le contenu du pack)
  const expectedObjet = service.category === "pack" ? "carte" : objetOf(service.category);
  if (expectedObjet) {
    if (!d.config) return { error: "Configurez votre carte avant de commander." };
    if (d.config.objet !== expectedObjet) return { error: "Configuration incompatible avec ce produit." };
    // version NFC ou QR seul : c'est le produit qui décide (jamais le navigateur)
    // ... comme le nombre de couleurs, la surface imposée, le logo client et les noms d'équipe
    d.config = {
      ...d.config, sansNfc: !service.withNfc, qr: !service.withNfc ? true : d.config.qr,
      unicolore: service.couleursMax <= 1,
      surface: (service.surfaceImposee as "originale" | "lisse" | "carbone" | null) ?? d.config.surface,
      logoId: service.logoClient ? d.config.logoId : undefined,
      noms: service.nomsMultiples && d.quantity > 1 ? d.config.noms.slice(0, d.quantity) : [],   // un seul exemplaire : c'est « nom » qui s'imprime, jamais un nom d'équipe resté en mémoire
    };
    if (d.config.logoId && !(await db.upload.findUnique({ where: { id: d.config.logoId }, select: { id: true } }))) {
      return { error: "Logo introuvable : envoyez-le à nouveau." };
    }
    const problems = legibilite(d.config);
    if (problems.length > 0) return { error: problems[0] };
    if (!enCarte(d.config, expectedObjet) && !/^https?:\/\/\S+$/.test(d.config.lien)) return { error: "Indiquez le lien à ouvrir (https://…), ou choisissez la carte de contact." };
  }

  // options: must be active and belong to THIS product/business
  const addons = (d.addon_ids?.length ?? 0) > 0
    ? await db.serviceAddon.findMany({
        where: {
          id: { in: d.addon_ids! }, serviceId: service.id,
          businessId: business.id, isActive: true,
        },
      })
    : [];
  if (addons.length !== (d.addon_ids?.length ?? 0)) {
    return { error: "Option invalide, recharge la page." };
  }

  type Suite = { r: Reponse; apres?: () => Promise<void> };          // apres : emails, envoyés une fois le verrou rendu
  const deposer = async (): Promise<Suite> => {
    const ancienne = d.essai ? await commandeDeLEssai(business.id, d.essai) : null;
    if (ancienne && definitive(ancienne)) {                             // « payée » seulement si elle l'est vraiment : l'atelier peut commencer avant d'être réglé
      const payee = ancienne.depositPaid || await seancePayee(ancienne, business).catch(() => null);
      return { r: { bookingId: ancienne.id, ...(payee ? { paye: true } : { enFabrication: true }) } };
    }
    const unit = prixUnitaire(service.priceCents, paliers(service.priceTiers), d.quantity)
      + addons.reduce((s, a) => s + a.priceCents, 0) + (d.config ? supplement(d.config) : 0);
    const gross = unit * d.quantity;
    // offres automatiques (remise quantité, cadeau) : même calcul que l'affichage du tunnel
    const offers = await db.offer.findMany({ where: { businessId: business.id, isActive: true }, orderBy: { sortOrder: "asc" } });
    const off = applyOffers(offers, service.id, d.quantity, gross, unit);
    const apresOffre = gross - off.discountCents;

    // promo code: active, in window, under usage limit — scoped to this business
    let promotion: { id: string; discountType: string; discountValue: number } | null = null;
    // code de parrainage (PRENOM-XXXX) : -10 EUR, verifications anti-abus dans lib/parrainage
    let parrainId: string | null = null, aRendre: CommandeEssai[] = [];
    const codeSaisi = (d.promo_code ?? "").trim().toUpperCase();
    if (codeSaisi && FORMAT_CODE.test(codeSaisi)) {
      const v = await verifierCode(business.id, codeSaisi, { email: d.customer_email, telephone: d.customer_phone,
        adresse: d.delivery_method === "ship" ? d.shipping_address : null }, apresOffre);
      const p = ancienne?.parrainage;                                   // l'essai à remplacer occupe déjà sa place dans le maximum annuel du parrain
      if ("error" in v && !(/nombre maximal/.test(v.error ?? "") && p?.statut === "en_attente" && p.parrain.codeParrain === codeSaisi)) return { r: { error: v.error } };
      parrainId = "error" in v ? p!.parrainId : v.parrainId;
    } else if (d.promo_code) {
      const code = d.promo_code.trim().toUpperCase();
      const promo = await db.promotion.findUnique({ where: { businessId_code: { businessId: business.id, code } } });
      const now = new Date();
      const valid = promo && promo.isActive
        && (!promo.startsAt || promo.startsAt <= now)
        && (!promo.endsAt || promo.endsAt >= now);
      if (!valid) return { r: { error: "Code promo invalide ou expiré." } };
      if (promo.usageLimit) {                                           // revenir de Stripe sans payer ne fait pas perdre son propre code
        const u = await usagesCode(promo.id, d.customer_email), autres = u.siens.filter((b) => b.id !== ancienne?.id), mien = u.siens.length - autres.length;
        if (u.total - mien - autres.length >= promo.usageLimit) return { r: { error: "Code promo invalide ou expiré." } };
        if (u.total - mien >= promo.usageLimit) aRendre = autres;       // le code passe à cette commande : ces essais-là ne doivent plus pouvoir être payés avec
      }
      promotion = promo;
    }
    const discount = promotion
      ? Math.min(apresOffre, promotion.discountType === "fixed"
          ? promotion.discountValue
          : Math.round((apresOffre * promotion.discountValue) / 100))
      : 0;
    const remiseParrain = parrainId ? Math.min(REMISE, apresOffre) : 0;
    const avantAvoir = apresOffre - discount - remiseParrain;
    // avoir de parrainage du client (meme email) : deduit automatiquement, debite au paiement
    // une autre commande à payer l'a déjà déduit : il n'est plus libre tant qu'elle vit
    const retenues = (await retiennentAvoir(business.id, d.customer_email)).filter((b) => b.id !== ancienne?.id && !aRendre.some((x) => x.id === b.id));
    let retenu = retenues.reduce((s, b) => s + b.avoirUtiliseCents, 0);
    // sans clé (ancien parcours), revenir de Stripe refait une commande : l'essai d'avant du même produit laisse sa place, le client garde son avoir
    if (!d.essai) for (const b of retenues.filter((b) => b.status === "pending" && b.serviceId === service.id && !essaiDe(b.configJson))) {
      try { if (!await fermerPaiements(b, business)) { aRendre.push(b); retenu -= b.avoirUtiliseCents; } } catch (e) { console.error("[avoir] essai précédent gardé", b.id, e); }
    }
    const clientConnu = await db.customer.findFirst({ where: { businessId: business.id, email: d.customer_email }, select: { avoirCents: true } });
    const avance = ancienne && !ancienne.depositAmountCents && ancienne.customer.email === d.customer_email ? ancienne.avoirUtiliseCents : 0;   // déjà débité pour cet essai : il sera rendu
    const avoir = Math.min(Math.max(0, (clientConnu?.avoirCents ?? 0) + avance - retenu), avantAvoir);
    const total = avantAvoir - avoir;

    const now = new Date();
    const ready = new Date(now.getTime() + service.durationMinutes * 60_000);
    const payOnline = total > 0 && paiementEnLigne(business);

    const marque = empreinte({ service: service.id, quantite: d.quantity, config: d.config, perso: d.personalization || "", nom: d.customer_name, email: d.customer_email, tel: d.customer_phone || "", livraison: d.delivery_method,
      adresse: d.delivery_method === "ship" ? d.shipping_address!.trim() : "", notes: d.notes || "", options: addons.map((a) => [a.id, a.priceCents]).sort(), code: codeSaisi, total });
    if (ancienne && essaiDe(ancienne.configJson)?.empreinte === marque) {     // rien n'a changé : la même commande, la même page de paiement, pas de nouvel email
      if (!attendPaiement(ancienne)) return { r: { bookingId: ancienne.id } };
      const p = await paiementPour(ancienne, business, slug);
      return { r: "url" in p ? { checkoutUrl: p.url, bookingId: ancienne.id } : { bookingId: ancienne.id, paye: true } };
    }
    if (d.essai && trop()) return { r: TROP };
    // le contenu a changé : les anciennes pages de paiement sont fermées AVANT toute écriture, l'ancien prix ne peut plus être payé
    if (ancienne && await fermerPaiements(ancienne, business)) return { r: { bookingId: ancienne.id, paye: true } };
    for (const b of aRendre) if (await fermerPaiements(b, business)) return { r: { error: "Code promo invalide ou expiré." } };

    // produit configurable : lien court, réglages du moteur et photo, propres à CETTE commande
    let configJson: object | undefined, personalization = d.personalization || null, codeCourt: string | null = null, codeVerso: string | null = null;
    const essai = d.essai ? { _essai: { cle: d.essai, empreinte: marque } } : {};
    let config = d.config;
    if (config && expectedObjet) {
      // lien court shw3d.pro/r/… : c'est lui qui est imprimé (QR) et écrit dans la puce ; la destination se change à vie
      // la carte de contact numérique (ou le lien choisi) s'ouvre au scan ; modifiable N mois selon le produit
      {
        const carte = enCarte(config, expectedObjet);
        const mois = service.contactMoisInclus;
        try {
          const court = await creerLienCourt(carte ? appUrl("/") : config.lien, null, {
            // modifiable : livree vierge (seul ce que le client a saisi), il la configure a reception ;
            // QR / Essentiel (non modifiable) : pre-remplie avec la carte, sinon elle resterait « en configuration »
            mode: carte ? "carte" : "lien", profil: carte ? (mois ? config.contact.profil : profilEffectif(config)) : undefined,
            modifiableJusquau: mois ? new Date(Date.now() + mois * 30.44 * 86400_000) : null,
          });
          codeCourt = court.split("/r/")[1] ?? null;
          config = { ...config, lien: court };
          if (config.biTag && !config.sansNfc) {             // Bi Tag : la puce du verso a aussi son lien court (modifiable)
            const verso = await creerLienCourt(config.lienVerso, null, { mode: "lien" });
            codeVerso = verso.split("/r/")[1] ?? null;
            config = { ...config, lienVerso: verso };
          }
        } catch (e) { console.error("[liens] lien court impossible", e); }
      }
      const engine = {
        ...toEngineSettings(config),
        ...(service.category === "pack" && Array.isArray(service.packContents) ? { pack: service.packContents } : {}),
      };
      configJson = { ...engine, ...essai, _config: config, _renderHash: renderHash(toEngineSettings(config)) };
      // le rendu photo EXACT de la commande part en file (le worker de l'atelier le calcule ; jamais bloquant)
      try { await enqueueRender(config); } catch (e) { console.error("[nfc] enqueue render failed", e); }
      personalization = summarize(config);
    } else if (d.essai) configJson = essai;

    // upsert customer by email within this business
    const existing = await db.customer.findFirst({
      where: { businessId: business.id, email: d.customer_email },
    });
    const customer = existing
      ? await db.customer.update({
          where: { id: existing.id },
          data: { fullName: d.customer_name, phone: d.customer_phone || null },
        })
      : await db.customer.create({
          data: {
            businessId: business.id, fullName: d.customer_name,
            email: d.customer_email, phone: d.customer_phone || null,
          },
        });

    const oublierLiens = () => db.shortLink.deleteMany({ where: { code: { in: [codeCourt, codeVerso].filter((c): c is string => Boolean(c)) }, bookingId: null } }).catch(() => null);
    const order = await db.$transaction(async (tx) => {
      for (const b of ancienne ? [ancienne, ...aRendre] : aRendre) await annulerEssai(tx, b);      // même transaction : jamais deux commandes, jamais zéro
      const created = await tx.booking.create({
        data: {
          businessId: business.id, serviceId: service.id, customerId: customer.id,
          status: "pending", startsAt: now, endsAt: ready,
          quantity: d.quantity, personalization,
          ...(configJson ? { configJson: configJson as object } : {}),
          deliveryMethod: d.delivery_method,
          shippingAddress: d.delivery_method === "ship" ? d.shipping_address!.trim() : null,
          ...(adresseCols ?? {}),
          totalPriceCents: total,
          depositAmountCents: payOnline ? total : 0,
          depositPaid: false,
          promotionId: promotion?.id ?? null, discountCents: discount + remiseParrain, avoirUtiliseCents: avoir,
          offerLabel: off.offerLabel, offerDiscountCents: off.discountCents,
          giftLabel: off.gifts.length ? off.gifts.join(" + ") : null,
          notes: d.notes || null,
        },
      });
      if (parrainId) {
        await tx.parrainage.create({ data: { businessId: business.id, parrainId, filleulId: customer.id, bookingId: created.id,
          remiseCents: remiseParrain, creditCents: CREDIT } });
      }
      if (!payOnline && avoir > 0) {             // pas de paiement en ligne : l'avoir est debite tout de suite
        await tx.customer.update({ where: { id: customer.id }, data: { avoirCents: { decrement: avoir } } });
      }
      if (promotion) {
        await tx.promotionRedemption.create({
          data: { businessId: business.id, promotionId: promotion.id, bookingId: created.id },
        });
      }
      if (addons.length > 0) {
        // snapshot name+price so later option edits don't rewrite history
        await tx.bookingAddon.createMany({
          data: addons.map((a) => ({
            businessId: business.id, bookingId: created.id, name: a.name, priceCents: a.priceCents,
          })),
        });
      }
      await tx.bookingStatusHistory.create({
        data: { businessId: business.id, bookingId: created.id, oldStatus: null, newStatus: "pending" },
      });
      return created;
    }).catch(async (e) => { await oublierLiens(); throw e; });

    if (codeCourt) await db.shortLink.update({ where: { code: codeCourt }, data: { bookingId: order.id } }).catch(() => null);
    if (codeVerso) await db.shortLink.update({ where: { code: codeVerso }, data: { bookingId: order.id } }).catch(() => null);
    const trackUrl = appUrl(`/cancel/${order.publicCancelToken}`);
    if (!ancienne) await db.event.create({ data: { type: "commande", produit: service.id, modele: d.config?.modele ?? null,
      objet: d.config?.objet ?? null, valeur: total } }).catch(() => null);
    const label = `${d.quantity > 1 ? `${d.quantity} × ` : ""}${service.name}`;

    // notify the maker — they must not have to poll their dashboard
    const prevenir = () => sendEmail({
      type: "new_booking_pro", to: business.email,
      ...newBookingProEmail({
        customerName: d.customer_name, customerPhone: d.customer_phone || null,
        serviceName: label, startsAt: now.toISOString(), timezone: "Europe/Paris",
        totalCents: total, depositCents: payOnline ? total : 0, depositPaid: false,
        vehicle: [personalization ? `« ${personalization.slice(0, 90)} »` : null,
          d.delivery_method === "ship" ? "Expédition" : "Retrait",
          ancienne && `Remplace la commande ${ancienne.id.slice(0, 8).toUpperCase()}, annulée sans paiement`].filter(Boolean).join(" · "),
        dashboardUrl: appUrl(`/dashboard/bookings/${order.id}`),
      }),
      businessId: business.id, bookingId: order.id,
    });

    if (payOnline) {
      // Checkout Session : compte de la plateforme (mode direct) ou compte connecté (mode connect).
      const p = { id: order.id, totalPriceCents: total, quantity: d.quantity, produit: service.name, email: d.customer_email };
      if (d.essai) {
        // Stripe en panne : la commande reste à payer, sans devenir « paiement à la remise » ; le prochain essai ouvre sa page de paiement
        try { return { r: { checkoutUrl: await ouvrirPaiement(p, business, slug, PATIENCE), bookingId: order.id }, apres: prevenir }; }
        catch (e) { console.error("[stripe] checkout create failed", e); return { r: { error: REESSAYEZ }, apres: prevenir }; }
      }
      try {
        return { r: { checkoutUrl: await ouvrirPaiement(p, business, slug, PATIENCE), bookingId: order.id }, apres: prevenir };
      } catch (e) {
        console.error("[stripe] checkout create failed", e);
        // Stripe failed mid-flow: keep the order, clear the phantom online payment.
        // l'avoir n'attend plus de paiement : il est débité maintenant, comme pour toute commande réglée à la remise
        await db.$transaction(async (tx) => {
          await tx.booking.update({ where: { id: order.id }, data: { depositAmountCents: 0 } });
          if (avoir > 0) await tx.customer.update({ where: { id: customer.id }, data: { avoirCents: { decrement: avoir } } });
        });
      }
    }

    // no online payment — order is received, pay at handover; confirm by email
    return { r: { bookingId: order.id }, apres: async () => {
      await prevenir();
      await sendEmail({
        type: "booking_confirmation", to: d.customer_email,
        ...bookingConfirmationEmail({
          businessName: business.name, customerName: d.customer_name, serviceName: label,
          startsAt: now.toISOString(), timezone: "Europe/Paris",
          totalCents: total, depositCents: 0, cancelUrl: trackUrl,
        }),
        businessId: business.id, bookingId: order.id,
      });
    } };
  };

  try {
    // une à la fois pour ce dessin, cette personne (avoir) et ce code (nombre d'utilisations) : le compte et la commande ne peuvent pas se croiser
    const code = (d.promo_code ?? "").trim().toUpperCase();
    const { r, apres } = await avecVerrou([...(d.essai ? [d.essai] : []), cleClient(d.customer_email), ...(code ? [`code:${code}`] : [])], deposer);
    await apres?.();
    return r;
  } catch (e) {
    if (e instanceof PaiementInjoignable) return { error: REESSAYEZ };
    if (e instanceof DejaPayee) return { bookingId: e.id, paye: true };
    throw e;
  }
}
