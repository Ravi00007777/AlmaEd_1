'use client';

import { useEffect, useRef } from 'react';
import { useFormState } from 'react-dom';
import { addBatchPost, addPoll } from '@/lib/batch-post-actions';
import { Input, SubmitButton, ErrorText } from '@/components/form';

export function BatchPostForm({ batchId, parentId }: { batchId: string; parentId?: string }) {
  const [state, action] = useFormState(addBatchPost, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="flex flex-col gap-1">
      <input type="hidden" name="batchId" value={batchId} />
      {parentId && <input type="hidden" name="parentId" value={parentId} />}
      <div className="flex items-center gap-2">
        <Input name="body" required maxLength={2000} placeholder={parentId ? 'Reply' : 'Ask a question or share something with the batch'} className="flex-1" />
        <SubmitButton>{parentId ? 'Reply' : 'Post'}</SubmitButton>
      </div>
      <ErrorText>{state?.error}</ErrorText>
    </form>
  );
}

/** Teacher: a poll, folded away under "New poll". */
export function PollForm({ batchId }: { batchId: string }) {
  const [state, action] = useFormState(addPoll, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-xs font-medium text-primary-600">New poll</summary>
      <form ref={ref} action={action} className="mt-2 flex flex-col gap-2">
        <input type="hidden" name="batchId" value={batchId} />
        <Input name="question" required maxLength={300} placeholder="Question, e.g. Extra class on Saturday or Sunday?" />
        <textarea
          name="options"
          required
          rows={3}
          placeholder={'Options, one per line (2 to 4)\nSaturday\nSunday'}
          className="rounded border border-line bg-surface px-3 py-2 text-sm text-ink focus:border-primary-500 focus:outline-none placeholder:text-ink-subtle"
        />
        <div>
          <SubmitButton>Post poll</SubmitButton>
        </div>
        <ErrorText>{state?.error}</ErrorText>
      </form>
    </details>
  );
}
