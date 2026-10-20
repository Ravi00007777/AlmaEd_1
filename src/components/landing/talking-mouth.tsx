'use client';

import { useEffect, useRef } from 'react';
import { voiceLevel } from './device-voice';

/**
 * The mascot's open mouth while talking. It opens as wide as the voice is loud at that moment (the
 * clip's loudness, device-voice.ts), so it shuts in pauses; for the device voice, or before the
 * clip's loudness is known, it just flaps (anim-talk).
 */
export function TalkingMouth({ ink }: { ink: string }) {
  const mouth = useRef<SVGEllipseElement>(null);
  useEffect(() => {
    let frame = 0;
    const tick = () => {
      const el = mouth.current;
      const level = voiceLevel();
      if (el) {
        el.style.animation = level === null ? '' : 'none';
        el.style.transform = level === null ? '' : `scaleY(${(0.12 + 0.88 * level).toFixed(2)})`;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);
  return <ellipse ref={mouth} cx="200" cy="251" rx="13" ry="10" fill="#C93A52" stroke={ink} strokeWidth="4" className="svg-part anim-talk" />;
}
