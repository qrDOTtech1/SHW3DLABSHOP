import { legal } from "@/lib/legal";

export const metadata = { title: "Mentions légales", alternates: { canonical: "/legal/mentions-legales" } };

export default function MentionsLegales() {
  const L = legal();
  return (
    <>
      <h1>Mentions légales</h1>
      <h2>Éditeur</h2>
      <p>
        Le site SHW3D (boutique officielle SHW 3DLAB) est édité par <strong>{L.nom}</strong>, {L.statut},
        SIRET {L.siret}, {L.adresse}. Contact : <a href={`mailto:${L.email}`} className="underline">{L.email}</a>
        {L.telephone !== "[à compléter]" ? ` · ${L.telephone}` : ""}.
        {L.tva ? ` TVA intracommunautaire : ${L.tva}.` : ""} TVA non applicable, art. 293 B du CGI.
      </p>
      <p>Directeur de la publication : {L.directeur}.</p>
      <h2>Hébergement</h2>
      <p>{L.hebergeur}</p>
      <h2>Propriété intellectuelle</h2>
      <p>
        Les marques SHW, SHWork, SHW 3DLAB et SHW3D, les modèles 3D, les visuels et les contenus du site sont la
        propriété de leur éditeur. Toute reproduction sans autorisation est interdite.
      </p>
    </>
  );
}
