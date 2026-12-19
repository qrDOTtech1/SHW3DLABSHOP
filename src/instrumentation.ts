import * as Sentry from "@sentry/nextjs";

/**
 * Server-side error monitoring. Only active when SENTRY_DSN is set —
 * without it the app behaves exactly as before.
 */
export async function register() {
  // Boutique prête dès le premier démarrage : atelier SHW + pack NFC + compte admin (variables d'environnement)
  if (process.env.NEXT_RUNTIME === "nodejs") {
    try {
      const { bootstrapShop } = await import("./lib/bootstrap");
      await bootstrapShop();
    } catch (e) {
      console.error("[bootstrap] échec (le site démarre quand même) :", e);
    }
  }

  // Taches recurrentes (rappels, validation des parrainages, suivi J+7, fin d'essai des cartes) : le serveur tourne en
  // continu sur Railway, il appelle lui-meme sa route /api/cron/reminders toutes les heures (une seule instance).
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.CRON_SECRET && process.env.NODE_ENV === "production"
      && !(globalThis as { __cronShw?: boolean }).__cronShw) {
    (globalThis as { __cronShw?: boolean }).__cronShw = true;
    const tick = async () => {
      try {
        const r = await fetch(`http://127.0.0.1:${process.env.PORT ?? 3000}/api/cron/reminders`,
          { headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` }, cache: "no-store" });
        console.log("[cron]", r.status, (await r.text()).slice(0, 300));
      } catch (e) { console.error("[cron] échec", e); }
    };
    setTimeout(tick, 2 * 60_000);                  // 2 min apres le demarrage, puis toutes les heures
    setInterval(tick, 60 * 60_000);
    // Recherche de sites à refaire : toutes les 15 minutes, sans aucun envoi
    setInterval(() => void fetch(`http://127.0.0.1:${process.env.PORT ?? 3000}/api/cron/demos`, { headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` }, cache: "no-store" })
      .catch((e) => console.error("[cron démos]", e)), 15 * 60_000);
  }

  if (process.env.SENTRY_DSN) {
    Sentry.init({
      dsn: process.env.SENTRY_DSN,
      environment: process.env.APP_ENV ?? "development",
      tracesSampleRate: 0.05,
    });
  }
}

export const onRequestError = Sentry.captureRequestError;
