'use client';

import { useFormState } from 'react-dom';
import { submitHomework } from '@/lib/homework-actions';
import { SubmitButton, ErrorText } from '@/components/form';

const MAX_SIDE = 1600;

// A phone photo is several MB, over the 1 MB a form may send: shrink it to a JPEG first.
async function shrink(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not read that photo'))), 'image/jpeg', 0.8));
  return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
}

export function HomeworkSubmitForm({ resourceId, answer }: { resourceId: string; answer: string | null }) {
  const [state, action] = useFormState(submitHomework, undefined);
  const send = async (fd: FormData) => {
    const file = fd.get('file');
    if (file instanceof File && file.size > 0 && file.type.startsWith('image/')) fd.set('file', await shrink(file));
    return action(fd);
  };
  return (
    <form action={send} className="flex flex-col gap-2">
      <input type="hidden" name="resourceId" value={resourceId} />
      <textarea
        name="answer"
        maxLength={5000}
        defaultValue={answer ?? ''}
        placeholder="Your answer (or attach a photo of your work)"
        className="min-h-20 rounded-md border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-primary-500 focus:outline-none"
      />
      <input type="file" name="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="text-sm" />
      <p className="text-xs text-ink-subtle">A photo is shrunk automatically; a PDF must be under 1 MB.</p>
      <ErrorText>{state?.error}</ErrorText>
      {state?.ok && <p className="text-sm text-success">{state.ok}</p>}
      <div>
        <SubmitButton>{answer !== null ? 'Submit again' : 'Submit'}</SubmitButton>
      </div>
    </form>
  );
}
