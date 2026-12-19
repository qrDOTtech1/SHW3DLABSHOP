import { Lock, RotateCcw, Smartphone } from "lucide-react";
import { DrapeauFr } from "@/components/fabrique-en-france";

/** Arguments d'achat : réassurance, fonctionnement, questions fréquentes (vitrine et boutique). */
const ARGUMENTS = [
  [Smartphone, "Un geste suffit", "Votre client approche son téléphone : une notification s'affiche, il la touche et arrive sur votre carte de contact. Sans appli."],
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
  ["Ma carte NFC fonctionne-t-elle sur iPhone et sur Android ?", "Oui, et sur presque tous les téléphones, ce qui est assez remarquable. Tous les iPhone depuis le XS (2018) lisent le NFC tout seuls, écran allumé, sans rien ouvrir. Sur Android, la puce NFC est présente sur la quasi-totalité des modèles ; elle doit simplement être activée dans les réglages, ce qu'elle est souvent par défaut. Pour les rares téléphones qui n'en ont pas, nos cartes NFC portent aussi un QR code de secours au dos."],
  ["Faut-il installer une application ?", "Non. C'est précisément l'intérêt. Le NFC est lu par le téléphone lui-même, comme le paiement sans contact, et le QR code par l'appareil photo. Personne n'a rien à télécharger, ni vous ni la personne en face."],
  ["Que se passe-t-il, exactement, quand on approche le téléphone ?", "Le téléphone émet un petit champ magnétique. Ce champ suffit à alimenter la puce de la carte pendant une fraction de seconde, le temps qu'elle lui transmette une adresse web. Le téléphone propose alors de l'ouvrir. La carte n'a donc ni pile ni batterie, et rien qui s'use."],
  ["Qu'est-ce qui s'ouvre au scan ?", "Votre carte de contact : une page à votre nom avec un bouton « Ajouter aux contacts », vos boutons d'appel, d'email, d'itinéraire, vos avis et vos réseaux. Vous pouvez aussi choisir qu'elle ouvre simplement un lien : votre site, votre page d'avis Google, votre Instagram."],
  ["Je peux changer mes informations plus tard ?", "Oui, sans toucher à la carte. La puce et le QR contiennent une adresse courte shw3d.pro qui ne change jamais ; c'est la page derrière que l'on modifie. Sur les cartes modifiables (NFC Pro, Bi Tag, cartes-outils, porte-clé, support, packs), vous la changez vous-même depuis votre espace client : 3 mois offerts (6 avec le Pack Artisan), puis 2,90 € par mois, sans engagement. La Carte QR, la NFC Essentiel et le présentoir avis sont réglés une fois pour toutes à la commande, sans abonnement."],
  ["Et si j'arrête l'abonnement ?", "Votre page reste en ligne et continue de fonctionner. Elle cesse simplement d'être modifiable, et les statistiques s'arrêtent. La carte, elle, continue de fonctionner telle quelle."],
  ["Quelle différence entre NFC et QR ?", "Le NFC se lit en approchant le téléphone, sans viser : une notification s'affiche, on la touche. C'est le plus rapide, et le plus agréable au comptoir ou en main propre. Le QR code se scanne avec l'appareil photo, à quelques dizaines de centimètres : pratique sur une affiche ou un menu, et moins cher. Nos cartes NFC ont les deux."],
  ["La carte est-elle solide ?", "Elle est imprimée en 3D, en relief, et la puce est noyée dans la matière pendant l'impression, pas collée dessus. Elle ne se décolle pas, ne se froisse pas, et supporte très bien un portefeuille ou une boîte à gants."],
  ["Peut-on commander pour toute une équipe ?", "Oui. La NFC Pro passe à 19 € la carte dès 4 exemplaires, et chaque carte peut porter un nom différent, avec le même design pour tout le monde."],
  ["Quels délais, et comment c'est livré ?", "Chaque pièce est fabriquée à la commande dans l'un de nos deux ateliers, en Val-de-Marne ou à Vannes ; le délai est indiqué sur chaque produit. Vous recevez la photo de votre carte avant fabrication, puis un email à l'expédition. La livraison est offerte en France, et le retrait à l'atelier est possible."],
  ["Et si quelque chose ne va pas ?", "Satisfait ou refait. Une puce qui ne répond pas, une impression ratée : envoyez-nous une photo depuis votre espace client ou par email, et nous refaisons la carte ou la remboursons."],
  ["Que deviennent les données des personnes qui scannent ?", "Nous ne gardons ni leur adresse IP ni leur position. Les statistiques de votre carte se limitent au nombre de scans, à la date et au type de téléphone, et vous pouvez les désactiver."],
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
