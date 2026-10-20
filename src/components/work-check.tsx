'use client';

// A photo of a student's work with the AI's marks on it (src/lib/work-check.ts), like a teacher's
// coloured pens: red ring = the first mistake, green tick = right, orange underline = wrong only
// because of that mistake, blue = look here. Numbered marks match the notes under the photo. The
// corrected lines (`fix`) stay hidden until "Show me the fix" (hints first), unless `fixes` is shown.
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/components/ui/cn';
import type { CheckMark, WorkCheck } from '@/lib/work-check';

const STROKE: Record<CheckMark['role'], string> = {
  error: 'stroke-danger',
  carry: 'stroke-warning',
  ok: 'stroke-success',
  hint: 'stroke-primary-600',
  unsure: 'stroke-ink-subtle',
};
const TEXT: Record<CheckMark['role'], string> = {
  error: 'bg-danger text-white',
  carry: 'bg-warning text-white',
  ok: 'bg-success text-white',
  hint: 'bg-primary-600 text-white',
  unsure: 'bg-ink-subtle text-white',
};
const VERDICT: Record<WorkCheck['verdict'], string> = {
  correct: 'bg-success-soft text-success',
  mistake: 'bg-danger-soft text-danger',
  hint: 'bg-primary-50 text-primary-700',
  unsure: 'bg-canvas text-ink-muted',
};

// One mark in the photo's 0-1000 space (the SVG is stretched over the photo).
function Shape({ m }: { m: CheckMark }) {
  const [y0, x0, y1, x1] = m.box;
  const common = { className: cn('fill-none', STROKE[m.role]), strokeWidth: 3, vectorEffect: 'non-scaling-stroke' as const };
  if (m.shape === 'circle') return <ellipse cx={(x0 + x1) / 2} cy={(y0 + y1) / 2} rx={(x1 - x0) / 2 + 8} ry={(y1 - y0) / 2 + 8} {...common} />;
  if (m.shape === 'underline') return <line x1={x0} x2={x1} y1={y1 + 4} y2={y1 + 4} strokeDasharray="6 4" {...common} />;
  if (m.shape === 'check') {
    const h = Math.min(40, y1 - y0);
    const x = Math.min(x1 + 10, 1000 - h);
    const y = (y0 + y1) / 2;
    return <polyline points={`${x},${y} ${x + h * 0.35},${y + h * 0.4} ${x + h},${y - h * 0.5}`} {...common} />;
  }
  return <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} rx={6} className={cn('fill-primary-600/15', STROKE[m.role])} strokeWidth={2} vectorEffect="non-scaling-stroke" />;
}

export function CheckedPhoto({ src, check, fixes = 'hidden' }: { src: string; check: WorkCheck; fixes?: 'hidden' | 'shown' }) {
  const [showFix, setShowFix] = useState(fixes === 'shown');
  const noted = check.marks.filter((m) => m.note || m.fix);
  const hasFix = noted.some((m) => m.fix);
  return (
    <div className="flex flex-col gap-2">
      <p className={cn('self-start rounded-md px-2 py-1 text-sm font-medium', VERDICT[check.verdict])}>{check.headline || 'Checked'}</p>
      <div className="relative w-full max-w-md">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="Your work, marked by the AI" className="block w-full rounded-md" />
        <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
          {check.marks.map((m, i) => (
            <Shape key={i} m={m} />
          ))}
        </svg>
        {noted.map((m, i) => (
          <span
            key={i}
            className={cn('absolute flex h-5 w-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-[11px] font-semibold', TEXT[m.role])}
            style={{ left: `${m.box[1] / 10}%`, top: `${m.box[0] / 10}%` }}
          >
            {i + 1}
          </span>
        ))}
      </div>
      {noted.length > 0 && (
        <ol className="flex flex-col gap-1 text-sm text-ink">
          {noted.map((m, i) => (
            <li key={i} className="flex gap-2">
              <span className={cn('mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-full text-[11px] font-semibold', TEXT[m.role])}>{i + 1}</span>
              <span>
                {m.note}
                {showFix && m.fix && <span className="mt-0.5 block font-medium text-primary-700">Fix: {m.fix}</span>}
              </span>
            </li>
          ))}
        </ol>
      )}
      {hasFix && !showFix && (
        <Button size="sm" variant="secondary" className="self-start" onClick={() => setShowFix(true)}>
          Show me the fix
        </Button>
      )}
      <p className="text-xs text-ink-subtle">Checked by AI: it can misread handwriting. Ask your teacher if unsure.</p>
    </div>
  );
}

/** A phone photo made small enough to send (longest side 1600 px, JPEG): a few hundred kB. */
export async function smallPhoto(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('resize failed'))), 'image/jpeg', 0.85));
}
