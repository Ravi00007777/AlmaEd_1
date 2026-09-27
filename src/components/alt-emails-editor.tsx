'use client';

import { useState, useTransition } from 'react';
import { saveAltEmails } from '@/lib/alt-emails-actions';
import { MAX_ALT_EMAILS } from '@/lib/alt-emails';

// The main email plus up to MAX_ALT_EMAILS extra ones that also get every
// notification. Each add/remove saves straight away. Used on the Profile page
// and in the admin Teachers/Students tables.
export function AltEmailsEditor({
  userId,
  mainEmail,
  altEmails,
  compact = false,
}: {
  userId: string;
  mainEmail: string;
  altEmails: string[];
  compact?: boolean;
}) {
  const [emails, setEmails] = useState(altEmails);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function save(next: string[]) {
    setError(undefined);
    startTransition(async () => {
      const res = await saveAltEmails(userId, next);
      if (res.error) return setError(res.error);
      setEmails(res.emails ?? next);
      setDraft('');
    });
  }

  return (
    <div className={compact ? 'flex min-w-[15rem] flex-col items-start gap-2 text-sm' : 'flex flex-col items-start gap-3 text-sm'}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium text-ink">{mainEmail}</span>
        <span className="inline-flex items-center rounded-full bg-primary-50 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-primary-700 ring-1 ring-inset ring-primary-200">Main</span>
      </div>
      {emails.map((e) => (
        <div key={e} className="inline-flex max-w-full items-center gap-1 rounded-full border border-line bg-surface-muted py-0.5 pl-3 pr-1 text-xs text-ink-muted">
          <span>{e}</span>
          <button
            type="button"
            onClick={() => save(emails.filter((x) => x !== e))}
            disabled={pending}
            className="inline-flex h-5 w-5 flex-none items-center justify-center rounded-full text-[0px] text-ink-subtle transition-colors duration-150 after:text-sm after:leading-none after:content-['×'] hover:bg-danger-soft hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger disabled:opacity-50"
            aria-label={`Remove ${e}`}
          >
            Remove
          </button>
        </div>
      ))}
      {emails.length < MAX_ALT_EMAILS && (
        <form
          onSubmit={(ev) => {
            ev.preventDefault();
            if (draft.trim()) save([...emails, draft]);
          }}
          className="flex flex-wrap items-center gap-1.5"
        >
          <input
            type="email"
            value={draft}
            onChange={(ev) => setDraft(ev.target.value)}
            placeholder="Add another email (optional)"
            aria-label="Add another email"
            className="h-9 w-56 rounded-md border border-line-strong bg-surface px-3 text-sm text-ink shadow-xs transition-[border-color,box-shadow] duration-150 placeholder:text-ink-subtle hover:border-ink-subtle/60 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/25"
          />
          <button type="submit" disabled={pending || !draft.trim()} className="inline-flex h-9 items-center rounded-md bg-primary-600 px-3 text-xs font-semibold text-white shadow-xs transition-colors duration-200 hover:bg-primary-700 active:bg-primary-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50">
            {pending ? 'Saving…' : 'Add'}
          </button>
        </form>
      )}
      {error && <p className="text-xs font-medium text-danger">{error}</p>}
    </div>
  );
}
