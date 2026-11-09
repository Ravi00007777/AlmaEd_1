'use client';

import { useState } from 'react';
import { useFormState } from 'react-dom';
import { buttonVariants } from '@/components/ui/button';
import { REQUEST_LABEL, REQUEST_TYPES, type RequestType } from '@/lib/requests';
import { createRequest } from './actions';

const control = 'h-11 w-full rounded-lg border border-line bg-surface px-3 text-base text-ink focus:border-primary-500 focus:outline-none';

export function RequestForm({ kids, classes, initialType }: { kids: { id: string; name: string }[]; classes: { id: string; studentId: string; label: string }[]; initialType?: string }) {
  const [state, action] = useFormState(createRequest, {});
  const [type, setType] = useState<RequestType>(REQUEST_TYPES.includes(initialType as RequestType) ? (initialType as RequestType) : 'TICKET');
  const [kid, setKid] = useState(kids[0]?.id ?? '');
  if (state.ok) return <p className="rounded-lg border border-line bg-surface p-4 text-sm">Thank you. We&rsquo;ve got your request and will reply here soon.</p>;
  return (
    <form action={action} className="flex flex-col gap-3">
      {kids.length > 1 ? (
        <select name="studentId" value={kid} onChange={(e) => setKid(e.target.value)} aria-label="Child" className={control}>
          {kids.map((k) => (
            <option key={k.id} value={k.id}>
              {k.name}
            </option>
          ))}
        </select>
      ) : (
        <input type="hidden" name="studentId" value={kid} />
      )}
      <select name="type" value={type} onChange={(e) => setType(e.target.value as RequestType)} aria-label="What do you need?" className={control}>
        {REQUEST_TYPES.map((t) => (
          <option key={t} value={t}>
            {REQUEST_LABEL[t]}
          </option>
        ))}
      </select>
      {type === 'RESCHEDULE' && (
        <select name="classId" required defaultValue="" aria-label="Class to move" className={control}>
          <option value="" disabled>
            Which class?
          </option>
          {classes
            .filter((c) => c.studentId === kid)
            .map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
        </select>
      )}
      {type === 'LEAVE' && (
        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1 text-sm">
            From
            <input name="fromDate" type="date" required className={control} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            To
            <input name="toDate" type="date" className={control} />
          </label>
        </div>
      )}
      <textarea
        name="message"
        required
        rows={4}
        maxLength={2000}
        placeholder={type === 'RESCHEDULE' ? 'When would suit you instead?' : type === 'MENTOR_CHANGE' ? 'Please tell us why, so we can find the right mentor.' : 'How can we help?'}
        aria-label="Message"
        className="rounded-lg border border-line bg-surface p-3 text-base focus:border-primary-500 focus:outline-none"
      />
      {state.error && <p className="text-sm text-danger">{state.error}</p>}
      <button type="submit" className={buttonVariants({ size: 'lg' })}>
        Send request
      </button>
    </form>
  );
}
