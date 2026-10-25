'use client';

import { useEffect, useRef, useState } from 'react';
import { motion, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue } from 'motion/react';
import { cn } from '@/components/ui/cn';

// A 3D corridor of cards that fly toward the viewer as the page scrolls past (adapted from a
// 21st.dev perspective-tunnel hero). Driven by the page's own scroll over a tall section with a
// sticky stage, so the wheel is never taken over; reduced motion shows the cards as a still grid.

export type TunnelItem = { title: string; caption: string; symbol: string };

type Stage = { width: number; height: number; mobile: boolean };
const SPRING = { stiffness: 60, damping: 25, mass: 0.5 };

function useParallax(enabled: boolean) {
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, SPRING);
  const y = useSpring(rawY, SPRING);
  useEffect(() => {
    if (!enabled) return;
    const onMove = (e: PointerEvent) => {
      rawX.set((e.clientX / window.innerWidth - 0.5) * 2);
      rawY.set((e.clientY / window.innerHeight - 0.5) * 2);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [enabled, rawX, rawY]);
  return { x, y };
}

/** One card: plum tiles with a gold symbol alternate with white tiles with a plum symbol. */
function Card({ item, index, className }: { item: TunnelItem; index: number; className?: string }) {
  const dark = index % 2 === 0;
  return (
    <div
      className={cn(
        'flex h-full w-full flex-col justify-between overflow-hidden rounded-2xl p-5 shadow-xl ring-1',
        dark ? 'bg-gradient-to-br from-primary-900 to-primary-600 text-white ring-white/10' : 'bg-surface text-ink ring-line',
        className,
      )}
    >
      <span aria-hidden="true" className={cn('text-5xl font-bold leading-none', dark ? 'text-accent-bright' : 'text-primary-600')}>
        {item.symbol}
      </span>
      <div>
        <p className="text-lg font-semibold leading-tight">{item.title}</p>
        <p className={cn('mt-1 text-sm', dark ? 'text-white/80' : 'text-ink-muted')}>{item.caption}</p>
      </div>
    </div>
  );
}

function FlyingCard({ item, index, total, progress, pointer, stage }: { item: TunnelItem; index: number; total: number; progress: MotionValue<number>; pointer: { x: MotionValue<number>; y: MotionValue<number> }; stage: Stage }) {
  const span = 0.55;
  const start = (index / total) * (1 - span);
  const local = useTransform(progress, [start, start + span], [0, 1]);
  const z = useTransform(local, [0, 1], stage.mobile ? [-1200, 350] : [-1700, 500]);
  const opacity = useTransform(local, [0, 0.18, 0.82, 0.98], [0, 1, 1, 0]);

  const angle = index * 137.5 * (Math.PI / 180); // golden angle: cards spread evenly round the corridor
  const baseX = Math.cos(angle) * stage.width * (0.28 + (index % 3) * 0.08);
  const baseY = Math.sin(angle) * stage.height * (0.26 + (index % 2) * 0.09);
  const rotate = (index % 2 === 0 ? 1 : -1) * (3 + (index % 5) * 2);
  const pan = stage.mobile ? 20 : 45;
  const width = stage.mobile ? Math.max(130, Math.min(180, stage.width * 0.38)) : Math.max(180, Math.min(260, stage.width * 0.17));

  const transform = useTransform([z, pointer.x, pointer.y], ([cz, px, py]: number[]) =>
    `translate3d(calc(-50% + ${baseX - px! * pan}px), calc(-50% + ${baseY - py! * pan}px), ${cz}px) rotateZ(${rotate}deg)`,
  );

  return (
    <motion.div style={{ width, transform, opacity, zIndex: index + 1 }} className="absolute left-1/2 top-1/2 aspect-[4/5] will-change-transform">
      <Card item={item} index={index} />
    </motion.div>
  );
}

export function PerspectiveTunnel({ items, eyebrow, title, subtitle }: { items: TunnelItem[]; eyebrow: string; title: React.ReactNode; subtitle: string }) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const [stage, setStage] = useState<Stage>({ width: 1440, height: 900, mobile: false });
  useEffect(() => {
    const update = () => setStage({ width: window.innerWidth, height: window.innerHeight, mobile: window.innerWidth < 768 });
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  const { scrollYProgress } = useScroll({ target: reduce ? undefined : ref, offset: ['start start', 'end end'] });
  const progress = useSpring(scrollYProgress, { stiffness: 80, damping: 30, restDelta: 0.0001 });
  const pointer = useParallax(!reduce);
  const titleScale = useTransform(progress, [0, 0.5, 1], [0.85, 1, 1.15]);
  const titleOpacity = useTransform(progress, [0, 0.1, 0.88, 1], [0.6, 1, 1, 0]);
  const hintOpacity = useTransform(progress, [0, 0.1], [1, 0]);

  const heading = (
    <>
      <p className="text-sm font-semibold uppercase tracking-wider text-primary-600">{eyebrow}</p>
      <h2 className="mt-2 text-4xl font-bold tracking-tight text-ink sm:text-6xl">{title}</h2>
      <p className="mt-4 max-w-[40ch] text-lg text-ink-muted">{subtitle}</p>
    </>
  );

  if (reduce) {
    return (
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="max-w-2xl">{heading}</div>
        <ul className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {items.map((item, i) => (
            <li key={item.title} className="aspect-[4/5]">
              <Card item={item} index={i} />
            </li>
          ))}
        </ul>
      </section>
    );
  }

  return (
    <section ref={ref} className="relative h-[260vh]">
      <div
        className="sticky top-0 flex h-[100svh] items-center justify-center overflow-hidden"
        style={{ perspective: stage.mobile ? '900px' : '1200px', transformStyle: 'preserve-3d' }}
      >
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgb(var(--primary-200))_1px,transparent_1px)] opacity-60 [background-size:28px_28px] [mask-image:radial-gradient(ellipse_70%_70%_at_50%_50%,#000_55%,transparent_100%)]" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgb(var(--primary-600)/0.10)_0%,transparent_70%)]" />
        <div className="pointer-events-none absolute h-[48vmin] w-[48vmin] rounded-full border border-primary-600/15" />
        <div className="pointer-events-none absolute h-[76vmin] w-[76vmin] rounded-full border border-dashed border-accent/30" />

        <motion.div style={{ scale: titleScale, opacity: titleOpacity }} className="z-0 flex max-w-xl flex-col items-center px-6 text-center">
          {heading}
        </motion.div>

        <motion.p style={{ opacity: hintOpacity }} aria-hidden="true" className="pointer-events-none absolute bottom-8 z-20 flex flex-col items-center gap-2 text-xs font-semibold uppercase tracking-[0.3em] text-ink-subtle">
          Scroll
          <span className="h-6 w-px bg-gradient-to-b from-primary-600 to-transparent" />
        </motion.p>

        <div className="pointer-events-none absolute inset-0" style={{ transformStyle: 'preserve-3d' }} aria-hidden="true">
          {items.map((item, i) => (
            <FlyingCard key={item.title} item={item} index={i} total={items.length} progress={progress} pointer={pointer} stage={stage} />
          ))}
        </div>
        {/* The cards are decoration in motion; screen readers get the list once. */}
        <ul className="sr-only">
          {items.map((item) => (
            <li key={item.title}>
              {item.title}: {item.caption}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
