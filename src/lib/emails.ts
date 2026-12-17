import { formatCents, formatDateTime } from "@/lib/utils";

/** Logo hébergé sur le site (PNG : Gmail et Outlook n'affichent pas le SVG). */
const LOGO = "https://shw3d.pro/brand/email/logo.png";

export const layout = (title: string, body: string, footer = "") => `<!DOCTYPE html>
<html><body style="margin:0;padding:0;background:#f4f4f5;font-family:Segoe UI,Arial,sans-serif;color:#18181b;">
<div style="max-width:560px;margin:24px auto;background:#ffffff;border-radius:8px;border:1px solid #e4e4e7;overflow:hidden;">
  <div style="padding:20px 28px 0 28px;">
    <a href="https://shw3d.pro"><img src="${LOGO}" width="150" alt="SHW3D" style="display:block;border:0;height:auto;width:150px;"></a>
  </div>
  <div style="padding:14px 28px 18px 28px;border-bottom:1px solid #e4e4e7;">
    <strong style="font-size:16px;">${title}</strong>
  </div>
  <div style="padding:24px 28px;font-size:14px;line-height:1.6;">${body}</div>
  <div style="padding:16px 28px;border-top:1px solid #e4e4e7;font-size:12px;color:#71717a;">
    ${footer || 'SHW3D — Boutique officielle · <a href="https://shw3d.pro" style="color:#71717a;">shw3d.pro</a>'}
  </div>
</div></body></html>`;

type BookingInfo = {
  businessName: string;
  customerName: string;
  serviceName: string;
  startsAt: string;
  timezone: string;
  totalCents: number;
  depositCents: number;
  cancelUrl?: string;
};

export function welcomeEmail(name: string) {
  return {
    subject: "Bienvenue sur SHW3D",
    html: layout(
      "Bienvenue sur SHW3D",
      `<p>Bonjour ${name || ""},</p>
       <p>Votre compte est prêt. Prochaines étapes :</p>
       <ol><li>Créez votre atelier</li><li>Ajoutez vos produits</li><li>Connectez Stripe pour encaisser</li><li>Partagez le lien de votre boutique</li></ol>
       <p>Bonne fabrication !</p>`
    ),
  };
}

export function bookingConfirmationEmail(b: BookingInfo) {
  return {
    subject: `Commande reçue — ${b.businessName}`,
    html: layout(
      `Commande reçue chez ${b.businessName}`,
      `<p>Bonjour ${b.customerName},</p>
       <p>Votre commande est enregistrée :</p>
       <table style="width:100%;font-size:14px;">
         <tr><td style="padding:4px 0;color:#71717a;">Produit</td><td><strong>${b.serviceName}</strong></td></tr>
         <tr><td style="padding:4px 0;color:#71717a;">Date</td><td><strong>${formatDateTime(b.startsAt, b.timezone)}</strong></td></tr>
         <tr><td style="padding:4px 0;color:#71717a;">Prix total</td><td>${formatCents(b.totalCents)}</td></tr>
         ${b.depositCents > 0 ? `<tr><td style="padding:4px 0;color:#71717a;">Payé en ligne</td><td>${formatCents(b.depositCents)}</td></tr>` : ""}
       </table>
       ${b.cancelUrl ? `<p style="margin-top:16px;">Suivre ou annuler ma commande : <a href="${b.cancelUrl}">ouvrir ma commande</a></p>` : ""}`,
      `Commande chez ${b.businessName}.`
    ),
  };
}

