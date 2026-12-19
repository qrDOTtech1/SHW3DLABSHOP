/** D'où vient la visite. Un lien d'autocollant ou de réseau social porte ?src=colle-01 : il passe avant tout le reste, et l'onglet le retient
 *  (sessionStorage : ni cookie, ni identifiant, oublié à la fermeture) pour savoir s'il mène à une commande. Même règle
 *  dans les pages de la vitrine (MESURE, src/lib/vitrine/rendu.ts). */
export function sourceVisite(type: string): { source: string | null; nouvelle: boolean } {
  const q = new URLSearchParams(location.search), src = q.get("src") || "", ref = document.referrer ? new URL(document.referrer) : null, interne = Boolean(ref && ref.host === location.host);
  let garde = /^[A-Za-z0-9-]{1,30}$/.test(src) ? src.toLowerCase() : "";
  try { if (garde) sessionStorage.setItem("shw-src", garde); else garde = sessionStorage.getItem("shw-src") || ""; } catch { /* stockage refusé : la page d'arrivée est comptée quand même */ }
  // une page vue à l'intérieur du site n'est pas une nouvelle visite : elle ne recompte pas la source ; les autres gestes (commande commencée…) la portent
  return { source: interne && type === "vue" ? null : garde || q.get("utm_source") || (ref && !interne ? ref.host : interne ? null : "direct"), nouvelle: !interne };
}
