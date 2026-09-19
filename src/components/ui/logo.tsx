// The AlmaEd wordmark, drawn with text rather than an image so it stays sharp at any size
// and in dark mode. "ED" carries the brand lime.
//
// The lime from the printed logo (#d6e64f) sits on a near-black background there. On the
// app's white surfaces it would fail contrast, so light backgrounds get a darker shade of
// the same hue and dark ones keep the original.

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
    <span className={`inline-flex flex-col leading-none ${className}`}>
      <span className="font-extrabold tracking-tight">
        <span className={onDark ? 'text-white' : 'text-slate-900'}>Alma</span>
        <span className={onDark ? 'text-[#d6e64f]' : 'text-[#6b8500]'}>ED</span>
      </span>
      {tagline && (
        <span
          className={`mt-1 text-[9px] font-semibold uppercase tracking-[0.12em] ${
            onDark ? 'text-slate-300' : 'text-slate-500'
          }`}
        >
          JEE · NEET · Board exams
        </span>
      )}
    </span>
  );
}
