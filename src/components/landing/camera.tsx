'use client';

import { useEffect, useRef, useState } from 'react';

/** The student's own camera for a class: shown only on this device, never uploaded or kept. */
export function useCamera() {
  const [camera, setCamera] = useState<MediaStream | null>(null);
  const [blocked, setBlocked] = useState(false);
  const asking = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => () => camera?.getTracks().forEach((t) => t.stop()), [camera]);
  const start = async () => {
    if (camera || asking.current || !navigator.mediaDevices) return;
    asking.current = true;
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      if (!alive.current) return s.getTracks().forEach((t) => t.stop());
      setCamera(s);
      setBlocked(false);
    } catch {
      if (alive.current) setBlocked(true);
    } finally {
      asking.current = false;
    }
  };
  const stop = () => setCamera(null);
  return { camera, blocked, start, stop, toggle: () => (camera ? stop() : start()) };
}

/** The student's own camera, mirrored like a video call's self-view. */
export function SelfView({ stream, className }: { stream: MediaStream; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream;
  }, [stream]);
  return <video ref={ref} autoPlay muted playsInline className={className ?? 'block aspect-[6/5] w-full object-cover'} style={{ transform: 'scaleX(-1)' }} />;
}

export const CAMERA_BLOCKED = 'The camera is blocked. Allow it in the browser’s address bar to see yourself.';
