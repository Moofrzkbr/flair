/**
 * Logo Flair : un viseur carré dont le coin est « allumé » par le signal citron,
 * et un « f » taillé dans le noir. Lisible à 16 px, le même en clair et en sombre.
 */
export function Mark({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <rect x="0.5" y="0.5" width="23" height="23" rx="2" fill="#0b0d0c" stroke="rgb(255 255 255 / 0.14)" />
      {/* Le « f » : fût vertical + potence + barre */}
      <path d="M9 19V8.5A3.5 3.5 0 0 1 12.5 5H16" stroke="#eceee9" strokeWidth="2.2" fill="none" strokeLinecap="square" />
      <path d="M6.5 11.5H13" stroke="#eceee9" strokeWidth="2.2" strokeLinecap="square" />
      {/* Le signal */}
      <rect x="15" y="15" width="5" height="5" fill="#c6f432" />
    </svg>
  );
}

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <Mark />
      <span className="text-[1.0625rem] font-semibold tracking-[-0.04em] text-encre">flair</span>
      <span className="etiquette hidden translate-y-px sm:inline">/ sourcing</span>
    </span>
  );
}
