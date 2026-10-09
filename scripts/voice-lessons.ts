// Records the built-in home page lessons' voices once, into public/voice/<lesson>-<step>.m4a, so
// they play instantly and cost nothing per visitor. Rerun after changing a built-in lesson:
//   npx tsx --env-file=.env.local scripts/voice-lessons.ts
// Needs GEMINI_API_KEY and macOS's afconvert (WAV -> AAC, about a tenth of the size). The free
// tier allows 3 voice requests a minute, so it waits 21 s between lines and skips files already
// made (delete a file to record it again).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LESSONS, THINKING_LINE } from '../src/components/landing/lessons';
import { speak } from '../src/lib/tts';

const key = process.env.GEMINI_API_KEY;
if (!key) throw new Error('Set GEMINI_API_KEY (e.g. --env-file=.env.local)');
const tmp = mkdtempSync(join(tmpdir(), 'almaed-voice-'));
const lines = [
  ...LESSONS.flatMap((l) => l.steps.map((s, i) => ({ file: `${l.key}-${i}`, text: s.text, who: s.who }))),
  { file: 'thinking', text: THINKING_LINE, who: 'mentor' as const },
];

async function main() {
  for (const { file, text, who } of lines) {
    if (existsSync(`public/voice/${file}.m4a`)) continue;
    await new Promise((r) => setTimeout(r, 21_000));
    const wav = join(tmp, `${file}.wav`);
    writeFileSync(wav, await speak(text, who === 'mentor' ? 'mentor' : 'student', key!));
    execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', '64000', wav, `public/voice/${file}.m4a`]);
    console.log(`public/voice/${file}.m4a  ${who}: ${text}`);
  }
}

main();
