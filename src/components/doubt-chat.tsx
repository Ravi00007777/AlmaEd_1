'use client';

import { useEffect, useRef } from 'react';
import { useFormState, useFormStatus } from 'react-dom';
import { useRouter } from 'next/navigation';
import { postDoubtMessage } from '@/lib/doubt-actions';
import { Avatar } from '@/components/ui/avatar';
import { EmptyState } from '@/components/ui/empty-state';
import { cn } from '@/components/ui/cn';
import { ChatBubbleIcon } from '@/components/ui/icons';
import type { DoubtMessageRow } from '@/lib/doubts';

function SendButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-disabled={pending}
      className="inline-flex h-10 items-center justify-center rounded-md bg-primary-600 px-4 text-sm font-semibold text-white shadow-xs transition-[background-color,box-shadow] duration-200 ease-out hover:bg-primary-700 hover:shadow-sm active:bg-primary-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-60"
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
}: {
  batchId: string;
  studentId: string;
  currentUserId: string;
  messages: DoubtMessageRow[];
  readOnly: boolean;
  allowAttachments?: boolean;
}) {
  const [state, formAction] = useFormState(postDoubtMessage, undefined);
  const router = useRouter();
  const bottomRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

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
                      'rounded-2xl px-3.5 py-2 text-sm leading-relaxed shadow-xs',
                      own ? 'rounded-br-md bg-primary-600 text-white' : 'rounded-bl-md border border-line bg-surface text-ink',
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
            name="body"
            placeholder="Type a message…"
            className="h-10 min-w-[200px] flex-1 rounded-md border border-line-strong bg-surface px-3 text-sm shadow-xs transition-[border-color,box-shadow] duration-150 placeholder:text-ink-subtle hover:border-ink-subtle/60 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/25"
          />
          {allowAttachments && (
            <input
              type="file"
              name="image"
              accept="image/*"
              className="max-w-[10rem] text-xs text-ink-muted file:mr-2 file:h-9 file:rounded-md file:border-0 file:bg-primary-50 file:px-3 file:text-xs file:font-medium file:text-primary-700 hover:file:bg-primary-100"
            />
          )}
          <SendButton />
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
