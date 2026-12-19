/** Lien collé -> lien d'avis Google. Aucune requête : tout se lit dans l'adresse. */
const ECRIRE = "https://search.google.com/local/writereview?placeid=";
const LIEU = /^[A-Za-z0-9_-]{20,255}$/;
const refus = (motif) => ({ motif });

/** Méthode non documentée par Google : le lien obtenu doit être confirmé par la personne avant tout téléchargement (aVerifier).
 *  Les adresses de Maps portent l'identité du lieu en « 0x…:0x… » ; l'identifiant ChIJ en est l'écriture en base 64. */
export function lieuDepuisMaps(a, b) {
  const o = [0x0a, 0x12, 0x09];
  for (const [i, x] of [a, b].entries()) { if (i) o.push(0x11); let n = BigInt(x); for (let k = 0; k < 8; k++) { o.push(Number(n & 255n)); n >>= 8n; } }
  return btoa(String.fromCharCode(...o)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function lienAvis(saisie) {
  const t = String(saisie ?? "").trim();
  if (!t) return refus("vide");
  if (/^ChIJ/.test(t) && LIEU.test(t)) return { lien: ECRIRE + t };
  let u; try { u = new URL(/^https?:\/\//i.test(t) ? t : "https://" + t); } catch { return refus("inconnu"); }
  const h = u.hostname.toLowerCase();
  if (u.username || u.password || u.port) return refus("inconnu");
  if (h === "g.page") {
    const m = /^\/r\/([A-Za-z0-9_-]{8,64})(?:\/review)?\/?$/.exec(u.pathname);
    return m ? { lien: `https://g.page/r/${m[1]}/review` } : refus("court");
  }
  if (h === "maps.app.goo.gl" || h === "goo.gl" || h === "g.co" || h === "share.google") return refus("court");
  if (!/^(?:www\.|maps\.|search\.)?google\.(?:[a-z]{2,3}|co\.[a-z]{2}|com\.[a-z]{2})$/.test(h)) return refus("inconnu");
  const lieu = u.searchParams.get("placeid") ?? u.searchParams.get("place_id") ?? u.searchParams.get("query_place_id") ?? /^place_id:(.+)$/.exec(u.searchParams.get("q") ?? "")?.[1];
  if (lieu) return LIEU.test(lieu) ? { lien: ECRIRE + lieu } : refus("inconnu");
  // une adresse Maps peut citer plusieurs lieux (itinéraire, résultats voisins) : le lieu affiché est le dernier « !1s »
  const tous = [...(u.pathname + u.search).matchAll(/!1s(0x[0-9a-f]{1,16})(?::|%3A)(0x[0-9a-f]{1,16})/gi)];
  if (/^\/maps\/place\//.test(u.pathname) && tous.length) { const m = tous[tous.length - 1]; return { lien: ECRIRE + lieuDepuisMaps(m[1], m[2]), aVerifier: true }; }
  return refus("fiche");
}

export const MOTIFS = {
  vide: "Collez d'abord le lien de votre fiche Google.",
  court: "Ce lien court ne contient pas l'identité de votre fiche. Ouvrez-le sur un ordinateur, puis copiez l'adresse longue qui s'affiche en haut du navigateur.",
  fiche: "Nous ne trouvons pas votre établissement dans cette adresse. Dans Google Maps, cliquez sur le nom de votre établissement, puis copiez l'adresse du navigateur.",
  inconnu: "Ce lien ne ressemble pas à celui d'une fiche Google. Prenez celui proposé par votre fiche, dans « Voir les avis » puis « Recevoir plus d'avis ».",
};
