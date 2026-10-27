// Records every line in the current Gemini voices (src/lib/tts.ts): Almo's home page lines first, in
// his student voice (public/voice/almo, almo-clips.json), then every teacher line, the student AI
// class's (src/lib/class-lines.ts) and the home page's, in the teacher's voice (public/voice/teacher,
// teacher-clips.json). A listed line plays instead of the older recording (Piper "joe", or the home
// page's first Gemini voices). Lines already recorded are skipped, so it can be stopped and run again:
//   npx tsx --env-file=.env.local scripts/teacher-voices.ts
// After changing a voice, empty its list (teacher-clips.json or almo-clips.json), then rerun.
// ONLY=class records just the student AI class's lines (what the GitHub Actions job does,
// .github/workflows/teacher-voice.yml).
// Needs GEMINI_API_KEY with billing on (the free tier allows about 10 lines a day: it stops when the
// day's quota is gone) and macOS's afconvert, or ffmpeg elsewhere (WAV -> AAC).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CLASS_PRAISE, DOUBT_CLASS, DOUBT_SORRY, LESSONS, OPENERS, PRAISE, STILL_THINKING, THINKING, clipName, type Step } from '../src/components/landing/lessons';
import { CLASS_LINES, LOCAL_LINES } from '../src/lib/class-lines';
import { MENTOR_STYLE_IN, speak, speakPrompted } from '../src/lib/tts';
import { pauses } from '../src/lib/pauses';

const MAX_PAUSE = 1.2; // seconds of silence allowed inside a line
const MAX_TAIL = 1.5; // and after it

const key = process.env.GEMINI_API_KEY;
if (!key) throw new Error('Set GEMINI_API_KEY (e.g. --env-file=.env.local)');
const tmp = mkdtempSync(join(tmpdir(), 'almaed-gemini-'));
const GROUPS = { student: 'almo', mentor: 'teacher' } as const;
const list = (who: Step['who']) => `src/components/landing/${GROUPS[who]}-clips.json`;
const done = { mentor: new Set<string>(JSON.parse(readFileSync(list('mentor'), 'utf8'))), student: new Set<string>(JSON.parse(readFileSync(list('student'), 'utf8'))) };
for (const folder of Object.values(GROUPS)) mkdirSync(`public/voice/${folder}`, { recursive: true });
const mentor = (text: string): Step => ({ who: 'mentor', text });
const HOME_LINES = [
  ...LESSONS.flatMap((l) => l.steps.flatMap((s) => [s, ...(s.quiz ? [mentor(s.quiz.hint)] : [])])),
  ...PRAISE.map(mentor),
  ...DOUBT_CLASS.steps,
].filter((s) => s.who === 'mentor');
const ALMO_LINES = LESSONS.flatMap((l) => l.steps).filter((s) => s.who === 'student');
// The AI class lines heard most come first (each doubt's opener, the thinking and praise lines), so on
// the free key's ~10 lines a day they are the first to sound right.
const OFTEN = [...OPENERS, THINKING, STILL_THINKING, ...CLASS_PRAISE, ...Object.values(DOUBT_SORRY)].map(mentor);
// The Hindi and Hinglish class comes after the English (its lines are new); each gets its language's style.
const LOCAL = LOCAL_LINES.map((l) => l.step);
const styleOf = new Map(LOCAL_LINES.map((l) => [clipName(l.step), MENTOR_STYLE_IN[l.lang]]));
const LINES = process.env.ONLY === 'class' ? [...OFTEN, ...CLASS_LINES, ...LOCAL] : [...ALMO_LINES, ...OFTEN, ...CLASS_LINES, ...LOCAL, ...HOME_LINES];
const path = (s: Step) => `public/voice/${GROUPS[s.who]}/${clipName(s)}.m4a`;
const todo = [...new Map(LINES.map((s) => [clipName(s), s])).values()].filter((s) => !(done[s.who].has(clipName(s)) && existsSync(path(s))));
console.log(`${todo.length} to record`);

const save = (who: Step['who']) => writeFileSync(list(who), `${JSON.stringify([...done[who]].sort(), null, 2)}\n`);
let stop = false;

