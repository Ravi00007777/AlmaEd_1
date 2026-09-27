'use client';

import { useState, useTransition } from 'react';
import { adminSetPassword } from '@/lib/admin-reset-actions';
import { buttonVariants } from '@/components/ui/button';

const inputClass =
  'h-8 w-40 rounded-md border border-line-strong bg-surface px-2 text-sm text-ink focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/30';

// Admin's "Reset password" for one teacher or student: admin types the new
// password twice, and it replaces the old one.
export function ResetPasswordButton({ userId, name }: { userId: string; name: string }) {
  const [step, setStep] = useState<'idle' | 'form' | 'done'>('idle');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function close() {
    setPassword('');
    setConfirm('');
    setError(undefined);
    setStep('idle');
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) return setError('Use at least 8 characters.');
    if (password !== confirm) return setError('The two passwords do not match.');
    setError(undefined);
    startTransition(async () => {
      const res = await adminSetPassword(userId, password);
      if (res.error) return setError(res.error);
      setPassword('');
      setConfirm('');
      setStep('done');
    });
  }

  if (step === 'done') {
    return (
      <div className="flex items-center gap-2 rounded-md bg-success-soft px-2 py-1 text-xs text-success">
        Password changed for {name}.
        <button type="button" onClick={close} className="font-medium hover:underline">
          OK
        </button>
      </div>
    );
  }

  if (step === 'form') {
    return (
      <form onSubmit={save} className="flex flex-col gap-1 text-xs">
        <span className="text-ink-muted">New password for {name} (their old one stops working):</span>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="New password"
          autoComplete="new-password"
          aria-label={`New password for ${name}`}
          className={inputClass}
        />
        <input
          type="password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          placeholder="Repeat it"
          autoComplete="new-password"
          aria-label="Repeat the new password"
          className={inputClass}
        />
        <div className="flex gap-2">
          <button type="submit" disabled={pending} className={buttonVariants({ size: 'sm' })}>
            {pending ? 'Saving…' : 'Save password'}
          </button>
          <button type="button" onClick={close} disabled={pending} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
            Cancel
          </button>
        </div>
        {error && <span className="font-medium text-danger">{error}</span>}
      </form>
    );
  }

  return (
    <button type="button" onClick={() => setStep('form')} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
      Reset password
    </button>
  );
}
