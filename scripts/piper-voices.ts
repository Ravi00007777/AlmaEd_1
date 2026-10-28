// Records the student AI class's fixed lines in the teacher's Piper voice (src/lib/piper-voice.ts, the
// same voice /api/lesson/voice uses for live answers), into public/voice/<CLASS_VOICE>/<hash>.m4a (voiceFile with
// CLASS_VOICE): the NCERT Fractions lesson and its quiz hints, the praise, the "let me work it out"
// line, the doubt class's greetings, and the ready fraction answers (src/lib/fraction-doubts.json); and the
// same class in Hindi (into public/voice/<HINDI_VOICE>, Piper's Hindi voice) and Hinglish (kristin).
// Free and offline. Rerun after editing any of them; lines already recorded are skipped:
//   npx tsx scripts/piper-voices.ts
// WAV -> AAC (about a tenth of the size) with macOS's afconvert, or ffmpeg elsewhere (the GitHub
// Actions job, .github/workflows/class-voice.yml, which also fetches the voice model).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CLASS_VOICE, HINDI_VOICE, clipName, pipeVoice } from '../src/components/landing/lessons';
import { CLASS_LINES, LOCAL_LINES } from '../src/lib/class-lines';
import { speakPiper } from '../src/lib/piper-voice';

const tmp = mkdtempSync(join(tmpdir(), 'almaed-piper-'));
for (const v of [CLASS_VOICE, HINDI_VOICE]) mkdirSync(`public/voice/${v}`, { recursive: true });
const LINES = [...CLASS_LINES, ...LOCAL_LINES.map((l) => l.step)];

let made = 0;
for (const s of LINES) {
  const out = `public/voice/${pipeVoice(s.text)}/${clipName(s)}.m4a`;
  if (existsSync(out)) continue;
  const wav = join(tmp, 'line.wav');
  writeFileSync(wav, speakPiper(s.text));
  if (process.platform === 'darwin') execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', '48000', wav, out]);
  else execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-c:a', 'aac', '-b:a', '48k', out]);
  made++;
}
console.log(`${made} recorded, ${LINES.length - made} already there`);
