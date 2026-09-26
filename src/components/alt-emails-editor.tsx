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
    <div className={compact ? 'flex flex-col gap-1 text-xs' : 'flex flex-col gap-2 text-sm'}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium text-slate-900">{mainEmail}</span>
        <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-xs font-medium text-indigo-700">Main</span>
      </div>
      {emails.map((e) => (
        <div key={e} className="flex flex-wrap items-center gap-2 text-slate-600">
          <span>{e}</span>
          <button
            type="button"
            onClick={() => save(emails.filter((x) => x !== e))}
            disabled={pending}
            className="text-xs font-medium text-rose-600 hover:underline"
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
          className="flex flex-wrap items-center gap-2"
        >
          <input
            type="email"
            value={draft}
            onChange={(ev) => setDraft(ev.target.value)}
            placeholder="Add another email (optional)"
            aria-label="Add another email"
            className="h-8 w-56 rounded-md border border-slate-300 bg-white px-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
          />
          <button type="submit" disabled={pending || !draft.trim()} className="text-xs font-medium text-indigo-600 hover:underline disabled:opacity-50">
            {pending ? 'Saving…' : 'Add'}
          </button>
        </form>
      )}
      {error && <p className="text-xs font-medium text-rose-600">{error}</p>}
    </div>
  );
}
