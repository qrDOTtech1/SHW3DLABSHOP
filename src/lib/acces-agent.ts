/** Accès de l'agent (Claude) au back-office, voulu par Steven le 16/12/2026 : sans email ni mot de passe.
 *  En-tête « x-agent-token » comparé à AGENT_ADMIN_TOKEN (variable Railway, 64 caractères aléatoires, jamais affichée).
 *  Jamais dans l'URL ni dans un cookie ; chaque utilisation est journalisée. Retirer la variable coupe l'accès. */
export function jetonAgentValide(recu: string | null | undefined): boolean {
  const attendu = process.env.AGENT_ADMIN_TOKEN?.trim() ?? "";
  if (attendu.length < 32 || !recu || recu.length !== attendu.length) return false;
  let diff = 0;
  for (let i = 0; i < attendu.length; i++) diff |= attendu.charCodeAt(i) ^ recu.charCodeAt(i);   // comparaison à temps constant
  return diff === 0;
}
