// Joins a Google Meet and streams the call's screen and sound to YouTube with ffmpeg (RTMP_URL),
// saving nothing to disk. Two ways to run:
// - On the AlmaEd Oracle server (agent.mjs): PROFILE_DIR is a copy of the recorder Gmail's signed-in
//   profile, so it joins as the meeting's host and admits everyone who asks to join.
// - Without PROFILE_DIR (GitHub test workflow): a guest named GUEST_NAME the host admits.
// Runs under Xvfb (DISPLAY) with PulseAudio; SINK is this class's own sound sink.
//
// Logs may be public: never print the Meet link, the stream URL or cookies.
// Env: MEET_URL, MINUTES (how long to stay at most, max 330), RTMP_URL, START_AT and ENDS_AT
// (ISO times: join a few minutes before the start; leave once alone after the end), PROFILE_DIR,
// SINK (default "rec"), CHROME_CHANNEL ("chrome" to use Google Chrome), GUEST_NAME.
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const MEET_URL = process.env.MEET_URL ?? '';
const MINUTES = Math.min(330, Number(process.env.MINUTES || 5));
const RTMP_URL = process.env.RTMP_URL ?? '';
if (!/^https:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}/.test(MEET_URL)) throw new Error('MEET_URL is not a Google Meet link.');
const GUEST_NAME = process.env.GUEST_NAME || 'AlmaEd class recording';
const SINK = process.env.SINK || 'rec';
const START_AT = process.env.START_AT ? new Date(process.env.START_AT).getTime() : 0;
const ENDS_AT = process.env.ENDS_AT ? new Date(process.env.ENDS_AT).getTime() : 0;

const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const options = {
  channel: process.env.CHROME_CHANNEL || undefined,
  headless: false, // a real window on the virtual screen: Meet treats headless Chrome as a bot
  ignoreDefaultArgs: ['--enable-automation'],
  args: [
    '--disable-blink-features=AutomationControlled',
    // No camera or microphone at all (Chrome's fake devices would also replace the tab capture with
    // a test pattern, and a real one must never be used): the recorder only watches and listens.
    '--deny-permission-prompts',
    '--start-fullscreen',
    '--window-size=1280,720',
    '--autoplay-policy=no-user-gesture-required',
    '--auto-accept-this-tab-capture', // share this tab without the picker
  ],
  // The browser's sound goes to this class's own sink, which ffmpeg records.
  env: { ...process.env, PULSE_SINK: SINK },
};
const contextOptions = { viewport: null, permissions: ['notifications'] };
const context = process.env.PROFILE_DIR
  ? await chromium.launchPersistentContext(process.env.PROFILE_DIR, { ...options, ...contextOptions })
  : await (await chromium.launch(options)).newContext(contextOptions);
const page = await context.newPage();

// The first visible button whose text or label matches.
async function clickIf(pattern) {
  const button = page.getByRole('button', { name: pattern }).first();
  if (await button.isVisible().catch(() => false)) {
    await button.click().catch(() => {});
    return true;
  }
  return false;
}

let ffmpeg;
async function finish(code) {
  log('leaving');
  await page.locator('[aria-label*="leave call" i]').first().click({ timeout: 3000 }).catch(() => {});
  if (ffmpeg) {
    await page.evaluate(() => window.__almaedRecorder?.stop()).catch(() => {});
    await sleep(1500);
    ffmpeg.stdin?.end();
    ffmpeg.kill('SIGINT'); // lets ffmpeg close the stream cleanly, so YouTube ends the broadcast
    await sleep(5000);
  }
  await context.close().catch(() => {});
  await context.browser()?.close().catch(() => {});
  process.exit(code);
}

// Join a few minutes before the class, not earlier.
if (START_AT && START_AT - 3 * 60e3 > Date.now()) {
  log('waiting for the class');
  await sleep(START_AT - 3 * 60e3 - Date.now());
}

