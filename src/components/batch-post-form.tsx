'use client';

import { useEffect, useRef } from 'react';
import { useFormState } from 'react-dom';
import { addBatchPost } from '@/lib/batch-post-actions';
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
