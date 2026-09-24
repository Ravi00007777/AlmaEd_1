'use client';

import { useState, useTransition } from 'react';
import { adminResetPassword } from '@/lib/admin-reset-actions';
import { buttonVariants } from '@/components/ui/button';

// Admin's "Reset password" for one teacher or student: asks first, then shows
// the new password once so admin can pass it on.
export function ResetPasswordButton({ userId, name }: { userId: string; name: string }) {
  const [step, setStep] = useState<'idle' | 'confirm' | 'done'>('idle');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string>();
  const [copied, setCopied] = useState(false);
  const [pending, startTransition] = useTransition();

  function reset() {
    setError(undefined);
    startTransition(async () => {
      const res = await adminResetPassword(userId);
      if (res.error || !res.password) return setError(res.error ?? 'Something went wrong.');
      setPassword(res.password);
      setStep('done');
    });
  }

  async function copy() {
    await navigator.clipboard.writeText(password);
    setCopied(true);
  }

  if (step === 'done') {
    return (
      <div className="flex flex-col gap-1 rounded-md bg-emerald-50 p-2 text-xs text-emerald-800">
        <span>New password for {name} (shown only once):</span>
        <div className="flex items-center gap-2">
          <code className="rounded bg-white px-2 py-1 font-mono text-sm text-slate-900">{password}</code>
          <button type="button" onClick={copy} className="font-medium text-emerald-700 hover:underline">
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button type="button" onClick={() => setStep('idle')} className="text-slate-500 hover:underline">
            Done
          </button>
        </div>
      </div>
    );
  }

  if (step === 'confirm') {
    return (
      <div className="flex flex-col gap-1 text-xs">
        <span className="text-slate-600">Reset {name}&rsquo;s password? Their old one stops working.</span>
        <div className="flex gap-2">
          <button type="button" onClick={reset} disabled={pending} className={buttonVariants({ size: 'sm' })}>
            {pending ? 'Resetting…' : 'Yes, reset'}
          </button>
          <button type="button" onClick={() => setStep('idle')} disabled={pending} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
            Cancel
          </button>
        </div>
        {error && <span className="font-medium text-rose-600">{error}</span>}
      </div>
    );
  }

  return (
    <button type="button" onClick={() => setStep('confirm')} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
      Reset password
    </button>
  );
}
