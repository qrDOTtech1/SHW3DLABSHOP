/** Page « À propos » (ton Clarkson), validée par Steven le 15/12/2026. Prénoms seulement. */
const PARAGRAPHES = [
  "SHW3D, c'est une maison avec deux ateliers : un dans le Val-de-Marne, un à Vannes. Je m'appelle Steven, je dirige celui du Val-de-Marne. Hugo dirige celui de Vannes. Nous construisons la même entreprise à deux endroits, pour que les commandes soient fabriquées et livrées près de chez vous, pas à l'autre bout de la France.",
  "L'idée est simple : la carte de visite en papier a été inventée au XVIIᵉ siècle. Depuis, on a envoyé des gens sur la Lune et vous payez votre baguette sans sortir votre portefeuille. Mais pour partager votre numéro, vous tendez toujours un rectangle en carton que l'autre perdra dans sa voiture avant la fin de la semaine. C'est ridicule.",
  "Alors voilà notre proposition. Un bout de plastique, imprimé en relief dans nos ateliers. Une puce dedans. La personne pose son téléphone dessus, votre contact s'ouvre. Fin. Il n'y a rien à installer, rien à expliquer, rien à mettre à jour l'an prochain quand vous changez de numéro — si c'est le cas, vous le changez vous-même en dix secondes.",
  "Soyons honnêtes : SHW3D est une jeune entreprise. Une sorte de start-up, mais sans buzzword. On construit tout nous-mêmes : le moteur 3D qui génère vos cartes, la page de contact qui s'ouvre quand on pose son téléphone, les gabarits d'impression, les deux ateliers. Pas de fonds levés, pas de bureau à Paris avec des fruits exotiques, pas trente personnes au marketing. Deux ateliers, deux têtes, un site, et la conviction que si le produit est bon, il se vend.",
  "Nous démarrons. À l'heure où j'écris ceci, nous n'avons pas encore de clientèle. C'est embarrassant à écrire sur une page À propos, mais c'est vrai, et vous mentir me semble être une mauvaise manière de commencer une relation commerciale. Alors nous proposons une offre aux dix premiers artisans et artisanes de chaque ville : le Pack Artisan à 49 € au lieu de 69 €, et la modification de votre carte offerte à vie (hors offre : 6 mois offerts, puis 2,90 € par mois). Après, ce sera au tarif normal. Pas de faux compte à rebours, pas de « plus que trois places » clignotant. Dix, comptés honnêtement, et quand c'est plein, c'est plein.",
  "Au-delà des cartes : nos deux ateliers font aussi de l'impression 3D sur mesure pour les professionnels. Si vous avez une idée de pièce, de prototype ou d'objet à fabriquer en petite série, écrivez à steven@shw3d.pro — on vous dit franchement si on peut le faire et combien ça coûtera.",
  "Si ça vous convient, vous commandez. Si vous avez une question, vous écrivez à steven@shw3d.pro. On répond nous-mêmes, en général le jour même, parfois le lendemain si on est en train de retirer une carte de l'imprimante."
] as const;
const SIGNATURE = ["À bientôt,", "Steven — SHW3D, Val-de-Marne", "avec Hugo — SHW3D, Vannes"] as const;

export function APropos({ titre = "h2", photos = false }: { titre?: "h1" | "h2"; photos?: boolean } = {}) {
  const Titre = titre;
  return (
    <section id="a-propos" className="mt-16 scroll-mt-24">
      <Titre className="text-3xl font-black tracking-tight">À propos</Titre>
      {photos && (
        <div className="mt-6 flex flex-wrap gap-6">
          {([["steven", "Steven", "Atelier du Val-de-Marne"], ["hugo", "Hugo", "Atelier de Vannes"]] as const).map(([f, nom, lieu]) => (
            <figure key={f} className="text-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/equipe/${f}.jpg`} alt={`${nom}, SHW3D, ${lieu.toLowerCase()}`} width={160} height={160} className="h-40 w-40 rounded-full border-4 border-muted object-cover" />
              <figcaption className="mt-2 text-sm"><span className="font-semibold">{nom}</span><span className="block text-muted-foreground">{lieu}</span></figcaption>
            </figure>
          ))}
        </div>
      )}
      <div className="mt-6 max-w-3xl space-y-5 text-[17px] leading-relaxed text-muted-foreground">
        {PARAGRAPHES.map((p, i) => <p key={i}>{p}</p>)}
        <p className="font-semibold text-foreground">{SIGNATURE.map((l, i) => <span key={i} className="block">{l}</span>)}</p>
      </div>
    </section>
  );
}
