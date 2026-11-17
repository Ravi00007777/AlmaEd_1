'use client';

import { useEffect, useRef, useState } from 'react';
import { useFormState, useFormStatus } from 'react-dom';
import { useRouter } from 'next/navigation';
import { postDoubtMessage } from '@/lib/doubt-actions';
import { Avatar } from '@/components/ui/avatar';
import { EmptyState } from '@/components/ui/empty-state';
import { cn } from '@/components/ui/cn';
import { ChatBubbleIcon } from '@/components/ui/icons';
import type { DoubtMessageRow } from '@/lib/doubts';
import { checkDoubtPhoto, sendCheckToStudent } from '@/lib/work-check-actions';
import { draftDoubtReply } from '@/lib/doubt-draft-action';
import { CheckedPhoto } from '@/components/work-check';
import { PHOTO_CHECK_DAYS } from '@/lib/work-check';
import { Button } from '@/components/ui/button';

type Viewer = 'student' | 'teacher' | 'admin';

// The AI's check of a student's photo (src/lib/work-check.ts). The batch's teacher opening the thread
// starts it; the teacher sees it (with the fixes) and sends it on; the student sees it once sent, hints
// first. The admin only looks.
function PhotoCheck({ message, viewer }: { message: DoubtMessageRow; viewer: Viewer }) {
  const router = useRouter();
  const [sending, setSending] = useState(false);
  const check = message.aiCheck;
  const stale = check?.state === 'checking' && Date.now() - ((check as { at?: number }).at ?? 0) > 90_000;
  // Photos from before AI checks (or older than 2 days) aren't checked.
  const recent = Date.now() - new Date(message.createdAt).getTime() < PHOTO_CHECK_DAYS * 24 * 3600e3;
  useEffect(() => {
    if (viewer === 'teacher' && recent && (!check || stale)) checkDoubtPhoto(message.id).then(() => router.refresh());
  }, [viewer, recent, check, stale, message.id, router]);

  if (!message.imageUrl || (!check && !recent)) return null;
  if (viewer === 'student') {
    return message.aiCheckSentAt && check?.state === 'done' ? (
      <div className="w-full rounded-lg border border-line bg-surface p-3">
        <p className="mb-2 text-xs font-medium text-ink-subtle">Your teacher sent you the AI’s check of this photo</p>
        <CheckedPhoto src={message.imageUrl} check={check} />
      </div>
    ) : null;
  }
  return (
    <div className="w-full rounded-lg border border-dashed border-line-strong bg-canvas p-3">
      <p className="mb-2 text-xs font-medium text-ink-subtle">
        AI check · {viewer === 'teacher' ? 'only you see this until you send it' : message.aiCheckSentAt ? 'sent to the student' : 'not sent to the student'}
      </p>
      {(!check || check.state === 'checking') && <p className="text-sm text-ink-muted">The AI is checking this photo…</p>}
      {check?.state === 'failed' && <p className="text-sm text-ink-muted">{check.reason}</p>}
      {check?.state === 'done' && (
        <>
          <CheckedPhoto src={message.imageUrl} check={check} fixes="shown" />
          {viewer === 'teacher' &&
            (message.aiCheckSentAt ? (
              <p className="mt-2 text-sm font-medium text-success">Sent to the student.</p>
            ) : (
              <Button
                size="sm"
                className="mt-2"
                disabled={sending}
                onClick={async () => {
                  setSending(true);
                  await sendCheckToStudent(message.id);
                  router.refresh();
                }}
              >
                {sending ? 'Sending…' : 'Send to student'}
              </Button>
            ))}
        </>
      )}
    </div>
  );
}

function SendButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-disabled={pending}
      className="inline-flex h-9 items-center justify-center rounded-md bg-primary-600 px-4 text-sm font-medium text-white transition-[background-color,box-shadow] duration-200 ease-out hover:bg-primary-700 hover:shadow-sm active:bg-primary-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-60"
    >
      {pending ? 'Sending…' : 'Send'}
    </button>
  );
}

