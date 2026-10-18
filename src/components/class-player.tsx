'use client';

import { useEffect, useState } from 'react';
import { Badge, type BadgeVariant } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { VideoIcon } from '@/components/ui/icons';

type Status = 'CREATED' | 'LIVE' | 'RECORDED' | 'MISSING' | 'PRIVACY_WARNING' | null;

const CHIP: Record<Exclude<Status, null>, [string, BadgeVariant]> = {
  CREATED: ['Ready', 'info'],
  LIVE: ['Live', 'danger'],
  RECORDED: ['Recorded', 'success'],
  MISSING: ['Missing', 'warning'],
  PRIVACY_WARNING: ['Check privacy', 'danger'],
};

export function RecordingChip({ status }: { status: Status }) {
  if (!status) return null;
  const [label, variant] = CHIP[status];
  return <Badge variant={variant}>{label}</Badge>;
}

// A class's recording, played from the AlmaEd YouTube channel inside the site. Loads only when
// asked (a "Watch recording" tap) unless `open`, and re-checks every 30 seconds while the class
// is still to come or live. classId "test" is the signed-in teacher's latest test stream.
export function ClassPlayer({ classId, open: startOpen = false, label = 'Watch recording' }: { classId: string; open?: boolean; label?: string }) {
  const [open, setOpen] = useState(startOpen);
  const [data, setData] = useState<{ status: Status; videoId: string | null } | 'error' | null>(null);

  useEffect(() => {
    if (!open) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const load = async () => {
      const res = await fetch(`/api/classes/${classId}/video`, { cache: 'no-store' }).catch(() => null);
      const body = res?.ok ? await res.json() : null;
      if (stop) return;
      setData(body ?? 'error');
      if (body && (body.status === 'CREATED' || body.status === 'LIVE')) timer = setTimeout(load, 30_000);
    };
    load();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [open, classId]);

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
        <VideoIcon className="h-4 w-4" />
        {label}
      </button>
    );
  }
  if (data === null) return <p className="text-sm text-ink-subtle">Loading recording…</p>;
  if (data === 'error') return <p className="text-sm text-ink-subtle">Couldn’t load the recording. Try again later.</p>;

  const note =
    data.status === null || data.status === 'CREATED'
      ? 'The recording will appear here after the class.'
      : data.status === 'MISSING'
        ? 'No recording is available for this class.'
        : data.status === 'LIVE'
          ? 'Class is live.'
          : null;

  return (
    <div className="flex w-full flex-col gap-2">
      {note && <p className="text-sm text-ink-subtle">{note}</p>}
      {data.videoId && (
        <div className="aspect-video w-full overflow-hidden rounded-md border border-line bg-black">
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${data.videoId}?rel=0`}
            title="Class recording"
            loading="lazy"
            allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
            className="h-full w-full"
          />
        </div>
      )}
    </div>
  );
}
