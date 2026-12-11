/** « Fabriqué en France » avec le drapeau à la hauteur du texte. */
export function DrapeauFr({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 3 2" aria-hidden className={`inline-block h-[0.8em] w-auto rounded-[2px] align-[-0.05em] shadow-[0_0_0_0.5px_rgba(0,0,0,0.25)] ${className}`}>
      <rect width="1" height="2" x="0" fill="#0055a4" />
      <rect width="1" height="2" x="1" fill="#ffffff" />
      <rect width="1" height="2" x="2" fill="#ef4135" />
    </svg>
  );
}

export function FabriqueEnFrance({ className = "" }: { className?: string }) {
  return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap ${className}`}><DrapeauFr />Fabriqué en France</span>;
}
