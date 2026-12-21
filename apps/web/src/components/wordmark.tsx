/**
 * Logo Flair : un ruban de mesure plié en « f », puis le nom.
 * Le ruban jaune est la seule couleur d'accent de toute l'interface.
 */
export function Mark({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      {/* Couleurs fixes : le logo est le même en clair et en sombre */}
      <rect x="0.5" y="0.5" width="23" height="23" rx="4.5" fill="#17181b" stroke="rgb(255 255 255 / 0.12)" />
      {/* Ruban horizontal gradué */}
      <rect x="4" y="11" width="16" height="5" fill="#f2b300" />
      <path d="M7 11v2M10 11v1.4M13 11v2M16 11v1.4" stroke="#17181b" strokeWidth="1" />
      {/* Fût du « f » qui remonte et se plie */}
      <path d="M8.5 11V7.5a2.5 2.5 0 0 1 2.5-2.5h3.5" stroke="#f2b300" strokeWidth="2.4" fill="none" strokeLinecap="square" />
      <path d="M8.5 16v3.5" stroke="#f2b300" strokeWidth="2.4" strokeLinecap="square" />
    </svg>
  );
}

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <Mark />
      <span className="text-lg font-extrabold tracking-[-0.03em] text-encre">flair</span>
    </span>
  );
}
