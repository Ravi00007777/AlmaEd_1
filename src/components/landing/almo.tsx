// Almo, the AlmaED mascot: a snow-leopard cub with round glasses, a saffron scarf and a book.
// On the home page the mascot is the teacher ("Mentor"); the student in the class is called Almo
// (characters.tsx). The component keeps the design canvas's name.
// Drawn from the "AlmaED Mascot" design canvas (Meet Almo / Almo's faces / Two modes). The face
// keeps its glasses and eyes; only brows, mouth and a few extras change between moods.
// `view="head"` is the face-and-scarf crop (the class's picture-in-picture, the corner guide);
// `view="full"` is the whole cub (by the ask box, walking along the hero).

import { TalkingMouth } from './talking-mouth';

export type AlmoMood = 'hello' | 'hmm' | 'yay' | 'keep-going';

const INK = '#26235C';
const FUR = '#EDE8F7';
const SPOT = '#4B478F';
const SAFFRON = '#FFB61E';
const CORAL = '#FF6B5B';
const MINT = '#2EC4A6';
const PINK = '#F3B4C4';

const BROWS: Record<AlmoMood, string> = {
  hello: 'M136 134 Q156 122 178 132 M222 132 Q244 122 264 134',
  hmm: 'M134 128 Q156 112 180 124 M222 134 Q244 130 266 136',
  yay: 'M136 130 Q156 116 178 128 M222 128 Q244 116 264 130',
  'keep-going': 'M134 130 L178 140 M266 130 L222 140',
};

type Props = {
  mood?: AlmoMood;
  view?: 'head' | 'full';
  talking?: boolean;
  /** Raises a paw (asking in class) and, in the full view, waves it. */
  handUp?: boolean;
  waving?: boolean;
  walking?: boolean;
  /** Where the pupils look, each from -1 to 1. */
  look?: { x: number; y: number };
  className?: string;
};

