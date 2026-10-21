'use client';
// AI general classes: asking a doubt. Push-to-talk (tap to start, tap when done; the mic is never
// left on), turned into text on the tablet, shown in a bubble the child can fix or redo; or typed.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { listener, record, transcribe } from './speech';

type Rec = Awaited<ReturnType<typeof record>>;

export function DoubtPanel({ onAsk, onCancel }: { onAsk: (question: string) => void; onCancel: () => void }) {
  const status = useSyncExternalStore(listener.subscribe, () => listener.status, () => 'idle' as const);
  const progress = useSyncExternalStore(listener.subscribe, () => listener.progress, () => 0);
  const [rec, setRec] = useState<Rec | null>(null);
  const [working, setWorking] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const canTalk = typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';

  useEffect(() => {
    if (canTalk) listener.get(); // "Almo is getting ready": the speech model loads (cached after the first time)
  }, [canTalk]);

  const start = async () => {
    setError('');
    try {
      setRec(await record());
    } catch {
      setError('Almo can’t hear you: allow the microphone, or type your doubt below.');
    }
  };
  const stop = async () => {
    if (!rec) return;
    setRec(null);
    setWorking(true);
    const audio = await rec.stop();
    const heard = audio ? await transcribe(audio) : '';
    setWorking(false);
    if (heard) setText(heard);
    else setError('Almo didn’t catch that. Tap the mic and try again, or type it.');
  };

  return (
    <div className="flex flex-col gap-3 rounded-2xl border-2 border-blue-300 bg-blue-50 p-4">
      {canTalk && status !== 'ready' && status !== 'failed' ? (
        <div className="space-y-2" aria-live="polite">
          <p className="font-semibold text-blue-900">Almo is getting ready to listen…</p>
          <div className="h-3 w-full overflow-hidden rounded-full bg-blue-100">
            <div className="h-full bg-blue-500 transition-all" style={{ width: `${Math.round(progress)}%` }} />
          </div>
          <p className="text-sm text-blue-800">This happens once. You can type your doubt meanwhile.</p>
        </div>
      ) : canTalk && status === 'ready' ? (
        <button
          type="button"
          onClick={rec ? stop : start}
          disabled={working}
          className={`min-h-[72px] rounded-2xl text-2xl font-bold text-white ${rec ? 'animate-pulse bg-rose-600' : 'bg-blue-600'} disabled:opacity-60`}
        >
          {working ? 'Listening back…' : rec ? 'Done talking' : '🎤 Tap and say your doubt'}
        </button>
      ) : null}
      {error && <p className="text-rose-700">{error}</p>}
      <label className="text-sm font-medium text-slate-700" htmlFor="doubt-text">
        {text ? 'Almo heard (fix it if needed):' : 'Or type your doubt:'}
      </label>
      <textarea
        id="doubt-text"
        value={text}
        onChange={(e) => setText(e.target.value.slice(0, 300))}
        rows={2}
        className="w-full rounded-xl border-2 border-slate-300 p-3 text-lg"
        placeholder="e.g. Why do the parts have to be equal?"
      />
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => text.trim().length >= 2 && onAsk(text.trim())} disabled={text.trim().length < 2} className="min-h-[56px] flex-1 rounded-xl bg-blue-600 px-6 text-xl font-semibold text-white disabled:opacity-40">
          Ask Almo
        </button>
        {text && canTalk && status === 'ready' && (
          <button type="button" onClick={() => (setText(''), start())} className="min-h-[56px] rounded-xl border-2 border-slate-300 bg-white px-5 font-semibold">
            Retry
          </button>
        )}
        <button type="button" onClick={onCancel} className="min-h-[56px] rounded-xl border-2 border-slate-300 bg-white px-5 font-semibold">
          Never mind
        </button>
      </div>
      <p className="text-xs text-slate-500">Your voice stays on this tablet. Don’t share names, phone numbers or your school.</p>
    </div>
  );
}
