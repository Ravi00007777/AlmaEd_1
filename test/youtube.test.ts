import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createBoundBroadcast, madeForKids, youtubeClient, YouTubeError } from '../src/lib/youtube';

// A fake fetch: records each request, answers from `reply(url, init)`. Never reaches YouTube.
type Call = { url: string; method: string; body: unknown };
let calls: Call[];
let reply: (url: string, method: string) => { status?: number; json?: unknown };

beforeEach(() => {
  calls = [];
  process.env.YT_MADE_FOR_KIDS = 'true';
  reply = (url) => (url.includes('oauth2') ? { json: { access_token: 'at', expires_in: 3600 } } : { json: {} });
  globalThis.fetch = (async (input: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET';
    const raw = init.body;
    const body = raw instanceof URLSearchParams ? Object.fromEntries(raw) : typeof raw === 'string' ? JSON.parse(raw) : undefined;
    calls.push({ url: String(input), method, body });
    const r = reply(String(input), method);
    const status = r.status ?? 200;
    return new Response(status === 204 ? null : JSON.stringify(r.json ?? {}), { status });
  }) as typeof fetch;
});

const client = () => youtubeClient(async () => 'refresh', 'cid', 'secret');
const apiCalls = () => calls.filter((c) => !c.url.includes('oauth2'));

test('access token is refreshed once and cached', async () => {
  const yt = client();
  await yt.channelTitle();
  await yt.channelTitle();
  const tokenCalls = calls.filter((c) => c.url.includes('oauth2'));
  assert.equal(tokenCalls.length, 1);
  assert.deepEqual(tokenCalls[0]!.body, { client_id: 'cid', client_secret: 'secret', refresh_token: 'refresh', grant_type: 'refresh_token' });
});

test('not connected and a revoked token are clear errors', async () => {
  await assert.rejects(youtubeClient(async () => null, 'c', 's').channelTitle(), (e: YouTubeError) => e.reason === 'notConnected');
  reply = () => ({ status: 400, json: { error: 'invalid_grant' } });
  await assert.rejects(client().channelTitle(), (e: YouTubeError) => e.reason === 'invalid_grant' && /Reconnect/.test(e.message));
});

test('createBroadcast: unlisted, auto start/stop, kids flag from env, start clamped to the future', async () => {
  reply = (url) => (url.includes('oauth2') ? { json: { access_token: 'at' } } : { json: { id: 'vid1' } });
  const now = new Date('2026-10-18T10:00:00Z');
  const id = await client().createBroadcast({ title: 'AlmaED c1 2026-10-18', scheduledStartTime: new Date('2026-10-18T09:00:00Z'), now });
  assert.equal(id, 'vid1');
  const [c] = apiCalls();
  assert.equal(c!.method, 'POST');
  assert.match(c!.url, /\/liveBroadcasts\?part=snippet%2Cstatus%2CcontentDetails$/);
  assert.deepEqual(c!.body, {
    snippet: { title: 'AlmaED c1 2026-10-18', scheduledStartTime: '2026-10-18T10:01:00.000Z' },
    status: { privacyStatus: 'unlisted', selfDeclaredMadeForKids: true },
    contentDetails: { enableAutoStart: true, enableAutoStop: true, enableDvr: true, recordFromStart: true, enableEmbed: true, monitorStream: { enableMonitorStream: false } },
  });
});

test('YT_MADE_FOR_KIDS has no default', () => {
  assert.equal(madeForKids('false'), false);
  delete process.env.YT_MADE_FOR_KIDS;
  assert.throws(() => madeForKids(), /YT_MADE_FOR_KIDS/);
  assert.throws(() => madeForKids('yes'), /YT_MADE_FOR_KIDS/);
});

test('createStream is reusable and prefers the rtmps address', async () => {
  reply = (url) =>
    url.includes('oauth2')
      ? { json: { access_token: 'at' } }
      : { json: { id: 's1', cdn: { ingestionInfo: { streamName: 'key', ingestionAddress: 'rtmp://a', rtmpsIngestionAddress: 'rtmps://a' } } } };
  assert.deepEqual(await client().createStream('AlmaED stream t1'), { id: 's1', key: 'key', server: 'rtmps://a' });
  assert.deepEqual(apiCalls()[0]!.body, {
    snippet: { title: 'AlmaED stream t1' },
    cdn: { frameRate: 'variable', ingestionType: 'rtmp', resolution: 'variable' },
    contentDetails: { isReusable: true },
  });
});

test('bind and delete hit the right URLs', async () => {
  reply = (url, method) => (url.includes('oauth2') ? { json: { access_token: 'at' } } : method === 'DELETE' ? { status: 204 } : { json: {} });
  const yt = client();
  await yt.bindBroadcast('b1', 's1');
  await yt.deleteBroadcast('b1');
  const [bind, del] = apiCalls();
  assert.equal(bind!.method, 'POST');
  assert.match(bind!.url, /\/liveBroadcasts\/bind\?id=b1&part=id%2CcontentDetails&streamId=s1$/);
  assert.equal(del!.method, 'DELETE');
  assert.match(del!.url, /\/liveBroadcasts\?id=b1$/);
});

test('getVideoInfo asks in batches of 50 and leaves out deleted videos', async () => {
  reply = (url) => {
    if (url.includes('oauth2')) return { json: { access_token: 'at' } };
    const ids = new URL(url).searchParams.get('id')!.split(',');
    return { json: { items: ids.filter((i) => i !== 'v3').map((id) => ({ id, status: { privacyStatus: 'unlisted' }, liveStreamingDetails: { actualStartTime: 's' } })) } };
  };
  const ids = Array.from({ length: 120 }, (_, i) => `v${i}`);
  const info = await client().getVideoInfo(ids);
  assert.equal(apiCalls().length, 3);
  assert.equal(info.size, 119);
  assert.equal(info.has('v3'), false);
  assert.deepEqual(info.get('v0'), { privacyStatus: 'unlisted', actualStartTime: 's', actualEndTime: undefined });
});

test('quota errors are named, not swallowed', async () => {
  reply = (url) => (url.includes('oauth2') ? { json: { access_token: 'at' } } : { status: 403, json: { error: { errors: [{ reason: 'quotaExceeded' }] } } });
  await assert.rejects(client().channelTitle(), (e: YouTubeError) => e.reason === 'quotaExceeded' && /quota/.test(e.message));
});

test('createBoundBroadcast deletes the broadcast when bind fails, or YouTube made it public', async () => {
  const deleted: string[] = [];
  const fake = (bind: () => Promise<unknown>, privacy = 'unlisted') =>
    ({
      createBroadcast: async () => 'b1',
      bindBroadcast: bind,
      deleteBroadcast: async (id: string) => void deleted.push(id),
      getVideoInfo: async () => new Map([['b1', { privacyStatus: privacy }]]),
    }) as never;
  const opts = { title: 't', scheduledStartTime: new Date(), streamId: 's1' };

  await assert.rejects(createBoundBroadcast(fake(async () => Promise.reject(new Error('bind failed'))), opts), /bind failed/);
  assert.deepEqual(deleted, ['b1']);
  await assert.rejects(createBoundBroadcast(fake(async () => ({}), 'public'), opts), /public/);
  assert.deepEqual(deleted, ['b1', 'b1']);
  assert.equal(await createBoundBroadcast(fake(async () => ({})), opts), 'b1');
  assert.equal(deleted.length, 2);
});
