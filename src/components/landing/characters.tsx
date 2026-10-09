// The home page's cartoon mentor, drawn as SVG so it stays sharp and can be animated with CSS
// (see the anim-* classes in globals.css). The mentor stands for an AlmaEd IITian mentor; the
// student is Almo, the mascot (almo.tsx). Colours are the logo's plum and gold.

const PLUM = '#9e2259';
const PLUM_DARK = '#5e1536';
const GOLD = '#f6c667';
const INK = '#2b1a22';

/** The mentor, in an AlmaEd hoodie. Talks while `talking`; points at the board while `pointing`. */
export function MentorAvatar({ talking = false, pointing = false, className }: { talking?: boolean; pointing?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden="true">
      {/* Hoodie with the logo chevron */}
      <path d="M28 200 C28 152 60 132 100 132 C140 132 172 152 172 200 Z" fill={PLUM} />
      <path d="M70 136 Q100 162 130 136 L128 131 Q100 152 72 131 Z" fill={PLUM_DARK} />
      <path d="M88 182 L100 156 L112 182" fill="none" stroke={GOLD} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      {pointing && (
        <g className="svg-part anim-pop">
          <path d="M150 168 Q178 138 184 104" fill="none" stroke={PLUM} strokeWidth="18" strokeLinecap="round" />
          <circle cx="185" cy="98" r="10" fill="#f6caa8" />
        </g>
      )}
      <rect x="88" y="110" width="24" height="26" rx="8" fill="#e3ab8a" />

      <g className="svg-part anim-bob">
        <circle cx="57" cy="88" r="10" fill="#f0bd9a" />
        <circle cx="143" cy="88" r="10" fill="#f0bd9a" />
        <ellipse cx="100" cy="84" rx="44" ry="46" fill="#f6caa8" />
        <path d="M56 80 C54 42 80 32 102 34 C128 34 148 50 144 80 C138 63 124 55 106 57 C90 59 72 57 62 71 Z" fill={INK} />
        <path d="M72 69 Q82 63 92 68" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
        <path d="M108 68 Q118 63 128 69" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
        <g className="svg-part anim-blink">
          <ellipse cx="82" cy="86" rx="9" ry="10" fill="#fff" />
          <ellipse cx="118" cy="86" rx="9" ry="10" fill="#fff" />
          <circle cx="84" cy="88" r="5" fill={INK} />
          <circle cx="120" cy="88" r="5" fill={INK} />
          <circle cx="86" cy="85.5" r="1.6" fill="#fff" />
          <circle cx="122" cy="85.5" r="1.6" fill="#fff" />
        </g>
        <rect x="68" y="74" width="28" height="24" rx="9" fill="none" stroke="#3a0c24" strokeWidth="3.5" />
        <rect x="104" y="74" width="28" height="24" rx="9" fill="none" stroke="#3a0c24" strokeWidth="3.5" />
        <path d="M96 84 L104 84" stroke="#3a0c24" strokeWidth="3" />
        <path d="M100 93 Q95 102 101 104" fill="none" stroke="#d99a7a" strokeWidth="3" strokeLinecap="round" />
        <ellipse cx="70" cy="105" rx="7" ry="4" fill="#f29aa3" opacity="0.55" />
        <ellipse cx="130" cy="105" rx="7" ry="4" fill="#f29aa3" opacity="0.55" />
        {talking ? (
          <ellipse cx="100" cy="115" rx="10" ry="8" fill={PLUM_DARK} className="svg-part anim-talk" />
        ) : (
          <path d="M87 110 Q100 123 113 110" fill="none" stroke={PLUM_DARK} strokeWidth="4" strokeLinecap="round" />
        )}
      </g>
    </svg>
  );
}
