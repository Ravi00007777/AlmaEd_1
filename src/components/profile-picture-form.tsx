'use client';

import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { uploadProfilePicture } from '@/lib/profile-actions';
import { Avatar } from '@/components/ui/avatar';

const SIZE = 256;

// Crops the photo to a centred square and shrinks it to SIZE px, so what gets
// stored is a small JPEG however big the original was.
async function toSmallJpeg(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  canvas
    .getContext('2d')!
    .drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not read that photo'))), 'image/jpeg', 0.85),
  );
}

export function ProfilePictureForm({ name, image }: { name: string; image: string | null }) {
  const [saved, setSaved] = useState(image);
  // The picked photo, already cropped and shrunk: what is shown is exactly what gets saved.
  const [draft, setDraft] = useState<{ jpeg: Blob; url: string } | null>(null);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const viewer = useRef<HTMLDialogElement>(null);

  function discardDraft() {
    if (draft) URL.revokeObjectURL(draft.url);
    setDraft(null);
  }

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(undefined);
    try {
      const jpeg = await toSmallJpeg(file);
      discardDraft();
      setDraft({ jpeg, url: URL.createObjectURL(jpeg) });
    } catch {
      setError('That file is not a photo we can read. Try a JPG or PNG.');
    }
  }

  function save() {
    if (!draft) return;
    const form = new FormData();
    form.append('image', new File([draft.jpeg], 'avatar.jpg', { type: 'image/jpeg' }));
    startTransition(async () => {
      const res = await uploadProfilePicture(form);
      if (res.error) return setError(res.error);
      setSaved(draft.url);
      setDraft(null);
      router.refresh();
    });
  }

  const shown = draft?.url ?? saved;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-4">
        {shown ? (
          <button type="button" onClick={() => viewer.current?.showModal()} title="View larger" className="rounded-full">
            <Avatar name={name} image={shown} className="h-28 w-28 text-2xl ring-2 ring-slate-100" />
          </button>
        ) : (
          <Avatar name={name} className="h-28 w-28 text-2xl" />
        )}
        <div className="flex flex-col gap-1 text-sm">
          <p className="font-medium text-slate-900">
            {draft ? 'Preview' : saved ? 'Your profile picture' : 'No profile picture yet'}
          </p>
          <p className="text-slate-500">
            {draft ? 'This is how it will look. Save it, or pick another.' : 'Click the photo to see it larger.'}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {draft ? (
          <>
            <button
              type="button"
              onClick={save}
              disabled={pending}
              className="rounded-md bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {pending ? 'Saving…' : 'Save photo'}
            </button>
            <button
              type="button"
              onClick={discardDraft}
              disabled={pending}
              className="rounded-md px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              Cancel
            </button>
          </>
        ) : (
          <label className="cursor-pointer rounded-md bg-indigo-50 px-3 py-2 text-sm font-medium text-indigo-700 hover:bg-indigo-100">
            {saved ? 'Change photo' : 'Upload photo'}
            <input type="file" accept="image/*" className="sr-only" onChange={onPick} />
          </label>
        )}
      </div>
      {error && <p className="text-sm font-medium text-rose-600">{error}</p>}

      {/* Native <dialog>: Esc closes it; a click on the dimmed backdrop hits the dialog itself. */}
      <dialog
        ref={viewer}
        onClick={(e) => e.target === e.currentTarget && viewer.current?.close()}
        className="rounded-2xl bg-white p-3 shadow-2xl backdrop:bg-slate-900/70"
      >
        {shown && (
          <div className="flex flex-col items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- our own 256px JPEG or a local preview blob */}
            <img src={shown} alt={name} className="h-80 w-80 max-w-[80vw] rounded-xl object-cover" />
            <button
              type="button"
              onClick={() => viewer.current?.close()}
              className="rounded-md px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              Close
            </button>
          </div>
        )}
      </dialog>
    </div>
  );
}