// Every Gemini voice model has its own free daily allowance (~10 lines, 3 a minute), so they take turns
// and a used-up (or unusable) one drops out: several times the lines a day on the free key, all in the
// same voice and style. GEMINI_TTS_MODELS (comma-separated) replaces the list.
const MODELS = (process.env.GEMINI_TTS_MODELS || 'gemini-3.8-flash-tts,gemini-3.8-flash-lite-tts,gemini-3.1-flash-tts-preview,gemini-2.5-flash-preview-tts,gemini-2.5-pro-preview-tts')
  .split(',')
  .map((m) => m.trim())
  .filter(Boolean);
const usable = new Set(MODELS);
// Models that don't take a speaking-style note get the style as an instruction instead (speakPrompted).
const prompted = new Set<string>();
let turn = 0;
const nextModel = () => [...usable][turn++ % Math.max(usable.size, 1)];
// Refusals in a row per model: Google's "used up for today" doesn't always say so where it is seen,
// so a model refused 4 times running (a few minutes apart) is taken as used up.
const refusals = new Map<string, number>();
// Stops starting lines after 40 minutes, so the job ends in time to save what it recorded.
const until = Date.now() + 40 * 60_000;
const drop = (model: string, why: string) => {
  if (!usable.delete(model)) return;
  console.log(`${model}: ${why}; ${usable.size} model(s) left`);
  if (!usable.size) {
    stop = true;
    console.log('Every voice model is used up for today: the next run carries on, or turn on billing.');
  }
};

async function record(s: Step) {
  const name = clipName(s);
  for (let attempt = 0; attempt < 8 && !stop; attempt++) {
    if (Date.now() > until) {
      stop = true;
      console.log('40 minutes: saving what is recorded; the next run carries on.');
      return;
    }
    const model = nextModel();
    if (!model) return;
    try {
      const wav = join(tmp, `${name}.wav`);
      const style = styleOf.get(name);
      const audio = prompted.has(model) ? await speakPrompted(s.text, s.who, key!, model, 30_000, style) : await speak(s.text, s.who, key!, 30_000, model, style);
      // A long wait mid-line (the explorer style "waiting" for the child) sounds like the voice broke.
      const gap = pauses(audio);
      if (gap.inside > MAX_PAUSE || gap.after > MAX_TAIL) throw new Error(`long silence (${gap.inside.toFixed(1)} s inside, ${gap.after.toFixed(1)} s after): recording again`);
      writeFileSync(wav, audio);
      if (process.platform === 'darwin') execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', '64000', wav, path(s)]);
      else execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-c:a', 'aac', '-b:a', '64k', path(s)]);
      done[s.who].add(name);
      save(s.who);
      console.log(`${s.who} ${name} (${model})  ${s.text}`);
      refusals.set(model, 0);
      return;
    } catch (err) {
      const msg = String(err);
      // This model's day is used up (or it has no free allowance): the others carry on.
      if (/429/.test(msg) && (/per ?day/i.test(msg) || /limit: ?0\b/.test(msg))) {
        drop(model, 'used up for today');
        continue;
      }
      if (/429/.test(msg)) {
        const n = (refusals.get(model) ?? 0) + 1;
        refusals.set(model, n);
        if (n >= 4) {
          drop(model, 'refused 4 times running, taken as used up for today');
          continue;
        }
      }
      // No speaking-style notes on this model: from now on it gets the style as an instruction.
      // (A request sent before the switch can still come back with this: it just tries again.)
      if (/HTTP 400/.test(msg) && /(annotations|metadata) (are|is) not supported/i.test(msg)) {
        if (!prompted.has(model)) console.log(`${model}: no style notes, so the style goes in as an instruction`);
        prompted.add(model);
        continue;
      }
      // A model that can't do this (not found, not allowed, no such voice): leave it out.
      if (/HTTP (400|403|404)/.test(msg)) {
        drop(model, `can't be used (${msg.slice(0, 90)})`);
        continue;
      }
      // A busy minute (3 a minute each) or a glitch: the next model takes a turn after a short wait.
      console.warn(`retry ${name} (${model}): ${msg.slice(0, 120)}`);
      await new Promise((r) => setTimeout(r, 10_000));
    }
  }
}

// A few at a time (a paid key allows many a minute; each line takes 5-10 s to make).
async function main() {
  const queue = [...todo];
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (queue.length && !stop) {
        await record(queue.shift()!);
      }
    }),
  );
  const count = (who: Step['who']) => `${done[who].size} of ${new Set(LINES.filter((s) => s.who === who).map(clipName)).size}`;
  console.log(`Almo: ${count('student')} lines; teacher: ${count('mentor')} lines in the current voices`);
}

main();
