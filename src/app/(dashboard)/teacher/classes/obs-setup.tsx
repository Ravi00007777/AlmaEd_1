'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { CopyButton } from '@/components/copy-button';
import { ClassPlayer } from '@/components/class-player';

// One-time OBS setup: the teacher's own server and stream key (fetched from YouTube on demand,
// never stored in the page), a plain guide, and a short test stream to check it all works.
// With `teacherId` (admin, setting up OBS for a teacher): that teacher's settings only.
export function ObsSetup({ teacherId }: { teacherId?: string } = {}) {
  const [settings, setSettings] = useState<{ ingestionAddress: string; streamKey: string } | null>(null);
  const [showKey, setShowKey] = useState(false);
  const [busy, setBusy] = useState<'' | 'settings' | 'test'>('');
  const [error, setError] = useState('');
  const [testing, setTesting] = useState(false);

  async function post(url: string, body: unknown) {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (!res?.ok) throw new Error(data?.error ?? 'Something went wrong. Try again.');
    return data;
  }

  async function load() {
    setBusy('settings');
    setError('');
    try {
      setSettings(await post('/api/teachers/stream', teacherId ? { teacherId } : {}));
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy('');
  }

  async function test() {
    setBusy('test');
    setError('');
    try {
      await post('/api/classes/start', { test: true });
      setTesting(true);
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy('');
  }

  return (
    <div className="flex flex-col gap-4 text-sm">
      {!settings ? (
        <Button size="sm" variant="secondary" onClick={load} disabled={busy !== ''} className="self-start">
          {busy === 'settings' ? 'Loading…' : teacherId ? 'Show OBS settings' : 'Show my OBS settings'}
        </Button>
      ) : (
        <dl className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <dt className="font-medium text-ink">Server</dt>
            <dd className="flex flex-wrap items-center gap-2">
              <code className="break-all rounded-sm bg-surface-muted px-1.5 py-1 text-xs">{settings.ingestionAddress}</code>
              <CopyButton value={settings.ingestionAddress} />
            </dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="font-medium text-ink">Stream key</dt>
            <dd className="flex flex-wrap items-center gap-2">
              <code className="break-all rounded-sm bg-surface-muted px-1.5 py-1 text-xs">{showKey ? settings.streamKey : '••••-••••-••••-••••'}</code>
              <Button size="sm" variant="ghost" onClick={() => setShowKey((s) => !s)}>
                {showKey ? 'Hide' : 'Show'}
              </Button>
              <CopyButton value={settings.streamKey} />
            </dd>
          </div>
          <p className="rounded-md border border-danger-line bg-danger-soft px-3 py-2 text-ink">
            Never share this key: anyone with it can stream on the AlmaED channel. Use an alias display name in Meet.
          </p>
        </dl>
      )}

      {!teacherId && (
        <>
          <ol className="list-decimal space-y-1 pl-5 text-ink-muted">
            <li>Install OBS Studio (free) from obsproject.com.</li>
            <li>Settings → Stream: Service “Custom”, paste the Server and the Stream key.</li>
            <li>Settings → Output → Streaming: encoder x264, rate control CBR, bitrate 2500 Kbps, keyframe interval 2 s.</li>
            <li>Settings → Video: 1280×720.</li>
            <li>Add a Display Capture source, plus your microphone and desktop audio (so the student’s voice is recorded too).</li>
            <li>For each class: tap “Start class and recording” below, then Start Streaming in OBS. Stop Streaming when the class ends.</li>
            <li>Use only Start Streaming, never Start Recording: YouTube keeps the video, so nothing is saved on your computer.</li>
          </ol>

          <div className="flex flex-col gap-2">
            <Button size="sm" variant="secondary" onClick={test} disabled={busy !== ''} className="self-start">
              {busy === 'test' ? 'Starting test…' : 'Test my setup'}
            </Button>
            {testing && (
              <>
                <p className="text-ink">Test ready: press Start Streaming in OBS for a minute, then Stop. The video appears below.</p>
                <ClassPlayer classId="test" open />
              </>
            )}
          </div>
        </>
      )}
      {error && <p className="text-danger">{error}</p>}
    </div>
  );
}
