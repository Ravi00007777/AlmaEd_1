'use client';

import { useEffect, useState } from 'react';
import { buttonVariants } from '@/components/ui/button';

// "Get notifications" on this phone or computer (lib/push.ts). Hidden where the browser can't.
const toKey = (b64: string) => Uint8Array.from(atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

export function PushButton({ publicKey }: { publicKey: string }) {
  const [state, setState] = useState<'unsupported' | 'off' | 'on' | 'blocked' | 'busy'>('unsupported');

  useEffect(() => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return;
    if (Notification.permission === 'denied') return setState('blocked');
    navigator.serviceWorker.register('/push-sw.js').then(async (reg) => setState((await reg.pushManager.getSubscription()) ? 'on' : 'off'));
  }, []);

  const turnOn = async () => {
    setState('busy');
    try {
      if ((await Notification.requestPermission()) !== 'granted') return setState('blocked');
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(publicKey) });
      const res = await fetch('/api/push', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(sub) });
      setState(res.ok ? 'on' : 'off');
    } catch {
      setState('off');
    }
  };
  const turnOff = async () => {
    setState('busy');
    const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
    if (sub) {
      await fetch('/api/push', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) });
      await sub.unsubscribe();
    }
    setState('off');
  };

  if (state === 'unsupported') return null;
  if (state === 'blocked') return <p className="text-xs text-ink-subtle">Notifications are blocked for this site in your browser settings.</p>;
  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      {state === 'on' ? (
        <>
          <span className="text-ink-muted">Notifications are on for this device.</span>
          <button type="button" onClick={turnOff} className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
            Turn off
          </button>
        </>
      ) : (
        <>
          <button type="button" onClick={turnOn} disabled={state === 'busy'} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
            Get notifications on this device
          </button>
          <span className="text-xs text-ink-subtle">Class reminders and doubt replies. On iPhone, add AlmaED to your Home Screen first.</span>
        </>
      )}
    </div>
  );
}
