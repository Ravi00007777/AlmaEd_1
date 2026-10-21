'use client';
// AI general classes: rough work, a scratch canvas for a finger or stylus. It stays on the tablet:
// nothing drawn is uploaded or saved.
import { useEffect, useRef, useState } from 'react';

type Stroke = { x: number; y: number }[];

export function RoughWork() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const drawing = useRef<Stroke | null>(null);

  const draw = (all: Stroke[]) => {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.lineWidth = 3 * devicePixelRatio;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = '#1d2a55';
    for (const s of all) {
      ctx.beginPath();
      s.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.stroke();
    }
  };

  useEffect(() => {
    const c = canvas.current!;
    const size = () => {
      c.width = c.clientWidth * devicePixelRatio;
      c.height = c.clientHeight * devicePixelRatio;
      draw(strokes);
    };
    size();
    window.addEventListener('resize', size);
    return () => window.removeEventListener('resize', size);
  }, [strokes]);

  const at = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) * devicePixelRatio, y: (e.clientY - r.top) * devicePixelRatio };
  };

  return (
    <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-amber-50/40 p-2">
      <div className="mb-2 flex items-center justify-between px-1">
        <p className="text-sm font-medium text-slate-600">Rough work (stays on this tablet)</p>
        <div className="flex gap-2">
          <button type="button" onClick={() => setStrokes((s) => s.slice(0, -1))} className="min-h-[44px] rounded-lg border-2 border-slate-300 bg-white px-4" disabled={!strokes.length}>
            Undo
          </button>
          <button type="button" onClick={() => setStrokes([])} className="min-h-[44px] rounded-lg border-2 border-slate-300 bg-white px-4" disabled={!strokes.length}>
            Clear
          </button>
        </div>
      </div>
      <canvas
        ref={canvas}
        className="h-56 w-full touch-none rounded-xl bg-white"
        aria-label="Rough work: draw with your finger"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drawing.current = [at(e)];
        }}
        onPointerMove={(e) => {
          if (!drawing.current) return;
          drawing.current.push(at(e));
          draw([...strokes, drawing.current]);
        }}
        onPointerUp={() => {
          if (drawing.current) setStrokes((s) => [...s, drawing.current!]);
          drawing.current = null;
        }}
        onPointerCancel={() => (drawing.current = null)}
      />
    </div>
  );
}
