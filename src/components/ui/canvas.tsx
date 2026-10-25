'use client';

import { useEffect, useRef } from 'react';

// Springy ink trails that follow the pointer, drawn on a canvas filling its parent (the parent
// needs `position: relative`). Adapted from a 21st.dev cursor-trail demo: scoped to its section
// instead of the whole page, in the AlmaEd plum fading toward the logo gold, and off for touch
// screens and for anyone who asked for reduced motion. It also pauses while scrolled out of view.

const TRAILS = 40;
const NODES = 40;
const FRICTION = 0.5;
const DAMPENING = 0.025;
const TENSION = 0.99;

type Node = { x: number; y: number; vx: number; vy: number };

class Trail {
  spring: number;
  friction = FRICTION + 0.01 * Math.random() - 0.005;
  nodes: Node[];
  constructor(spring: number, x: number, y: number) {
    this.spring = spring + 0.1 * Math.random() - 0.05;
    this.nodes = Array.from({ length: NODES }, () => ({ x, y, vx: 0, vy: 0 }));
  }
  update(to: { x: number; y: number }) {
    let spring = this.spring;
    const head = this.nodes[0]!;
    head.vx += (to.x - head.x) * spring;
    head.vy += (to.y - head.y) * spring;
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i]!;
      if (i > 0) {
        const prev = this.nodes[i - 1]!;
        n.vx += (prev.x - n.x) * spring + prev.vx * DAMPENING;
        n.vy += (prev.y - n.y) * spring + prev.vy * DAMPENING;
      }
      n.vx *= this.friction;
      n.vy *= this.friction;
      n.x += n.vx;
      n.y += n.vy;
      spring *= TENSION;
    }
  }
  draw(ctx: CanvasRenderingContext2D) {
    const ns = this.nodes;
    ctx.beginPath();
    ctx.moveTo(ns[0]!.x, ns[0]!.y);
    let i = 1;
    for (; i < ns.length - 2; i++) {
      const a = ns[i]!;
      const b = ns[i + 1]!;
      ctx.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2);
    }
    ctx.quadraticCurveTo(ns[i]!.x, ns[i]!.y, ns[i + 1]!.x, ns[i + 1]!.y);
    ctx.stroke();
  }
}

export function CursorTrail({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const host = canvas?.parentElement;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !host || !ctx) return;
    if (!matchMedia('(pointer: fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      canvas.width = host.clientWidth * dpr;
      canvas.height = host.clientHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(host);

    const pos = { x: 0, y: 0 };
    let trails: Trail[] = [];
    let phase = Math.random() * Math.PI * 2;
    let frame = 0;
    let visible = true;

    const render = () => {
      frame = 0;
      if (!visible || document.hidden) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      // Plum (hue ~333) drifting toward the logo gold (~40, i.e. 400) and back.
      phase += 0.0015;
      const hue = Math.round(366 + Math.sin(phase) * 34) % 360;
      ctx.strokeStyle = `hsla(${hue}, 70%, 42%, 0.035)`;
      ctx.lineWidth = 8;
      for (const t of trails) {
        t.update(pos);
        t.draw(ctx);
      }
      frame = requestAnimationFrame(render);
    };
    const start = () => {
      if (!frame && trails.length) frame = requestAnimationFrame(render);
    };

    const onMove = (e: PointerEvent) => {
      const r = host.getBoundingClientRect();
      pos.x = e.clientX - r.left;
      pos.y = e.clientY - r.top;
      if (!trails.length) trails = Array.from({ length: TRAILS }, (_, i) => new Trail(0.45 + (i / TRAILS) * 0.025, pos.x, pos.y));
      start();
    };
    host.addEventListener('pointermove', onMove, { passive: true });

    const io = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting;
      if (visible) start();
    });
    io.observe(host);
    const onVisibility = () => !document.hidden && start();
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelAnimationFrame(frame);
      host.removeEventListener('pointermove', onMove);
      document.removeEventListener('visibilitychange', onVisibility);
      observer.disconnect();
      io.disconnect();
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className={className ?? 'pointer-events-none absolute inset-0 h-full w-full'} />;
}
