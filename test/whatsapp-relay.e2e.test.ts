// End-to-end check of the relay against a real database and a stubbed gowa:
// a WhatsApp message goes in, the right person gets it, and the doubt thread
// records it. Skipped unless TEST_DATABASE_URL points at a THROWAWAY Postgres
// — it writes and wipes data, so never point it at production.
//
//   createdb relaytest
//   npx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script | psql relaytest
//   TEST_DATABASE_URL=postgresql://localhost:5432/relaytest npm test
import test from 'node:test';
import assert from 'node:assert/strict';

const dbUrl = process.env.TEST_DATABASE_URL;

process.env.DATABASE_URL = dbUrl ?? 'postgresql://localhost:5432/unused';
process.env.GOWA_BASE_URL = 'http://gowa.test';
process.env.GOWA_BASIC_AUTH = 'u:p';
process.env.WHATSAPP_WEBHOOK_SECRET = 'testsecret';
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-key';

const TEACHER_WA = '911111111111@s.whatsapp.net';
const DIYA_PARENT = '918765432109@s.whatsapp.net';
const ROHAN_PARENT = '917777777777@s.whatsapp.net';

type Sent = { url: string; device?: string; body: Record<string, unknown> };
const sent: Sent[] = [];

// Stub gowa: two paired devices, and every send succeeds with a new id.
global.fetch = (async (url: string | URL, opts: RequestInit = {}) => {
  const href = String(url);
  if (href.endsWith('/devices')) {
    return Response.json({
      code: 'SUCCESS',
      results: [
        { id: 'teacher', jid: TEACHER_WA },
        { id: 'student', jid: '912222222222@s.whatsapp.net' },
      ],
    });
  }
  sent.push({
    url: href,
    device: (opts.headers as Record<string, string>)?.['X-Device-Id'],
    body: JSON.parse(String(opts.body)),
  });
  return Response.json({ code: 'SUCCESS', results: { message_id: `out${sent.length}` } });
}) as typeof fetch;

test('relay: tags, replies and the doubt thread', { skip: dbUrl ? false : 'set TEST_DATABASE_URL' }, async (t) => {
  const { prisma } = await import('../src/lib/prisma');
  const { handleMessage } = await import('../src/lib/whatsapp/relay');

  await prisma.$executeRawUnsafe(
    'TRUNCATE "DoubtMessage", "Resource", "Class", "BatchStudent", "Batch", "User" CASCADE',
  );
  await prisma.user.create({
    data: { id: 'teacher1', role: 'TEACHER', name: 'Asha', email: 'asha@test', waJid: TEACHER_WA },
  });
  await prisma.user.createMany({
    data: [
      { id: 'diya', role: 'STUDENT', name: 'Diya', email: 'd@test', waJid: DIYA_PARENT },
      { id: 'rohan', role: 'STUDENT', name: 'Rohan', email: 'r@test', waJid: ROHAN_PARENT },
    ],
  });
  await prisma.batch.create({
    data: {
      id: 'batch1',
      name: 'Math 8',
      tag: 'math8',
      teacherId: 'teacher1',
      meetLink: 'https://meet.example/abc',
      students: {
        create: [
          { id: 'm-diya', studentId: 'diya', tag: 'diya' },
          { id: 'm-rohan', studentId: 'rohan', tag: 'rohan' },
        ],
      },
    },
  });

  const relay = (from: string, payload: Record<string, unknown>) =>
    handleMessage(from === TEACHER_WA ? TEACHER_WA : '912222222222@s.whatsapp.net', { from, ...payload });

  await t.test('two students, no tag: asked, nothing relayed', async () => {
    sent.length = 0;
    assert.equal(await relay(TEACHER_WA, { id: 'w1', body: 'homework done?' }), 'ask');
    assert.equal(sent.length, 1);
    assert.equal(sent[0]!.body.phone, TEACHER_WA);
    assert.match(String(sent[0]!.body.message), /^Which student\?/);
  });

  await t.test('#tag reaches that parent, contact details stripped, thread recorded', async () => {
    sent.length = 0;
    assert.equal(await relay(TEACHER_WA, { id: 'w2', body: '#diya call me on 98765 43210' }), 'relayed');
    assert.equal(sent.length, 1);
    assert.deepEqual(
      [sent[0]!.device, sent[0]!.body.phone, sent[0]!.body.message],
      ['student', DIYA_PARENT, 'Teacher Asha (for Diya):\ncall me on [number removed]'],
    );
    const row = await prisma.doubtMessage.findUnique({ where: { waInId: 'w2' } });
    assert.equal(row?.studentId, 'diya');
    assert.equal(row?.body, 'call me on [number removed]');
  });

  await t.test('parent swipe-reply comes back to the teacher', async () => {
    sent.length = 0;
    const relayed = await prisma.doubtMessage.findUnique({ where: { waInId: 'w2' } });
    assert.equal(await relay(DIYA_PARENT, { id: 'w3', body: 'yes done', replied_to_id: relayed!.waOutId }), 'relayed');
    assert.deepEqual(
      [sent[0]!.device, sent[0]!.body.phone, sent[0]!.body.message],
      ['teacher', TEACHER_WA, 'Student Diya (#diya):\nyes done'],
    );
  });

  await t.test('#batchtag reaches every parent, one thread each', async () => {
    sent.length = 0;
    assert.equal(await relay(TEACHER_WA, { id: 'w4', body: '#math8 test on Sunday' }), 'relayed');
    assert.deepEqual(sent.map((s) => s.body.phone).sort(), [DIYA_PARENT, ROHAN_PARENT].sort());
    assert.equal(await prisma.doubtMessage.count({ where: { body: 'test on Sunday' } }), 2);
  });

  await t.test('a repeat delivery of the same message changes nothing', async () => {
    sent.length = 0;
    assert.equal(await relay(TEACHER_WA, { id: 'w2', body: '#diya call me on 98765 43210' }), 'already handled');
    assert.equal(sent.length, 0);
  });

  await t.test('unknown number is ignored, not answered', async () => {
    sent.length = 0;
    assert.equal(await relay('915555555555@s.whatsapp.net', { id: 'w5', body: 'hi' }), 'unknown sender');
    assert.equal(sent.length, 0);
  });

  await prisma.$disconnect();
});
