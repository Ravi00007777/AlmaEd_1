'use client';
// Almo, the AI general classes' teacher: a placeholder character drawn in SVG, to be swapped for the
// final artwork (keep the props: mood and level). The mouth opens with the voice's loudness.
import { useEffect, useRef } from 'react';

export type Mood = 'idle' | 'talking' | 'thinking' | 'happy';

export function Almo({ mood, level, className }: { mood: Mood; level: () => number; className?: string }) {
  const mouth = useRef<SVGEllipseElement>(null);

  useEffect(() => {
    if (mood !== 'talking') return;
    let frame = 0;
    const tick = () => {
      mouth.current?.setAttribute('ry', String(1.5 + 9 * level()));
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [mood, level]);

  return (
    <svg viewBox="0 0 120 130" className={className} role="img" aria-label={`Almo is ${mood === 'idle' ? 'waiting' : mood}`}>
      <g className={mood === 'happy' ? 'almo-bounce' : mood === 'thinking' ? 'almo-tilt' : undefined} style={{ transformOrigin: '60px 120px' }}>
        <ellipse cx="60" cy="124" rx="34" ry="5" fill="#000" opacity="0.08" />
        {/* body and head */}
        <rect x="22" y="70" width="76" height="52" rx="24" fill="#4f7cff" />
        <circle cx="60" cy="50" r="36" fill="#6b93ff" />
        <circle cx="60" cy="14" r="5" fill="#ffc94d" />
        <rect x="58.5" y="14" width="3" height="10" fill="#4f7cff" />
        {/* face */}
        <rect x="32" y="32" width="56" height="40" rx="18" fill="#f4f7ff" />
        {mood === 'happy' ? (
          <g stroke="#1d2a55" strokeWidth="3" fill="none" strokeLinecap="round">
            <path d="M42 48 q5 -6 10 0" />
            <path d="M68 48 q5 -6 10 0" />
          </g>
        ) : (
          <g fill="#1d2a55">
            <circle cx={mood === 'thinking' ? 49 : 47} cy={mood === 'thinking' ? 44 : 48} r="4.5" />
            <circle cx={mood === 'thinking' ? 75 : 73} cy={mood === 'thinking' ? 44 : 48} r="4.5" />
          </g>
        )}
        {mood === 'talking' ? (
          <ellipse ref={mouth} cx="60" cy="61" rx="8" ry="2" fill="#1d2a55" />
        ) : mood === 'happy' ? (
          <path d="M50 58 q10 10 20 0" stroke="#1d2a55" strokeWidth="3" fill="#ff7a8a" strokeLinecap="round" />
        ) : mood === 'thinking' ? (
          <path d="M53 62 h12" stroke="#1d2a55" strokeWidth="3" strokeLinecap="round" />
        ) : (
          <path d="M52 60 q8 5 16 0" stroke="#1d2a55" strokeWidth="3" fill="none" strokeLinecap="round" />
        )}
        <circle cx="38" cy="60" r="4" fill="#ff9aa8" opacity="0.6" />
        <circle cx="82" cy="60" r="4" fill="#ff9aa8" opacity="0.6" />
      </g>
      <style>{`
        @keyframes almo-bounce { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-6px) } }
        @keyframes almo-tilt { 0%,100% { transform: rotate(-3deg) } 50% { transform: rotate(3deg) } }
        .almo-bounce { animation: almo-bounce 0.6s ease-in-out 2; }
        .almo-tilt { animation: almo-tilt 1.6s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) { .almo-bounce, .almo-tilt { animation: none; } }
      `}</style>
    </svg>
  );
}