export function Almo({ mood = 'hello', view = 'head', talking = false, handUp = false, waving = false, walking = false, look, className }: Props) {
  const lx = Math.max(-1, Math.min(1, look?.x ?? 0)) * 6;
  const ly = Math.max(-1, Math.min(1, look?.y ?? 0)) * 5;
  // Thinking looks up and to the side, unless something else has his attention.
  const px = (mood === 'hmm' && !look ? 5 : 0) + lx;
  const py = (mood === 'hmm' && !look ? -6 : mood === 'keep-going' ? 2 : 0) + ly;
  const full = view === 'full';

  return (
    <svg viewBox={full ? '0 0 400 470' : '40 20 330 285'} className={className} aria-hidden="true">
      {full && (
        <>
          <ellipse cx="200" cy="452" rx="130" ry="12" fill={INK} fillOpacity="0.14" />
          {/* The tail is never still: a swish in step while walking, a quick happy wag on a Yay, a slow sway otherwise. */}
          <g className={walking ? 'almo-tail' : mood === 'yay' ? 'almo-tail-happy' : 'almo-tail-idle'}>
            <path d="M284 400 C340 440 392 405 366 352" fill="none" stroke={INK} strokeWidth="40" strokeLinecap="round" />
            <path d="M284 400 C340 440 392 405 366 352" fill="none" stroke={FUR} strokeWidth="28" strokeLinecap="round" />
            <path d="M284 400 C340 440 392 405 366 352" fill="none" stroke={SPOT} strokeWidth="28" strokeDasharray="9 17" strokeDashoffset="-6" />
          </g>
        </>
      )}
      {/* Never quite still: he breathes when he isn't walking. */}
      <g className={walking ? 'almo-walk-bob' : 'almo-breathe'}>
        {full && (
          <>
            <ellipse cx="200" cy="348" rx="96" ry="88" fill={FUR} stroke={INK} strokeWidth="6" />
            <ellipse cx="200" cy="366" rx="58" ry="58" fill="#FFFFFF" />
            <g fill="none" stroke={SPOT} strokeWidth="5">
              <circle cx="128" cy="390" r="8" />
              <circle cx="276" cy="372" r="8" />
            </g>
            <g className={walking ? 'almo-foot-l' : undefined}>
              <ellipse cx="150" cy="428" rx="40" ry="22" fill={FUR} stroke={INK} strokeWidth="6" />
              <path d="M138 436 V445 M151 438 V448 M164 436 V445" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
            </g>
            <g className={walking ? 'almo-foot-r' : undefined}>
              <ellipse cx="250" cy="428" rx="40" ry="22" fill={FUR} stroke={INK} strokeWidth="6" />
              <path d="M236 436 V445 M249 438 V448 M262 436 V445" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
            </g>
            {/* The book */}
            <g transform="rotate(-8 181 348)">
              <rect x="148" y="322" width="66" height="56" rx="7" fill={CORAL} stroke={INK} strokeWidth="6" />
              <path d="M160 325 V375" fill="none" stroke="#C8453A" strokeWidth="5" strokeLinecap="round" />
              <path d="M188 334 L193 345 L204 349 L193 353 L188 364 L183 353 L172 349 L183 345 Z" fill={SAFFRON} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
            </g>
            <ellipse cx="134" cy="338" rx="17" ry="38" transform="rotate(-20 134 338)" fill={FUR} stroke={INK} strokeWidth="6" />
            {/* Scarf tail */}
            <g transform="rotate(-6 236 324)">
              <rect x="218" y="292" width="38" height="66" rx="12" fill={SAFFRON} stroke={INK} strokeWidth="6" />
              <path d="M224 322 H250 M224 338 H250" fill="none" stroke={CORAL} strokeWidth="5" strokeLinecap="round" />
            </g>
          </>
        )}

        {/* The raised paw: waving in the full view, asking in class in the head view */}
        {(full || handUp) && (
          <g className={waving || (full && handUp) ? 'almo-wave' : handUp ? 'anim-pop svg-part' : undefined}>
            <ellipse cx="276" cy="306" rx="17" ry="38" transform="rotate(32 276 306)" fill={FUR} stroke={INK} strokeWidth="6" />
            <circle cx="297" cy="271" r="21" fill={FUR} stroke={INK} strokeWidth="6" />
            <ellipse cx="297" cy="277" rx="9" ry="7" fill={PINK} />
            <circle cx="287" cy="264" r="3.6" fill={PINK} />
            <circle cx="297" cy="259" r="3.6" fill={PINK} />
            <circle cx="307" cy="264" r="3.6" fill={PINK} />
            {(waving || handUp) && <path d="M326 250 Q338 258 334 272 M332 232 Q354 246 346 270" fill="none" stroke={CORAL} strokeWidth="6" strokeLinecap="round" />}
          </g>
        )}

        {/* Scarf */}
        <rect x="118" y="262" width="164" height="44" rx="22" fill={SAFFRON} stroke={INK} strokeWidth="6" />
        <path d="M142 282 V297 M170 282 V297 M200 282 V297 M230 282 V297 M258 282 V297" fill="none" stroke={CORAL} strokeWidth="5" strokeLinecap="round" />

        {/* Head: nods along while talking, tilts while thinking */}
        <g className={talking ? 'almo-head-talk' : mood === 'hmm' ? 'almo-head-think' : 'almo-head'}>
        <circle cx="118" cy="102" r="31" fill={FUR} stroke={INK} strokeWidth="6" />
        <circle cx="118" cy="104" r="16" fill={PINK} />
        <circle cx="282" cy="102" r="31" fill={FUR} stroke={INK} strokeWidth="6" />
        <circle cx="282" cy="104" r="16" fill={PINK} />
        <ellipse cx="200" cy="175" rx="112" ry="98" fill={FUR} stroke={INK} strokeWidth="6" />
        <g fill={SPOT}>
          <ellipse cx="200" cy="106" rx="6" ry="9" />
          <ellipse cx="177" cy="113" rx="5" ry="8" transform="rotate(-18 177 113)" />
          <ellipse cx="223" cy="113" rx="5" ry="8" transform="rotate(18 223 113)" />
          <circle cx="106" cy="200" r="4" />
          <circle cx="112" cy="216" r="3.5" />
          <circle cx="294" cy="200" r="4" />
          <circle cx="288" cy="216" r="3.5" />
        </g>
        <circle cx="138" cy="232" r="11" fill="#F7A1B5" fillOpacity="0.6" />
        <circle cx="262" cy="232" r="11" fill="#F7A1B5" fillOpacity="0.6" />
        <ellipse cx="200" cy="233" rx="36" ry="26" fill="#FFFFFF" />
        <path d={BROWS[mood]} fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" />

        {/* Glasses and eyes */}
        <circle cx="156" cy="182" r="32" fill="#FFFFFF" fillOpacity="0.55" stroke={INK} strokeWidth="7" />
        <circle cx="244" cy="182" r="32" fill="#FFFFFF" fillOpacity="0.55" stroke={INK} strokeWidth="7" />
        <path d="M188 180 Q200 172 212 180" fill="none" stroke={INK} strokeWidth="7" strokeLinecap="round" />
        <path d="M125 176 L96 168 M275 176 L304 168" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" />
        {mood === 'yay' && !talking ? (
          <path d="M141 192 Q156 170 171 192 M229 192 Q244 170 259 192" fill="none" stroke={INK} strokeWidth="7" strokeLinecap="round" />
        ) : (
          <g className="svg-part anim-blink-late">
            <g transform={`translate(${px} ${py})`} style={{ transition: 'transform 120ms ease-out' }}>
              <ellipse cx="158" cy="184" rx="13" ry="16" fill={INK} />
              <ellipse cx="242" cy="184" rx="13" ry="16" fill={INK} />
              <circle cx="152" cy="177" r="5.5" fill="#FFFFFF" />
              <circle cx="236" cy="177" r="5.5" fill="#FFFFFF" />
              <circle cx="164" cy="192" r="2.8" fill="#FFFFFF" />
              <circle cx="248" cy="192" r="2.8" fill="#FFFFFF" />
            </g>
          </g>
        )}
        <path d="M136 168 Q142 158 152 155 M224 168 Q230 158 240 155" fill="none" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />

        {/* Nose and mouth */}
        <path d="M187 218 Q200 210 213 218 Q211 230 200 234 Q189 230 187 218 Z" fill="#F58CA5" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
        <path d="M200 234 V240" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
        {talking ? (
          <TalkingMouth ink={INK} />
        ) : mood === 'hello' ? (
          <>
            <path d="M184 240 Q200 268 216 240 Z" fill="#C93A52" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
            <ellipse cx="200" cy="248" rx="8" ry="5" fill="#F58CA5" />
          </>
        ) : mood === 'yay' ? (
          <>
            <path d="M178 238 Q200 274 222 238 Z" fill="#C93A52" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
            <ellipse cx="200" cy="249" rx="10" ry="6" fill="#F58CA5" />
          </>
        ) : mood === 'hmm' ? (
          <path d="M186 246 Q198 240 214 248" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
        ) : (
          <path d="M180 244 Q200 260 220 244" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
        )}

        {/* Mood extras */}
        {mood === 'hello' && (
          <path d="M346 88 L349 100 L362 104 L349 108 L346 120 L343 108 L330 104 L343 100 Z" fill={MINT} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
        )}
        {mood === 'hmm' && (
          <g className="svg-part anim-pop">
            <circle cx="322" cy="98" r="4" fill="#FFFFFF" stroke={INK} strokeWidth="3" />
            <circle cx="328" cy="80" r="6" fill="#FFFFFF" stroke={INK} strokeWidth="3" />
            <ellipse cx="336" cy="48" rx="26" ry="20" fill="#FFFFFF" stroke={INK} strokeWidth="4" />
            <text x="336" y="58" textAnchor="middle" fontFamily="sans-serif" fontWeight="700" fontSize="28" fill={INK}>
              ?
            </text>
          </g>
        )}
        {mood === 'yay' && (
          <g className="svg-part anim-pop">
            <path d="M62 70 L67 86 L83 92 L67 98 L62 114 L57 98 L41 92 L57 86 Z" fill={SAFFRON} stroke={INK} strokeWidth="4" strokeLinejoin="round" />
            <path d="M346 88 L349 100 L362 104 L349 108 L346 120 L343 108 L330 104 L343 100 Z" fill={MINT} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
            <circle cx="350" cy="160" r="5" fill={CORAL} />
            <circle cx="54" cy="160" r="5" fill={CORAL} />
            <circle cx="344" cy="196" r="4" fill={SAFFRON} />
          </g>
        )}
        {mood === 'keep-going' && <path d="M200 38 V54 M166 46 L174 60 M234 46 L226 60" fill="none" stroke={CORAL} strokeWidth="6" strokeLinecap="round" />}
        </g>
      </g>
    </svg>
  );
}

/** Almo's head on the navy badge with a saffron ring ("Scholar mode"): the corner guide. */
export function AlmoBadge({ mood = 'hello', className }: { mood?: AlmoMood; className?: string }) {
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden="true">
      <circle cx="100" cy="100" r="96" fill={INK} />
      <circle cx="100" cy="100" r="88" fill="none" stroke={SAFFRON} strokeWidth="5" />
      <svg x="10" y="22" width="180" height="155" viewBox="40 20 330 285">
        <Almo mood={mood} view="head" />
      </svg>
    </svg>
  );
}
