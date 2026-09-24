'use client';

import { useState, useTransition } from 'react';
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
  const [preview, setPreview] = useState(image);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(undefined);
    try {
      const jpeg = await toSmallJpeg(file);
      const form = new FormData();
      form.append('image', new File([jpeg], 'avatar.jpg', { type: 'image/jpeg' }));
      startTransition(async () => {
        const res = await uploadProfilePicture(form);
        if (res.error) return setError(res.error);
        setPreview(URL.createObjectURL(jpeg));
        router.refresh();
      });
    } catch {
      setError('That file is not a photo we can read. Try a JPG or PNG.');
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-4">
      <Avatar name={name} image={preview} className="h-20 w-20 text-xl" />
      <label className="cursor-pointer rounded-md bg-indigo-50 px-3 py-2 text-sm font-medium text-indigo-700 hover:bg-indigo-100">
        {pending ? 'Uploading…' : preview ? 'Change photo' : 'Upload photo'}
        <input type="file" accept="image/*" className="sr-only" onChange={onPick} disabled={pending} />
      </label>
      {error && <p className="w-full text-sm font-medium text-rose-600">{error}</p>}
    </div>
  );
}