export function DoubtChat({
  batchId,
  studentId,
  currentUserId,
  messages,
  readOnly,
  allowAttachments = true,
  viewer,
}: {
  batchId: string;
  studentId: string;
  currentUserId: string;
  messages: DoubtMessageRow[];
  readOnly: boolean;
  allowAttachments?: boolean;
  viewer: Viewer;
}) {
  const [state, formAction] = useFormState(postDoubtMessage, undefined);
  const router = useRouter();
  const bottomRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // The teacher's "Draft reply with AI": fills the message box to read and edit before sending.
  const [drafting, setDrafting] = useState(false);
  const [draftError, setDraftError] = useState<string>();
  const draft = async () => {
    setDrafting(true);
    setDraftError(undefined);
    const r = await draftDoubtReply(batchId, studentId);
    setDrafting(false);
    if (r.text && inputRef.current) {
      inputRef.current.value = r.text;
      inputRef.current.focus();
    } else setDraftError(r.error);
  };

  useEffect(() => {
    if (state && !state.error) {
      router.refresh();
      formRef.current?.reset();
    }
  }, [state, router]);

  // Messages from WhatsApp (saved by the relay) and from the other side appear without a
  // reload: re-fetch every few seconds while the tab is visible, and at once on coming back
  // to it. A hidden tab doesn't poll.
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') router.refresh();
    };
    const interval = setInterval(refresh, 4000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [router]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  return (
    <div className="flex flex-col gap-4">
      {messages.length === 0 ? (
        <EmptyState icon={<ChatBubbleIcon className="h-8 w-8" />} title="No doubts yet" />
      ) : (
        <div className="flex max-h-96 flex-col gap-3 overflow-y-auto">
          {messages.map((message) => {
            const own = message.senderId === currentUserId;
            return (
              <div key={message.id} className={cn('flex items-end gap-2', own && 'flex-row-reverse')}>
                <Avatar name={message.senderName} className="mb-1" />
                <div className={cn('flex max-w-[75%] flex-col gap-1', own && 'items-end')}>
                  <span className="text-xs text-ink-subtle">
                    {message.senderName} · {new Date(message.createdAt).toLocaleString()}
                  </span>
                  <div
                    className={cn(
                      'rounded-lg px-3 py-2 text-sm leading-relaxed',
                      own ? 'rounded-br-sm bg-primary-600 text-white' : 'rounded-bl-sm border border-line bg-surface text-ink',
                    )}
                  >
                    {message.imageUrl && (
                      <a href={message.imageUrl} target="_blank" rel="noreferrer" className="mb-1 block">
                        <img
                          src={message.imageUrl}
                          alt="Doubt attachment"
                          className="max-h-48 rounded-md object-cover"
                        />
                      </a>
                    )}
                    {message.body && <p className="whitespace-pre-wrap">{message.body}</p>}
                  </div>
                  {message.imageUrl && message.senderId === message.studentId && <PhotoCheck message={message} viewer={viewer} />}
                </div>
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>
      )}

      {!readOnly && (
        <form ref={formRef} action={formAction} className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
          <input type="hidden" name="batchId" value={batchId} />
          <input type="hidden" name="studentId" value={studentId} />
          <input
            ref={inputRef}
            name="body"
            placeholder="Type a message…"
            className="h-9 min-w-[200px] flex-1 rounded-md border border-line-strong bg-surface px-3 text-sm transition-[border-color,box-shadow] duration-150 placeholder:text-ink-subtle hover:border-ink-subtle/60 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/25"
          />
          {allowAttachments && (
            <input
              type="file"
              name="image"
              accept="image/*"
              className="max-w-[10rem] text-xs text-ink-muted file:mr-2 file:h-9 file:rounded-md file:border-0 file:bg-surface-muted file:px-3 file:text-xs file:font-medium file:text-ink hover:file:bg-line"
            />
          )}
          {viewer === 'teacher' && messages.some((m) => m.senderId === studentId) && (
            <Button type="button" variant="secondary" size="sm" disabled={drafting} onClick={draft}>
              {drafting ? 'Drafting…' : 'Draft reply with AI'}
            </Button>
          )}
          <SendButton />
          {draftError && <p className="w-full text-xs text-danger">{draftError}</p>}
          {!allowAttachments && (
            <p className="w-full text-xs text-ink-subtle">
              To share a PDF or photo, upload it to Google Drive (&ldquo;Anyone with the link&rdquo;) and paste the link.
            </p>
          )}
          {state?.error && <p className="w-full text-sm font-medium text-danger">{state.error}</p>}
        </form>
      )}
    </div>
  );
}
