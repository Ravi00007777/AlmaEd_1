// AI general classes: the lesson as a state machine. Pure: the classroom component plays audio and
// draws the board for whatever state this gives it, and reports back with events.
//
//   IDLE → TEACHING (beat by beat) → CHECKING (a beat's practice question, coached with the hint
//   ladder on the server, until it is solved or its solution shown) → TEACHING … → FINISHED
//   TEACHING/CHECKING → raise hand → LISTENING → ANSWERING → RESUMING → back where it stopped:
//   the same beat, replayed from its start (or the same check).

export type Mode = 'IDLE' | 'TEACHING' | 'LISTENING' | 'ANSWERING' | 'RESUMING' | 'CHECKING' | 'FINISHED';

export type State = {
  mode: Mode;
  beat: number;
  sentence: number;
  // Where the lesson stopped when the hand went up.
  saved: { beat: number; sentence: number; mode: 'TEACHING' | 'CHECKING' } | null;
  question: string | null;
};

export type Event =
  | { type: 'START'; beat?: number }
  | { type: 'SENTENCE'; index: number }
  | { type: 'BEAT_END' }
  | { type: 'RAISE_HAND' }
  | { type: 'ASK'; question: string }
  | { type: 'CANCEL' }
  | { type: 'ANSWERED' }
  | { type: 'RESUMED' }
  | { type: 'CHECK_DONE' };

export const initial = (): State => ({ mode: 'IDLE', beat: 0, sentence: 0, saved: null, question: null });

export function step(state: State, event: Event, beats: { practice?: string }[]): State {
  const next = (from: State): State => (from.beat + 1 < beats.length ? { ...from, mode: 'TEACHING', beat: from.beat + 1, sentence: 0 } : { ...from, mode: 'FINISHED' });
  switch (event.type) {
    case 'START':
      return state.mode === 'IDLE' || state.mode === 'FINISHED' ? { ...initial(), mode: 'TEACHING', beat: Math.min(Math.max(event.beat ?? 0, 0), beats.length - 1) } : state;
    case 'SENTENCE':
      return state.mode === 'TEACHING' ? { ...state, sentence: event.index } : state;
    case 'BEAT_END':
      if (state.mode !== 'TEACHING') return state;
      return beats[state.beat]?.practice ? { ...state, mode: 'CHECKING' } : next(state);
    case 'RAISE_HAND':
      if (state.mode !== 'TEACHING' && state.mode !== 'CHECKING') return state;
      return { ...state, mode: 'LISTENING', saved: { beat: state.beat, sentence: state.sentence, mode: state.mode }, question: null };
    case 'ASK':
      return state.mode === 'LISTENING' && event.question.trim() ? { ...state, mode: 'ANSWERING', question: event.question.trim() } : state;
    case 'CANCEL':
    case 'ANSWERED':
      return state.mode === 'LISTENING' || state.mode === 'ANSWERING' ? { ...state, mode: 'RESUMING' } : state;
    case 'RESUMED': {
      if (state.mode !== 'RESUMING' || !state.saved) return state;
      // The beat is replayed from its start, so the child hears it whole again.
      return { ...state, mode: state.saved.mode, beat: state.saved.beat, sentence: 0, saved: null, question: null };
    }
    // The practice question is solved, or its solution was shown: on with the lesson.
    case 'CHECK_DONE':
      return state.mode === 'CHECKING' ? next(state) : state;
  }
}
