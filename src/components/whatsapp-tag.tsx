'use client';

import { useEffect } from 'react';
import { useFormState } from 'react-dom';
import { useRouter } from 'next/navigation';
import { Input, ErrorText } from '@/components/form';
import { saveBatchTag, saveStudentTag } from '@/lib/whatsapp/tag-actions';

// Inline tag editor used on the admin's batch page. Short because the tag is
// the only thing being changed; the server action does the checking.
function TagForm({
  action,
  hiddenName,
  hiddenValue,
  tag,
  label,
}: {
  action: (prev: unknown, data: FormData) => Promise<{ error?: string }>;
  hiddenName: string;
  hiddenValue: string;
  tag: string | null;
  label: string;
}) {
  const [state, formAction] = useFormState(action, { error: undefined as string | undefined });
  const router = useRouter();
  useEffect(() => {
    if (state && !state.error) router.refresh();
  }, [state, router]);

  return (
    <form action={formAction} className="flex items-center gap-2">
      <input type="hidden" name={hiddenName} value={hiddenValue} />
      <span className="text-slate-400">#</span>
      <Input
        name="tag"
        defaultValue={tag ?? ''}
        placeholder="tag"
        aria-label={label}
        className="h-9 w-36"
      />
      <button type="submit" className="text-sm font-medium text-indigo-600 hover:text-indigo-700">
        Save
      </button>
      <ErrorText>{state?.error}</ErrorText>
    </form>
  );
}

export const BatchTagForm = ({ batchId, tag }: { batchId: string; tag: string | null }) => (
  <TagForm action={saveBatchTag} hiddenName="batchId" hiddenValue={batchId} tag={tag} label="Batch WhatsApp tag" />
);

export const StudentTagForm = ({ membershipId, tag }: { membershipId: string; tag: string | null }) => (
  <TagForm
    action={saveStudentTag}
    hiddenName="membershipId"
    hiddenValue={membershipId}
    tag={tag}
    label="Student WhatsApp tag"
  />
);
