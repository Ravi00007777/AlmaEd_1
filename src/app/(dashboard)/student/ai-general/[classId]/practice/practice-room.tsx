'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { playClip, speakDevice, unlockAudio, type Playback } from '@/components/ai-classes/audio';
import { PracticePanel, practiceCall } from '@/components/ai-classes/practice-panel';
import { Whiteboard } from '@/components/ai-classes/whiteboard';
import { clipId } from '@/lib/ai-classes/lesson';
import type { PracticeView } from '@/lib/ai-classes/practice';
import { applyScene, emptyBoard, type Board, type Narration } from '@/lib/ai-classes/scene';

export function PracticeRoom({ lessonId, narration }: { lessonId: string; narration: Narration }) {
  const [view, setView] = useState<PracticeView | null>(null);
  const [remedial, setRemedial] = useState<string | null>(null);
  const [board, setBoard] = useState<Board>(emptyBoard);
  const [loading, setLoading] = useState(false);
  const playing = useRef<Playback | null>(null);

  // One clip at a time: a new one stops the last.
  const say = async (id: string) => {
    playing.current?.stop(200);
    const clip = narration.clips[id];
    const p = (clip && (await playClip(clip.src))) || speakDevice(clip?.text ?? '');
    playing.current = p;
    return p.done;
  };

  useEffect(() => () => playing.current?.stop(0), []);

  const next = async (struggledOn?: string) => {
    unlockAudio();
    setLoading(true);
    const r = await practiceCall({ action: 'next', lessonId, struggledOn });
    setLoading(false);
    if (!r) return;
    setBoard(emptyBoard);
    setView(r.view);
    setRemedial(r.remedialBeat ?? null);
    await say(clipId.line('practice'));
    await say(r.view.promptClip);
  };

  if (!view)
    return (
      <button onClick={() => next()} disabled={loading} className="min-h-[56px] w-full rounded-xl bg-blue-600 px-6 text-xl font-semibold text-white disabled:opacity-60">
        {loading ? 'Getting a question…' : 'Start practising'}
      </button>
    );

  return (
    <div className="flex flex-col gap-4">
      {remedial && (
        <Link href={`/student/ai-general/${lessonId}?from=${remedial}`} className="rounded-xl border-2 border-blue-300 bg-blue-50 px-4 py-3 font-semibold text-blue-800">
          This needs another look. Watch that part of the lesson again →
        </Link>
      )}
      <Whiteboard board={board} />
      <PracticePanel
        view={view}
        onView={setView}
        say={say}
        onScene={(scene) => setBoard((b) => scene.reduce(applyScene, b))}
        onDone={(v) => next(v.revealed ? v.conceptId : undefined)}
      />
    </div>
  );
}
