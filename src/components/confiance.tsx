import { Lock, RotateCcw, Smartphone } from "lucide-react";
import { DrapeauFr } from "@/components/fabrique-en-france";

/** Arguments d'achat : réassurance, fonctionnement, questions fréquentes (vitrine et boutique). */
const ARGUMENTS = [
  [Smartphone, "Un geste suffit", "Votre client approche son téléphone : votre carte de contact s'ouvre, il vous enregistre en un geste. Sans appli."],
  ["fr", "Fabriqué en France", "Fabriqué à la commande dans nos ateliers du Val-de-Marne et de Vannes, vérifié et photographié avant l'envoi."],
  [RotateCcw, "Satisfait ou refait", "Un défaut ? Une photo suffit : on refait ou on rembourse."],
  [Lock, "Paiement sécurisé", "Paiement par carte via Stripe, suivi de commande par email à chaque étape."],
] as const;

const ETAPES = [
  ["Choisissez", "un modèle selon votre métier, votre police, vos couleurs."],
  ["Visualisez", "les photos de VOTRE objet, sous tous les angles."],
  ["Recevez", "votre pièce fabriquée à la commande, prête à l'emploi."],
] as const;

export const FAQ = [
  ["Ça marche avec tous les téléphones ?", "Oui : tous les iPhone récents (XS et après) et la quasi-totalité des Android lisent le NFC sans application. Le QR code fonctionne avec n'importe quel appareil photo."],
  ["Je peux changer le lien plus tard ?", "Oui : votre carte pointe vers une adresse courte shw3d.pro que l'on redirige où vous voulez. Même si vous changez de site, votre carte reste juste. Selon la formule, le changement est inclus ou fait partie d'une option de suivi."],
  ["Quelle différence entre NFC et QR ?", "Le NFC s'ouvre d'un simple contact, sans viser ; le QR code se scanne avec l'appareil photo. La version QR est moins chère."],
  ["Quels délais ?", "Chaque pièce est fabriquée à la commande : le délai est indiqué sur le produit, vous êtes prévenu dès l'expédition avec le numéro de suivi."],
] as const;

/** Version courte, en haut de page : les arguments sur une ligne (sans « Fabriqué en France », déjà dans le titre). */
export function Bandeau() {
  const court = ["Sans appli, d'un geste", "Fabriqué en France", "Satisfait ou refait", "Paiement sécurisé"];
  return (
    <div className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
      {ARGUMENTS.map(([Icone], i) => Icone === "fr" ? null : (
        <span key={i} className="inline-flex items-center gap-1.5">
          <Icone className="h-4 w-4 text-primary" strokeWidth={2} />{court[i]}
        </span>
      ))}
    </div>
  );
}

/** « Comment ça marche » : juste au-dessus des produits. */
export function CommentCaMarche() {
  return (
    <section className="mb-8">
      <h2 className="text-center text-xl font-bold">Comment ça marche</h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {ETAPES.map(([t, d], i) => (
          <div key={t} className="rounded-lg border bg-background p-4 text-center">
            <p className="mx-auto flex h-8 w-8 items-center justify-center rounded-full bg-primary font-bold text-primary-foreground">{i + 1}</p>
            <p className="mt-2 font-semibold">{t}</p>
            <p className="text-sm text-muted-foreground">{d}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Questions fréquentes seules. */
export function Faq() {
  return (
    <div className="mx-auto mt-12 max-w-3xl">
      <h2 className="text-center text-xl font-bold">Questions fréquentes</h2>
      <div className="mt-4 divide-y rounded-lg border bg-background">
        {FAQ.map(([q, r]) => (
          <details key={q} className="group p-4">
            <summary className="cursor-pointer list-none font-medium">{q}<span className="float-right text-muted-foreground group-open:rotate-45">+</span></summary>
            <p className="mt-2 text-sm text-muted-foreground">{r}</p>
          </details>
        ))}
      </div>
    </div>
  );
}

export function Confiance({ compact = false }: { compact?: boolean }) {
  return (
    <section className="mt-10 space-y-10">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {ARGUMENTS.map(([Icone, t, d]) => (
          <div key={t} className="rounded-lg border bg-background p-4">
            {Icone !== "fr" && <Icone className="h-5 w-5 text-primary" strokeWidth={2} />}
            <p className={`font-semibold ${Icone === "fr" ? "" : "mt-1"}`}>{t}{Icone === "fr" && <DrapeauFr className="ml-1.5" />}</p>
            <p className="mt-1 text-sm text-muted-foreground">{d}</p>
          </div>
        ))}
      </div>
      {!compact && (
        <>
          <div className="mx-auto max-w-3xl">
            <h2 className="text-center text-xl font-bold">Questions fréquentes</h2>
            <div className="mt-4 divide-y rounded-lg border bg-background">
              {FAQ.map(([q, r]) => (
                <details key={q} className="group p-4">
                  <summary className="cursor-pointer list-none font-medium">{q}<span className="float-right text-muted-foreground group-open:rotate-45">+</span></summary>
                  <p className="mt-2 text-sm text-muted-foreground">{r}</p>
                </details>
              ))}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
