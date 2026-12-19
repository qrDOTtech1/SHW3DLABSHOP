/** Petites pages autonomes autour de la démo (remerciement, suppression, fermeture) et en-têtes communs. */
const gabarit = (titre: string, corps: string) => `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow,noarchive"><title>${titre}</title><style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#f4f4f5;color:#18181b;font:400 17px/1.6 "Segoe UI",system-ui,-apple-system,Roboto,sans-serif}
main{width:100%;max-width:520px;background:#fff;border:1px solid #e4e4e7;border-radius:8px;padding:32px}h1{margin:0 0 12px;font-size:26px;line-height:1.2}p{margin:0 0 16px}label{display:block;font-weight:600;margin:16px 0 6px}
input,textarea{width:100%;font:inherit;padding:11px 12px;border:1px solid #a1a1aa;border-radius:6px}button{font:inherit;font-weight:600;margin-top:20px;padding:13px 22px;border:0;border-radius:6px;background:#18181b;color:#fff;cursor:pointer}:focus-visible{outline:3px solid #2563eb;outline-offset:2px}a{color:inherit}
</style></head><body><main><h1>${titre}</h1>${corps}</main></body></html>`;

export const pageMerci = (jeton: string) => gabarit("Merci, c'est noté", `<p>Steven vous contactera rapidement, par email ou par téléphone.</p>
<form method="post" action="/proposition/${jeton}"><input type="hidden" name="reponse" value="interesse">
<label for="message">Un message (facultatif)</label><textarea id="message" name="message" rows="4" maxlength="2000"></textarea>
<label for="rappel">Un numéro où vous rappeler (facultatif)</label><input id="rappel" name="rappel" type="tel" autocomplete="tel" maxlength="40">
<button>Envoyer</button></form>`);
export const pageMessageRecu = () => gabarit("Message bien reçu", "<p>Merci. Steven vous répondra rapidement.</p>");
export const pageSuppression = (jeton: string) => gabarit("Supprimer cette page", `<p>La page de démonstration sera supprimée et vous ne recevrez plus de message de notre part.</p>
<form method="post" action="/proposition/${jeton}"><input type="hidden" name="reponse" value="retirer"><button>Supprimer et ne plus me contacter</button></form>`);
export const pageRetiree = () => gabarit("C'est supprimé", "<p>La page et les informations de votre entreprise sont effacées. Nous gardons seulement votre numéro SIREN et votre adresse email, pour ne plus jamais vous écrire.</p><p>Vous pouvez fermer cette page.</p>");
export const pageFermee = () => gabarit("Cette page n'existe plus", "<p>La proposition a été retirée ou a expiré.</p>");
export const pageInconnue = () => gabarit("Page introuvable", "<p>Ce lien n'est pas valide.</p>");
export const pageErreur = () => gabarit("Demande non reconnue", "<p>Revenez à la page précédente et réessayez.</p>");

/** Réponse HTML privée : hors moteurs de recherche, sans cache, scripts de la boutique seulement, sans fuite du lien vers d'autres sites. */
export function reponseHtml(html: string, status = 200, formulaires: "'self'" | "'none'" = "'self'") {
  return new Response(html, { status, headers: {
    "Content-Type": "text/html; charset=utf-8", "X-Robots-Tag": "noindex, nofollow", "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": `default-src 'none'; script-src 'self'; connect-src 'self'; font-src 'self'; img-src data:; style-src 'unsafe-inline'; form-action ${formulaires}; base-uri 'none'; frame-ancestors 'none'`,
  } });
}
