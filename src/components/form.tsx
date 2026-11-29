'use client';

import { useState, type InputHTMLAttributes, type SelectHTMLAttributes } from 'react';
import { useFormStatus } from 'react-dom';
import { cn } from '@/components/ui/cn';
import { buttonVariants } from '@/components/ui/button';

export function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
      {label}
      {children}
    </label>
  );
}

const fieldControlClasses =
  'h-9 rounded-md border border-line-strong bg-surface px-3 text-sm font-normal text-ink transition-[border-color,box-shadow] duration-150 placeholder:text-ink-subtle hover:border-ink-subtle/60 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/25 disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-ink-subtle aria-[invalid=true]:border-danger aria-[invalid=true]:ring-danger/20';

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn(fieldControlClasses, className)} />;
}

// A password field with a Show/Hide toggle, so a long password typed on a phone can be checked.
export function PasswordInput({ className, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const [shown, setShown] = useState(false);
  return (
    <span className="relative flex">
      <input {...props} type={shown ? 'text' : 'password'} className={cn(fieldControlClasses, 'w-full pr-16', className)} />
      <button
        type="button"
        onClick={() => setShown((s) => !s)}
        aria-label={shown ? 'Hide password' : 'Show password'}
        className="absolute inset-y-0 right-0 px-3 text-xs font-semibold text-ink-subtle hover:text-ink"
      >
        {shown ? 'Hide' : 'Show'}
      </button>
    </span>
  );
}

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cn(fieldControlClasses, className)} />;
}

export function SubmitButton({ children }: { children: React.ReactNode }) {
  // useFormStatus tracks the nearest parent <form>'s pending state — this
  // disables the button automatically while a submission is in flight, so
  // a slow response (this app has hit multi-second ones) can't be mistaken
  // for "not responding" and clicked repeatedly into duplicate records.
  const { pending } = useFormStatus();

  return (
    <button type="submit" disabled={pending} aria-disabled={pending} className={buttonVariants()}>
      {pending ? 'Please wait…' : children}
    </button>
  );
}

/** Approve / Decline for one request (submitted as `decision`). Both wait while it's sending: an
 *  approval moves the class, syncs Google and emails everyone, which takes several seconds. */
export function DecideButtons({ approve = 'Approve' }: { approve?: string }) {
  const { pending } = useFormStatus();
  return (
    <>
      <button type="submit" name="decision" value="approve" disabled={pending} aria-disabled={pending} className={buttonVariants({ variant: 'primary', size: 'sm' })}>
        {pending ? 'Please wait…' : approve}
      </button>
      <button type="submit" name="decision" value="decline" disabled={pending} aria-disabled={pending} className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
        Decline
      </button>
    </>
  );
}

export function ErrorText({ children }: { children?: string }) {
  if (!children) return null;
  return <p className="rounded-md bg-danger-soft px-3 py-2 text-sm font-medium text-danger">{children}</p>;
}