export function paymentConfirmationEmail(b: BookingInfo, codeParrain?: string | null, blocWallet = "") {
  return {
    subject: `Paiement reçu — ${b.businessName}`,
    html: layout(
      "Paiement confirmé",
      `<p>Bonjour ${b.customerName},</p>
       <p>Nous avons bien reçu votre paiement de <strong>${formatCents(b.depositCents)}</strong> pour :</p>
       <p><strong>${b.serviceName}</strong> — ${formatDateTime(b.startsAt, b.timezone)}</p>
       ${b.totalCents - b.depositCents > 0 ? `<p>Reste à régler à la remise : ${formatCents(b.totalCents - b.depositCents)}.</p>` : "<p>Votre commande passe en fabrication.</p>"}
       ${codeParrain ? `<p style="margin-top:20px;padding:12px;background:#fff7ed;border-radius:6px;">
         <strong>Votre code de parrainage : ${codeParrain}</strong><br>
         Offrez 10 € à un professionnel de votre entourage sur sa première commande, et recevez 10 € d'avoir quand il commande :
         <a href="${process.env.NEXT_PUBLIC_APP_URL ?? "https://shw3d.pro"}/parrainage/${codeParrain}">votre lien à partager</a>.</p>` : ""}
       ${blocWallet}`,
      `Paiement traité pour ${b.businessName}.`
    ),
  };
}

export function reviewRequestEmail(args: {
  businessName: string; customerName: string; serviceName: string; reviewUrl: string;
}) {
  return {
    subject: `Votre avis compte — ${args.businessName}`,
    html: layout(
      `Merci pour votre commande chez ${args.businessName} !`,
      `<p>Bonjour ${args.customerName},</p>
       <p>Merci d'avoir fait confiance à ${args.businessName} pour votre <strong>${args.serviceName}</strong>.</p>
       <p>Si vous êtes satisfait de votre commande, un avis Google prend 30 secondes et aide énormément :</p>
       <p style="text-align:center;margin:20px 0;">
         <a href="${args.reviewUrl}" style="display:inline-block;background:#ff6410;color:#fff;padding:10px 24px;border-radius:6px;text-decoration:none;">Laisser un avis</a>
       </p>
       <p>Merci beaucoup !</p>`,
      `Message envoyé au nom de ${args.businessName}.`
    ),
  };
}

export function rebookingEmail(args: {
  businessName: string; customerName: string; serviceName: string; bookingUrl: string; days: number;
}) {
  return {
    subject: `Une nouvelle commande chez ${args.businessName} ?`,
    html: layout(
      "Envie d'en commander d'autres ?",
      `<p>Bonjour ${args.customerName},</p>
       <p>Ça fait environ ${args.days} jours depuis votre commande <strong>${args.serviceName}</strong> chez ${args.businessName}.</p>
       <p>Besoin de compléter votre stock ou d'offrir un autre exemplaire ? La boutique est ouverte :</p>
       <p style="text-align:center;margin:20px 0;">
         <a href="${args.bookingUrl}" style="display:inline-block;background:#ff6410;color:#fff;padding:10px 24px;border-radius:6px;text-decoration:none;">Retourner à la boutique</a>
       </p>`,
      `Message envoyé au nom de ${args.businessName}.`
    ),
  };
}

export function newBookingProEmail(args: {
  customerName: string; customerPhone?: string | null; serviceName: string;
  startsAt: string; timezone: string; totalCents: number; depositCents: number;
  depositPaid: boolean; vehicle?: string | null; dashboardUrl: string;
}) {
  return {
    subject: `Nouvelle commande — ${args.customerName}, ${formatCents(args.totalCents)}`,
    html: layout(
      "Nouvelle commande",
      `<table style="width:100%;font-size:14px;">
         <tr><td style="padding:4px 0;color:#71717a;">Client</td><td><strong>${args.customerName}</strong>${args.customerPhone ? ` — ${args.customerPhone}` : ""}</td></tr>
         <tr><td style="padding:4px 0;color:#71717a;">Produit</td><td>${args.serviceName}</td></tr>
         ${args.vehicle ? `<tr><td style="padding:4px 0;color:#71717a;">Détails</td><td>${args.vehicle}</td></tr>` : ""}
         <tr><td style="padding:4px 0;color:#71717a;">Date</td><td><strong>${formatDateTime(args.startsAt, args.timezone)}</strong></td></tr>
         <tr><td style="padding:4px 0;color:#71717a;">Total</td><td>${formatCents(args.totalCents)}</td></tr>
         ${args.depositCents > 0 ? `<tr><td style="padding:4px 0;color:#71717a;">Paiement en ligne</td><td>${formatCents(args.depositCents)} ${args.depositPaid ? "payé" : "en attente"}</td></tr>` : ""}
       </table>
       <p style="text-align:center;margin:20px 0;">
         <a href="${args.dashboardUrl}" style="display:inline-block;background:#ff6410;color:#fff;padding:10px 24px;border-radius:6px;text-decoration:none;">Voir la commande</a>
       </p>`,
      "Notification boutique SHW3D."
    ),
  };
}

export function portalMagicLinkEmail(args: { businessName: string; loginUrl: string }) {
  return {
    subject: `Votre espace client — ${args.businessName}`,
    html: layout(
      `Connexion à votre espace client`,
      `<p>Bonjour,</p>
       <p>Cliquez sur le bouton ci-dessous pour accéder à votre espace client chez <strong>${args.businessName}</strong> (lien valable 15 minutes, utilisable une seule fois) :</p>
       <p style="text-align:center;margin:20px 0;">
         <a href="${args.loginUrl}" style="display:inline-block;background:#ff6410;color:#fff;padding:10px 24px;border-radius:6px;text-decoration:none;">Accéder à mon espace</a>
       </p>
       <p>Si vous n'êtes pas à l'origine de cette demande, ignorez simplement cet email.</p>`,
      `Espace client ${args.businessName}.`
    ),
  };
}

export function passwordResetEmail(resetUrl: string) {
  return {
    subject: "Réinitialisez votre mot de passe SHW3D",
    html: layout(
      "Réinitialisation du mot de passe",
      `<p>Vous avez demandé à réinitialiser votre mot de passe.</p>
       <p><a href="${resetUrl}">Cliquez ici pour choisir un nouveau mot de passe</a> (valable 1 heure).</p>
       <p>Si vous n'êtes pas à l'origine de cette demande, ignorez cet email.</p>`
    ),
  };
}

export function bookingCancelledEmail(b: BookingInfo) {
  return {
    subject: `Commande annulée — ${b.businessName}`,
    html: layout(
      "Commande annulée",
      `<p>Bonjour ${b.customerName},</p>
       <p>Votre commande <strong>${b.serviceName}</strong> du ${formatDateTime(b.startsAt, b.timezone)} chez ${b.businessName} a bien été annulée (remboursement éventuel traité par l'atelier).</p>
       <p>Vous pouvez repasser commande à tout moment.</p>`
    ),
  };
}

export function orderStatusEmail(args: {
  businessName: string; customerName: string; serviceName: string; status: "confirmed" | "completed";
  trackUrl: string; tracking?: string | null; delivery: string;
}) {
  const ready = args.status === "completed";
  const subject = ready ? `Votre commande est prête — ${args.businessName}` : `Votre commande est en fabrication — ${args.businessName}`;
  const body = ready
    ? `<p>Bonjour ${args.customerName},</p>
       <p>Bonne nouvelle : votre commande <strong>${args.serviceName}</strong> est ${args.delivery === "ship" ? "expédiée" : "prête à être retirée"}.</p>
       ${args.tracking ? `<p>Suivi colis : <strong>${args.tracking}</strong></p>` : ""}`
    : `<p>Bonjour ${args.customerName},</p>
       <p>Votre commande <strong>${args.serviceName}</strong> vient de passer en <strong>fabrication</strong>. Nous vous prévenons dès qu'elle est prête.</p>`;
  return {
    subject,
    html: layout(ready ? "Commande prête" : "Commande en fabrication",
      `${body}<p style="text-align:center;margin:20px 0;"><a href="${args.trackUrl}" style="display:inline-block;background:#ff6410;color:#fff;padding:10px 24px;border-radius:6px;text-decoration:none;">Suivre ma commande</a></p>`,
      `Commande chez ${args.businessName}.`),
  };
}

const html = (v: string) => v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** « Me recontacter » : un visiteur de la carte de contact laisse ses coordonnées. */
export function carteRecontactEmail(a: { titulaire: string; nom: string; coordonnee: string; message?: string | null; carteUrl: string }) {
  return {
    subject: `Demande de contact : ${a.nom.slice(0, 60)}`,
    html: layout(
      "Quelqu'un souhaite que vous le recontactiez",
      `<p>Bonjour ${html(a.titulaire)},</p>
       <p>Une personne a scanné votre carte et vous a laissé ses coordonnées :</p>
       <p><strong>${html(a.nom)}</strong><br/>${html(a.coordonnee)}</p>
       ${a.message ? `<p style="white-space:pre-line;border-left:3px solid #ddd;padding-left:10px;">${html(a.message)}</p>` : ""}
       <p style="font-size:13px;color:#666;">Carte : <a href="${a.carteUrl}">${a.carteUrl}</a></p>`,
      "Message transmis par votre carte de contact SHW3D.",
    ),
  };
}

/** 7 jours avant la fin des mois offerts de la carte de contact. */
export function carteFinEssaiEmail(a: { nom: string; fin: Date; prix: string; portailUrl: string }) {
  const date = a.fin.toLocaleDateString("fr-FR", { day: "numeric", month: "long", timeZone: "Europe/Paris" });
  return {
    subject: `Votre carte de contact : mois offerts jusqu'au ${date}`,
    html: layout(
      "Vos mois offerts se terminent bientôt",
      `<p>Bonjour ${html(a.nom)},</p>
       <p>Votre carte de contact reste modifiable jusqu'au <strong>${date}</strong>, statistiques et formulaire « Me recontacter » compris.</p>
       <p>Pour continuer à la modifier : ${a.prix} par mois, sans engagement, résiliable en un clic depuis votre espace client.</p>
       <p>Sans abonnement, rien ne change pour vos contacts : la carte reste en ligne telle qu'elle est.</p>
       <p style="text-align:center;margin:20px 0;"><a href="${a.portailUrl}" style="display:inline-block;background:#1d1d1f;color:#fff;padding:10px 24px;border-radius:6px;text-decoration:none;">Mon espace client</a></p>`,
    ),
  };
}

/** Le client demande que l'atelier configure sa carte de contact (service gratuit). */
export function carteConfigDemandeEmail(a: { client: string; email: string; carteUrl: string; commandeUrl: string; note?: string }) {
  return {
    subject: `Configuration de carte demandée : ${a.client.slice(0, 60)}`,
    html: layout(
      "Un client demande la configuration de sa carte",
      `<p><strong>${html(a.client)}</strong> (${html(a.email)}) souhaite que vous configuriez sa carte de contact.</p>
       ${a.note ? `<p style="white-space:pre-line;border-left:3px solid #ddd;padding-left:10px;">${html(a.note)}</p>` : ""}
       <p>Carte : <a href="${a.carteUrl}">${a.carteUrl}</a><br/>Commande : <a href="${a.commandeUrl}">${a.commandeUrl}</a></p>`,
    ),
  };
}

/** Relance unique d'un paiement en ligne non finalisé (aucune remise, aucune urgence). */
export function relancePanierEmail(a: {
  customerName: string; produit: string; montantCents: number; lien: string; lienDesinscription: string;
}) {
  return {
    subject: "Votre commande SHW3D vous attend",
    html: layout(
      "Votre commande SHW3D vous attend",
      `<p>Bonjour ${a.customerName || ""},</p>
       <p>Votre commande a bien été enregistrée, mais le paiement n'a pas été finalisé :</p>
       <table style="width:100%;font-size:14px;">
         <tr><td style="padding:4px 0;color:#71717a;">Produit</td><td><strong>${a.produit}</strong></td></tr>
         <tr><td style="padding:4px 0;color:#71717a;">Montant</td><td><strong>${formatCents(a.montantCents)}</strong></td></tr>
       </table>
       <p style="text-align:center;margin:20px 0;">
         <a href="${a.lien}" style="display:inline-block;background:#ff6410;color:#fff;padding:10px 24px;border-radius:6px;text-decoration:none;">Finaliser ma commande</a>
       </p>
       <p>Une question ? Répondez simplement à cet email.</p>`,
      `SHW3D — Boutique officielle · <a href="https://shw3d.pro" style="color:#71717a;">shw3d.pro</a><br>
       Vous ne souhaitez plus recevoir ce type d'email ? <a href="${a.lienDesinscription}" style="color:#71717a;">Se désinscrire</a>`
    ),
  };
}
