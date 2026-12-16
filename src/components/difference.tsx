import Link from "next/link";
import { Check, Minus } from "lucide-react";

/** Ce qui nous distingue des cartes NFC en PVC du commerce, et la gamme Bi Tag. */
const LIGNES: [string, string, string][] = [
  ["Matière", "PVC blanc ou noir, imprimé à plat", "Objet en relief, PLA d'origine végétale"],
  ["Design", "Votre logo imprimé sur un modèle standard", "Textes et logo en relief, police, couleurs et finitions au choix"],
  ["Couleurs", "Quelques coloris", "Plus de 70 teintes : mates, soie, pailletées, multicolores"],
  ["Fabrication", "En série, souvent loin d'ici", "À la commande, en France, vérifiée et photographiée avant l'envoi"],
  ["Liens", "Une puce, un lien", "Bi Tag : deux puces, un lien par face"],
  ["Ce qui s'ouvre", "Une redirection", "Une page de contact à votre nom, avec « Ajouter aux contacts »"],
  ["Modifications", "Selon le fournisseur, souvent par abonnement", "Offertes trois mois (six avec le Pack Artisan), puis 2,90 € par mois si vous voulez continuer ; sinon la carte reste valide avec ses dernières informations"],
  ["Compatibilité", "Selon le fournisseur", "iPhone XS (2018) et plus récents sans application à installer, et les Android équipés du NFC"],
  ["En cas de défaut", "Selon le fournisseur", "Satisfait ou refait : une photo, on refait ou on rembourse"],
  ["Qui est derrière", "Selon le fournisseur", "Deux ateliers en France, Steven dans le Val-de-Marne et Hugo à Vannes, joignables par email"],
];

/** Comparatif complet carte PVC / SHW3D. */
export function Comparatif({ titre = "h1" }: { titre?: "h1" | "h2" } = {}) {
  const Titre = titre;
  return (
      <div>
        <Titre className="text-center text-2xl font-black tracking-tight">Pas une carte PVC de plus</Titre>
        <p className="mx-auto mt-2 max-w-2xl text-center text-muted-foreground">
          La plupart des cartes NFC se ressemblent : un rectangle de plastique imprimé. Les nôtres sont des objets, fabriqués pour vous.
        </p>
        <div className="mx-auto mt-6 max-w-4xl overflow-hidden rounded-xl border">
          <div className="grid grid-cols-[1fr_1.2fr_1.4fr] bg-muted/60 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <span className="p-3" /><span className="p-3">Carte NFC en PVC</span><span className="p-3 text-primary">SHW3D</span>
          </div>
          {LIGNES.map(([t, eux, nous]) => (
            <div key={t} className="grid grid-cols-[1fr_1.2fr_1.4fr] border-t text-sm">
              <span className="p-3 font-medium">{t}</span>
              <span className="flex gap-2 p-3 text-muted-foreground"><Minus className="mt-0.5 h-4 w-4 shrink-0" />{eux}</span>
              <span className="flex gap-2 bg-primary/5 p-3"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />{nous}</span>
            </div>
          ))}
        </div>
      </div>
  );
}

/** Présentation de la gamme Bi Tag. */
export function BiTag({ biTagDispo, biTagHref, lien = "Voir la gamme Bi Tag" }: { biTagDispo: boolean; biTagHref: string; lien?: string }) {
  return (
      <div className="grid items-center gap-8 rounded-2xl border p-6 lg:grid-cols-2 lg:p-10">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-primary">Nouveau · Gamme Bi Tag</p>
          <h3 className="mt-2 text-3xl font-black tracking-tight">Deux faces, deux gestes.</h3>
          <p className="mt-3 text-muted-foreground">
            Une puce de chaque côté, isolées l&apos;une de l&apos;autre. D&apos;un côté, votre client enregistre votre contact.
            Retournez la carte : il laisse un avis Google. Les deux liens restent modifiables.
          </p>
          <ul className="mt-4 space-y-1.5 text-sm">
            <li className="flex gap-2"><Check className="h-4 w-4 text-primary" />Recto : « Mon contact »</li>
            <li className="flex gap-2"><Check className="h-4 w-4 text-primary" />Verso : « Laissez un avis », ou le lien de votre choix</li>
            <li className="flex gap-2"><Check className="h-4 w-4 text-primary" />En carte ou en porte-clé</li>
          </ul>
          {biTagDispo
            ? <Link href={biTagHref} className="mt-6 inline-block rounded-md bg-primary px-5 py-2.5 font-semibold text-primary-foreground">{lien}</Link>
            : <p className="mt-6 inline-block rounded-md border px-4 py-2 text-sm text-muted-foreground">Bientôt disponible</p>}
        </div>
        <div className="grid grid-cols-2 gap-3">
          {[["carte-recto", "Carte Bi Tag, recto"], ["carte-verso", "Carte Bi Tag, verso"], ["porte-cle-recto", "Porte-clé Bi Tag, recto"], ["porte-cle-verso", "Porte-clé Bi Tag, verso"]].map(([f, alt]) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={f} src={`/nfc-photos/bitag-${f}.jpg`} alt={alt} loading="lazy" className="w-full rounded-lg border bg-white" />
          ))}
        </div>
      </div>
  );
}
