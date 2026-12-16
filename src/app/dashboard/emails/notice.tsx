/** Réglages : affiché tant que la réception n'est pas branchée (RESEND_WEBHOOK_SECRET absent). */
export function NoticeReglages() {
  if (process.env.RESEND_WEBHOOK_SECRET?.trim()) return null;
  return (
    <div className="rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">
      <p className="font-medium">Réglages : la réception des emails n&apos;est pas encore branchée.</p>
      <ol className="mt-2 list-decimal space-y-1 pl-5">
        <li>Dans Resend, ouvrez le domaine <strong>shw3d.pro</strong> et activez la réception (Receiving).</li>
        <li>Ajoutez dans le DNS de Railway l&apos;enregistrement <strong>MX</strong> indiqué par Resend : toutes les adresses @shw3d.pro arriveront ici.</li>
        <li>Dans Resend, créez un webhook vers <code>https://shw3d.pro/api/resend/inbound</code> pour l&apos;événement <code>email.received</code>, puis copiez son secret de signature dans la variable <code>RESEND_WEBHOOK_SECRET</code>.</li>
      </ol>
      <p className="mt-2 text-xs">Option : <code>EMAIL_TRANSFERT</code> (adresses séparées par des virgules) transfère aussi chaque email reçu, par exemple vers une boîte Gmail. L&apos;envoi fonctionne déjà avec <code>RESEND_API_KEY</code>.</p>
    </div>
  );
}
