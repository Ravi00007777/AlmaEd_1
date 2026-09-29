// The AlmaEd logo: the "A" mark (white A over a gold chevron on the plum gradient tile) plus the
// wordmark, drawn as SVG and text rather than an image so it stays sharp at any size and on dark
// backgrounds. "ED" carries the brand maroon (primary-600) on light surfaces, gold on dark ones.

function Mark() {
  return (
    <svg viewBox="0 0 48 48" className="h-[1.5em] w-[1.5em] flex-none" aria-hidden="true">
      <defs>
        {/* Same id in every instance on purpose: the definitions are identical. */}
        <linearGradient id="almaed-mark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3a0c24" />
          <stop offset="1" stopColor="#9e2259" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="11" fill="url(#almaed-mark)" />
      <path d="M14 37 24 11l10 26" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M19.5 37 24 27l4.5 10" fill="none" stroke="#f6c667" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({
  tagline = false,
  onDark = false,
  className = '',
}: {
  tagline?: boolean;
  onDark?: boolean;
  className?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-2 leading-none ${className}`}>
      <Mark />
      <span className="inline-flex flex-col">
        <span className="font-extrabold tracking-tight">
          <span className={onDark ? 'text-white' : 'text-ink'}>Alma</span>
          <span className={onDark ? 'text-accent-bright' : 'text-primary-600'}>ED</span>
        </span>
        {tagline && (
          <span
            className={`mt-1 text-[9px] font-semibold uppercase tracking-[0.12em] ${
              onDark ? 'text-ink-faint' : 'text-ink-subtle'
            }`}
          >
            JEE · NEET · Board exams
          </span>
        )}
      </span>
    </span>
  );
}
