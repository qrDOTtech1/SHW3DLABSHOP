/** Page « À propos » (ton Clarkson), validée par Steven le 15/12/2026. Prénoms seulement. */
const PARAGRAPHES = [
  "SHW3D, c'est une maison avec deux ateliers : un dans le Val-de-Marne, un à Vannes. Je m'appelle Steven, je dirige celui du Val-de-Marne. Hugo dirige celui de Vannes. Nous construisons la même entreprise à deux endroits, pour que les commandes soient fabriquées et livrées près de chez vous, pas à l'autre bout de la France.",
  "L'idée est simple : la carte de visite en papier a été inventée au XVIIᵉ siècle. Depuis, on a envoyé des gens sur la Lune et vous payez votre baguette sans sortir votre portefeuille. Mais pour partager votre numéro, vous tendez toujours un rectangle en carton que l'autre perdra dans sa voiture avant la fin de la semaine. C'est ridicule.",
  "Alors voilà notre proposition. Un bout de plastique, imprimé en relief dans nos ateliers. Une puce dedans. La personne pose son téléphone dessus, votre contact s'ouvre. Fin. Il n'y a rien à installer, rien à expliquer, rien à mettre à jour l'an prochain quand vous changez de numéro — si c'est le cas, vous le changez vous-même en dix secondes.",
  "Soyons honnêtes : SHW3D est une jeune entreprise. Une sorte de start-up, mais sans buzzword. On construit tout nous-mêmes : le moteur 3D qui génère vos cartes, la page de contact qui s'ouvre quand on pose son téléphone, les gabarits d'impression, les deux ateliers. Pas de fonds levés, pas de bureau à Paris avec des fruits exotiques, pas trente personnes au marketing. Deux ateliers, deux têtes, un site, et la conviction que si le produit est bon, il se vend.",
  "On démarre, et on démarre large. SHW3D ne veut pas se résumer à des cartes de visite, même si c'est par là qu'on commence et que c'est déjà pas mal. Quand vous reviendrez sur le site dans quelques mois, vous trouverez trois espaces distincts.",
  "**Les cartes et objets de contact**. C'est ce que vous voyez aujourd'hui. Cartes NFC, Bi Tag, porte-clés, présentoirs d'avis Google, cartes aimantées. Petit univers déjà bien peuplé, qu'on étoffera à mesure que nos clientes et clients nous disent ce qui leur manque.",
  "**L'impression 3D sur mesure**. On fabrique à la commande, dans nos deux ateliers, ce que vous ne trouvez pas tout fait : la pièce de rechange plastique introuvable chez le fabricant, le prototype d'une idée que vous avez depuis six mois, la petite série pour votre boutique ou votre événement. Écrivez-nous à steven@shw3d.pro avec une photo ou un fichier, on vous dit franchement si on peut le faire et combien ça coûtera.",
  "**La boutique de concepts originaux**. Au-delà des cartes, on expérimente. Des objets simples, parfois un peu étranges, imaginés dans l'atelier parce qu'on s'est dit « tiens, pourquoi personne ne fait ça ? ». Ils arriveront au fil des mois dans une rubrique à eux. Si l'idée vous plaît, vous commandez. Si elle vous paraît inutile, pas de souci, elle rejoindra probablement notre tiroir d'idées abandonnées.",
  "On tient à vous prévenir : on n'a pas encore de clientèle. Si vous nous donnez votre confiance maintenant, vous rejoignez les tout premiers. C'est pour ça qu'on propose, pour les dix premiers artisans ou artisanes de chaque ville, le Pack Artisan à 49 € au lieu de 69 €, avec la modification de votre carte offerte à vie. Pas de faux compte à rebours clignotant, pas de « plus que trois places » agité au-dessus de votre écran. Dix, comptés honnêtement, et quand c'est plein, c'est plein.",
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
        {PARAGRAPHES.map((p, i) => <p key={i}>{p.split(/\*\*(.+?)\*\*/).map((x, k) => (k % 2 ? <strong key={k} className="text-foreground">{x}</strong> : x))}</p>)}
        <p className="font-semibold text-foreground">{SIGNATURE.map((l, i) => <span key={i} className="block">{l}</span>)}</p>
      </div>
    </section>
  );
}
