// Records the built-in home page lessons' voices once, into public/voice/<hash>.m4a (voiceFile in
// lessons.ts: named after the line's speaker and words, so an edited line gets a new clip), so
// they play instantly and cost nothing per visitor. Rerun after changing a built-in lesson:
//   npx tsx --env-file=.env.local scripts/voice-lessons.ts
// Needs GEMINI_API_KEY and macOS's afconvert (WAV -> AAC, about a tenth of the size). The free
// tier allows 3 voice requests a minute, so it waits 21 s between lines and skips files already
// made (delete a file to record it again).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LESSONS, voiceFile } from '../src/components/landing/lessons';
import { speak } from '../src/lib/tts';

const key = process.env.GEMINI_API_KEY;
if (!key) throw new Error('Set GEMINI_API_KEY (e.g. --env-file=.env.local)');
const tmp = mkdtempSync(join(tmpdir(), 'almaed-voice-'));
// VOICE_LESSONS=biology,physics records just those lessons, and VOICE_REDO=physics-0 (lesson-step) records that
// line again even though it exists: so each lesson can stay in one GEMINI_TTS_MODEL.
const only = process.env.VOICE_LESSONS?.split(',').map((k) => k.trim());
const redo = new Set(process.env.VOICE_REDO?.split(',').map((f) => f.trim()));
const lines = LESSONS.filter((l) => !only || only.includes(l.key)).flatMap((l) =>
  l.steps.map((s, i) => ({ file: voiceFile(s).replace('/voice/', '').replace('.m4a', ''), line: `${l.key}-${i}`, text: s.text, who: s.who })),
);

async function main() {
  for (const { file, line, text, who } of lines) {
    if (existsSync(`public/voice/${file}.m4a`) && !redo.has(line)) continue;
    await new Promise((r) => setTimeout(r, 21_000));
    const wav = join(tmp, `${file}.wav`);
    writeFileSync(wav, await speak(text, who === 'mentor' ? 'mentor' : 'student', key!));
    execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', '64000', wav, `public/voice/${file}.m4a`]);
    redo.delete(line); // once
    console.log(`public/voice/${file}.m4a  ${line} ${who}: ${text}`);
  }
}

main();