try {
  await page.goto(MEET_URL, { waitUntil: 'domcontentloaded' });
  // Meet can take half a minute to show its join screen on a cold start.
  await page
    .getByRole('button', { name: /^(join now|join|ask to join)$/i })
    .first()
    .waitFor({ timeout: 60_000 })
    .catch(() => {});
  await sleep(2000);

  // What the recorder sees, without the link: the site, the tab title, and which join controls show.
  const seen = async (re) => page.getByText(re).first().isVisible().catch(() => false);
  log(`page: ${new URL(page.url()).hostname}`); // never the title: it holds the meeting code
  log(`seen: ready-to-join=${await seen(/ready to join/i)} join-now=${await seen(/join now/i)} ask-to-join=${await seen(/ask to join/i)} your-name=${await seen(/what.s your name/i)} sign-in-button=${await page.getByRole('link', { name: /^sign in$/i }).first().isVisible().catch(() => false)}`);

  // As a guest, Meet asks for a name first.
  const nameBox = page.getByRole('textbox', { name: /your name/i }).first();
  if (await nameBox.isVisible().catch(() => false)) await nameBox.fill(GUEST_NAME);

  // Microphone and camera off before joining (Meet's own shortcuts as a fallback).
  if (!(await clickIf(/turn off microphone/i))) await page.keyboard.press('Control+d');
  if (!(await clickIf(/turn off camera/i))) await page.keyboard.press('Control+e');
  await sleep(1000);

  // With no camera or microphone, Meet first asks whether to continue without them.
  if (await clickIf(/continue without (microphone|camera)/i)) await sleep(1500);
  const joined = (await clickIf(/^join now$/i)) || (await clickIf(/^join$/i));
  const asked = !joined && (await clickIf(/ask to join/i));
  log(joined ? 'joining' : asked ? 'asked to join, waiting for the host to admit' : 'FAILED: no join button found');
  if (!joined && !asked) await finish(4);

  // In the call: the leave button shows (Meet's label varies, so match it loosely), or the
  // waiting screen is gone and the call's controls (mic, camera, people) are showing.
  const leaveButton = page.locator('[aria-label*="leave call" i], [data-tooltip*="leave call" i]').first();
  const waiting = () => seen(/asking to be let in|ask to join|someone will let you in/i);
  const inCall = async () =>
    (await leaveButton.isVisible().catch(() => false)) ||
    (!(await waiting()) && (await page.locator('[aria-label*="microphone" i]').count()) > 0 && (await page.locator('[aria-label*="people" i], [aria-label*="participants" i]').count()) > 0);
  const admitBy = Date.now() + 15 * 60e3;
  const reported = new Set();
  while (!(await inCall())) {
    // Only Meet's own refusal messages (looser words also appear on the normal waiting screen).
    const refused = (await seen(/denied your request/i)) ? 'denied' : (await seen(/you can.t join this (video )?call/i)) ? 'cant-join' : (await seen(/you.ve been removed/i)) ? 'removed' : '';
    if (Date.now() > admitBy || refused === 'denied' || refused === 'removed') {
      log(`FAILED: never got into the call (${refused || 'not admitted within 15 minutes'})`);
      await finish(5);
    }
    // Say once what Meet shows, then keep waiting: re-asking would cancel the request on the host's side.
    if (refused && !reported.has(refused)) {
      reported.add(refused);
      log(`Meet shows: ${refused}, still waiting`);
    }
    await sleep(3000);
  }
  log('in the call');

  // OUTPUT_FILE (tests only) instead of YouTube.
  const target = RTMP_URL ? ['-f', 'flv', RTMP_URL] : process.env.OUTPUT_FILE ? ['-y', process.env.OUTPUT_FILE] : null;
  if (target) {
    const encode = ['-c:v', 'libx264', '-preset', 'veryfast', '-b:v', '2500k', '-maxrate', '2500k', '-bufsize', '5000k',
      '-pix_fmt', 'yuv420p', '-r', '30', '-g', '60', '-c:a', 'aac', '-b:a', '128k', '-ar', '44100'];
    const tab = (process.env.CAPTURE || 'tab') === 'tab';
    const input = tab
      // The Meet tab's own picture and sound, recorded by Chrome and piped in (works on any OS).
      ? ['-fflags', '+genpts', '-f', 'webm', '-i', 'pipe:0']
      // Linux only: the virtual screen and this class's sound sink.
      : ['-f', 'x11grab', '-video_size', '1280x720', '-framerate', '30', '-i', process.env.DISPLAY || ':99', '-f', 'pulse', '-i', `${SINK}.monitor`];
    ffmpeg = spawn(process.env.FFMPEG || 'ffmpeg', ['-loglevel', 'error', ...input, ...encode, ...target], { stdio: [tab ? 'pipe' : 'ignore', 'ignore', 'pipe'] });
    // ffmpeg errors can contain the URL (and so the key): print only that it failed.
    ffmpeg.stderr.on('data', () => {});
    ffmpeg.stdin?.on('error', () => {});
    ffmpeg.on('exit', (code) => log(`stream stopped (ffmpeg exit ${code})`));
    if (tab) {
      await page.exposeFunction('__almaedChunk', (b64) => ffmpeg.stdin.writable && ffmpeg.stdin.write(Buffer.from(b64, 'base64')));
      // Chrome only shares a tab after a real click, so the capture starts from a button Playwright clicks.
      await page.evaluate(() => {
        const b = document.createElement('button');
        b.id = '__almaed_capture';
        b.textContent = 'rec';
        b.style.cssText = 'position:fixed;left:0;top:0;width:4px;height:4px;opacity:0.01;z-index:2147483647';
        b.onclick = async () => {
          const stream = await navigator.mediaDevices.getDisplayMedia({
            video: { width: 1280, height: 720, frameRate: 30 },
            audio: true,
            preferCurrentTab: true,
            selfBrowserSurface: 'include',
          });
          const rec = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp8,opus', videoBitsPerSecond: 3_000_000 });
          rec.ondataavailable = async (e) => {
            const bytes = new Uint8Array(await e.data.arrayBuffer());
            let text = '';
            for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
            window.__almaedChunk(btoa(text));
          };
          rec.start(1000);
          window.__almaedRecorder = rec;
          b.remove();
        };
        document.body.append(b);
      });
      await page.click('#__almaed_capture', { force: true });
      await sleep(3000);
      const ok = await page.evaluate(() => window.__almaedRecorder?.state === 'recording');
      log(ok ? 'recording the Meet tab' : 'FAILED: could not record the Meet tab');
      if (!ok) await finish(6);
    }
    log(RTMP_URL ? 'streaming to YouTube' : 'recording to the test file');
  }

  const until = Date.now() + MINUTES * 60e3;
  let admitted = 0;
  while (Date.now() < until) {
    // People asking to join: Meet shows "Admit" (one) or "View all" then "Admit all" (several).
    if (await clickIf(/^admit( all)?$/i)) {
      admitted++;
      log(`admitted someone (${admitted})`);
      await clickIf(/^admit all$/i); // confirm dialog when admitting several
    } else if (await clickIf(/^view all$/i)) {
      await sleep(1000);
      if (await clickIf(/^admit all$/i)) log('admitted everyone waiting');
    }
    if (!(await inCall())) {
      log('the call ended or the recorder was removed');
      break;
    }
    // After the class's end, leave once everyone else has gone. Meet puts the number of people in
    // the People button's label; ponytail: unknown count = keep recording until MINUTES runs out.
    if (ENDS_AT && Date.now() > ENDS_AT) {
      const label = (await page.locator('[aria-label*="people" i], [aria-label*="everyone" i]').first().getAttribute('aria-label').catch(() => '')) || '';
      const people = Number(label.match(/\d+/)?.[0] ?? 0);
      if (people === 1) {
        log('class over and everyone left');
        break;
      }
    }
    await sleep(5000);
  }
  await finish(0);
} catch (err) {
  log('FAILED:', err instanceof Error ? err.message.split('\n')[0].replace(/https?:\/\/\S+/g, '<url>') : 'error');
  await finish(1);
}
