'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { RecordingChip } from '@/components/class-player';
import { VideoIcon } from '@/components/ui/icons';
import { PLATFORMS, platformOf } from '@/lib/platform';
import { OBS_RECORDING } from '@/lib/recording-switch';

type Status = 'CREATED' | 'LIVE' | 'RECORDED' | 'MISSING' | 'PRIVACY_WARNING' | null;

// "Start class and recording": opens the class's Meet in a new tab (inside the tap, so the browser
// doesn't block it) and makes the class's YouTube broadcast; OBS then streams into it.
// A batch admin set to record automatically needs nothing from the teacher: Join only.
export function StartClass({
  classId,
  meetLink,
  status: initial,
  consentGiven,
  auto,
}: {
  classId: string;
  meetLink: string;
  status: Status;
  consentGiven: boolean;
  auto: boolean;
}) {
  const [status, setStatus] = useState<Status>(initial);
  const [consent, setConsent] = useState(consentGiven);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // Recording off (recording-switch.ts): just Join, no consent box and no YouTube broadcast.
  const started = !OBS_RECORDING || auto || status === 'CREATED' || status === 'LIVE' || status === 'RECORDED';

  async function start() {
    window.open(meetLink, '_blank', 'noopener');
    if (started) return;
    setBusy(true);
    setError('');
    const res = await fetch('/api/classes/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ classId, consentConfirmed: consent }),
    }).catch(() => null);
    const body = await res?.json().catch(() => null);
    setBusy(false);
    if (res?.ok) setStatus(body.status);
    else setError(body?.error ?? 'Couldn’t start the recording. Check your internet and try again.');
  }

  return (
    <div className="flex w-full flex-col gap-2">
      {!started && (
        <label className="flex items-start gap-2 text-sm text-ink-muted">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5" />
          I have told the student/parent that this class is recorded.
        </label>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={start} disabled={busy || (!started && !consent)}>
          <VideoIcon className="h-4 w-4" />
          {busy ? 'Starting…' : started ? `Join ${PLATFORMS[platformOf({ meetLink })].short}` : 'Start class and recording'}
        </Button>
        {OBS_RECORDING && <RecordingChip status={status} />}
      </div>
      {auto && <p className="text-sm text-ink-muted">Recorded automatically by the AlmaEd recorder. Just join and teach.</p>}
      {!auto && status === 'CREATED' && <p className="text-sm font-medium text-ink">Now press Start Streaming in OBS.</p>}
      {!auto && status === 'LIVE' && <p className="text-sm text-ink-muted">You’re live. Press Stop Streaming in OBS when the class ends.</p>}
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  );
}
