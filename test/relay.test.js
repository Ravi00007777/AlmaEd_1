// Runs without gowa and without a database: global fetch is mocked and the AlmaEd directory
// is replaced with an in-memory stand-in, so the suite stays offline.
Object.assign(process.env, {
  DATABASE_URL: 'postgresql://unused:unused@localhost:5432/unused',
  GOWA_BASE_URL: 'http://gowa.test', GOWA_BASIC_AUTH: 'u:p',
  TEACHER_DEVICE_ID: 'teacher', STUDENT_DEVICE_ID: 'student', WEBHOOK_SECRET: 's3cret',
  ADMIN_WA_JID: '910000000000@s.whatsapp.net', ADMIN_TOKEN: 't',
});

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { redact, mentionsPayment, assertSafeOutbound, toJid } = require('../src/redact');

// Stub the directory before relay.js is loaded. relay.js calls people.x() rather than
// destructuring, so replacing the exports here is enough.
const people = require('../src/people');
const T = '919876543210@s.whatsapp.net'; // teacher Asha
const R = '913333333333@s.whatsapp.net'; // teacher Ravi
const S = '918765432109@s.whatsapp.net'; // Diya's and Kabir's parent
const S2 = '917777777777@s.whatsapp.net'; // Rohan's parent

let pairs = [];
let logged = [];
let doubts = [];
const user = (j) => String(j).split('@')[0].split(':')[0];
Object.assign(people, {
  studentsOfTeacher: async (jid) => pairs.filter((p) => user(p.teacher_jid) === user(jid)),
  childrenOfParent: async (jid) => pairs.filter((p) => user(p.student_jid) === user(jid)),
  findTeacher: async (jids) => {
    const hit = pairs.find((p) => jids.some((j) => j && user(p.teacher_jid) === user(j)));
    return hit && { id: hit.teacher_id, name: hit.teacher, wa_jid: hit.teacher_jid };
  },
  findParent: async (jids) => {
    const hit = pairs.find((p) => jids.some((j) => j && user(p.student_jid) === user(j)));
    return hit && { id: hit.student_id, name: hit.student, wa_jid: hit.student_jid };
  },
  log: async (row) => { logged.push(row); },
  saveDoubt: async (row) => { doubts.push(row); },
  pairOfMessage: async (id) => {
    const row = logged.find((l) => l.waMessageId === id || l.outMessageId === id);
    return row && { teacher_id: row.teacherId, student_id: row.studentId };
  },
  seen: async (id) => logged.some((l) => l.waMessageId === id),
  refresh: () => {},
});

// Group membership comes from WaConversation; stubbed like the directory.
const groups = require('../src/groups');
const TEACHER_GROUP = '120363000000000001@g.us';
const STUDENT_GROUP = '120363000000000002@g.us';
groups.sideOfGroup = async (jid) => ({ teacherId: 't1', studentId: 's1', isTeacher: jid === TEACHER_GROUP });
people.pairOf = async (t, st) => pairs.find((x) => x.teacher_id === t && x.student_id === st);

// The relay number's own ids, as a mention of it appears in group text: phone and LID.
require('../src/gowa').ownIds = async () => ['912222222222', '112451588780049'];

const { relay, verifySignature, handleWebhook } = require('../src/relay');

const sent = [];
global.fetch = async (url, opts = {}) => {
  if (url.endsWith('/devices')) {
    return Response.json({ code: 'SUCCESS', results: { data: [
      { id: 'teacher', jid: '911111111111@s.whatsapp.net' }, { id: 'student', jid: '912222222222@s.whatsapp.net' }], pagination: { total: 2 } } });
  }
  if (url.includes('/group/participants?')) {
    return Response.json({ code: 'SUCCESS', results: { group_id: 'g@g.us', name: 'g', pagination: { total: 2 }, data: [
      { jid: '913333333333@s.whatsapp.net', lid: '7@lid' }, { jid: '', lid: '8@lid' }] } });
  }
  if (url.includes('/statics/media/')) return new Response('PDFDATA');
  const body = opts.body instanceof FormData ? Object.fromEntries(opts.body) : JSON.parse(opts.body);
  sent.push({ url, device: opts.headers['X-Device-Id'], body });
  return Response.json({ code: 'SUCCESS', results: { message_id: `out${sent.length}` } });
};

const pair = (teacher_id, teacher, teacher_jid, student_id, student, tag, student_jid, parent_jid = null) =>
  ({ teacher_id, teacher, teacher_jid, student_id, student, tag, student_jid, parent_jid, batch_id: `b-${teacher_id}` });

function reset(...rows) {
  pairs = rows;
  logged = [];
  doubts = [];
  sent.length = 0;
}
const msg = () => sent.at(-1).body;
const ASHA_DIYA = pair('t1', 'Asha', T, 's1', 'Diya', 'diya', S);
const ASHA_ROHAN = pair('t1', 'Asha', T, 's2', 'Rohan', 'rohan', S2);
const RAVI_KABIR = pair('t2', 'Ravi', R, 's3', 'Kabir', 'kabir', S);

test('redact: phone shapes, emails, wa links; keeps normal text', () => {
  for (const s of ['98765 43210', '+91-98765-43210', '(987) 654.3210', '919876543210', 'wa.me/919876543210', 'a@b.com']) {
    assert.equal(redact(s).flagged, true, s);
  }
  assert.deepEqual(redact('call me on 98765-43210 after class'),
    { text: 'call me on [number removed] after class', flagged: false });
  const keep = 'Class at 5:30 pm, test 45/50, meet.google.com/abc-defg-hij';
  assert.deepEqual(redact(keep), { text: keep, flagged: false });
});

test('payment talk is caught in English, Hinglish and Indian scripts; maths money is not', () => {
  for (const s of ['beta paise bhej do', 'Beta paisa bhejdo aaj', 'sir 500 rupaye transfer kar do', 'please send the money',
    '₹2000 jama kar dena', 'fees kab dena hai', 'बेटा पैसे भेज दो', 'मम्मी से रुपये भेजने को बोलो', 'फीस जमा करो',
    'টাকা পাঠাও', 'பணம் அனுப்புங்கள்', 'డబ్బు పంపండి', 'ਪੈਸੇ ਭੇਜ ਦਿਓ', 'پیسے بھیج دو', 'my upi is ravi@ybl']) {
    assert.equal(mentionsPayment(s), true, s);
  }
  for (const s of ['A paid Rs 500 for a pen at 20% profit, what was the cost?', '50 paise ka sikka kitna bhari hai?',
    'एक पेन 20 रुपये का है, 5 पेन का दाम?', 'x को y के रूप में लिखो', 'send me the notes of chapter 3', 'what is q3?']) {
    assert.equal(mentionsPayment(s), false, s);
  }
});

test('outbound guard and JID normalisation', () => {
  assert.throws(() => assertSafeOutbound('pay a@b.com from 9876543210'));
  assert.doesNotThrow(() => assertSafeOutbound('pay a@b.com'));
  assert.equal(toJid('98765 43210', '91'), '919876543210@s.whatsapp.net');
  assert.throws(() => toJid('98765', '91'));
});

test('HMAC signature', () => {
  const raw = Buffer.from('{"a":1}');
  const sig = 'sha256=' + crypto.createHmac('sha256', 's3cret').update(raw).digest('hex');
  assert.equal(verifySignature(raw, sig), true);
  assert.equal(verifySignature(raw, sig.replace(/.$/, '0')), false);
});

test('a teacher on WhatsApp is pointed to the website; nothing is relayed or saved', async () => {
  reset(ASHA_DIYA);
  await relay('911111111111@s.whatsapp.net', { id: 'm1', from: T, body: '#diya homework?' });
  assert.equal(sent.length, 1);
  assert.deepEqual([sent[0].device, msg().phone], ['teacher', T]);
  assert.match(msg().message, /from the AlmaEd website/);
  assert.equal(doubts.length, 0);
});

test('a parent message is saved to the doubt thread and not sent on', async () => {
  reset(ASHA_DIYA);
  await relay('912222222222@s.whatsapp.net', { id: 'm2', from: '251556368777322@lid', from_lid: S, body: 'done, q3 now' });
  assert.equal(sent.length, 0);
  assert.deepEqual(doubts, [{ batchId: 'b-t1', studentId: 's1', body: 'done, q3 now', waMessageId: 'm2' }]);
  assert.deepEqual([logged.at(-1).direction, logged.at(-1).status], ['STUDENT_TO_TEACHER', 'RELAYED']);
});

test('a doubt with a number, an email or payment talk is held back whole', async () => {
  reset(ASHA_DIYA);
  const held = ['done, call 98765 43210', 'mail me at a@b.com', 'sir fees kab dena hai?', 'I sent the payment on GPay',
    'my UPI id is diya@okaxis', 'send to diya@ybl'];
  for (const [i, body] of held.entries()) await relay('student', { id: `h${i}`, from: S, body });
  assert.equal(doubts.length, 0);
  assert.deepEqual(logged.map((l) => l.status), held.map(() => 'FLAGGED'));
  // Only the number and the email got a reply; payment talk is skipped silently.
  assert.equal(sent.length, 2);
  assert.match(msg().message, /not passed on to the teacher/);

  // Money in a maths problem is still a doubt.
  await relay('student', { id: 'ok', from: S, body: 'A paid Rs 500 for a pen at 20% profit, what was the cost?' });
  assert.equal(doubts.length, 1);
});

test('unknown sender: ignored, nothing sent, nothing logged', async () => {
  reset(ASHA_DIYA);
  await relay('student', { id: 'u1', from: '915555555555@s.whatsapp.net', body: 'hi' });
  assert.equal(sent.length, 0);
  assert.equal(logged.length, 0);
});

test('contact details, contact cards and files are held back and the parent is told', async () => {
  reset(ASHA_DIYA);
  await relay('student', { id: 'm3', from: S, body: '+91 98765 43210' });
  await relay('student', { id: 'm4', from: S, contact: { vcard: 'BEGIN:VCARD' } });
  await relay('student', { id: 'm5', from: S, document: { path: 'statics/media/n/1.pdf' } });
  assert.deepEqual(logged.map((l) => l.status), ['FLAGGED', 'DROPPED', 'DROPPED']);
  assert.match(sent.at(-1).body.message, /Google Drive/);
  assert.equal(doubts.length, 0);
});

test('a parent with two children picks between them by #tag', async () => {
  reset(ASHA_DIYA, RAVI_KABIR);
  await relay('student', { id: 'r7', from: S, body: 'test done' });
  assert.equal(msg().message, 'Which child? Start your message with #diya or #kabir.');
  await relay('student', { id: 'r8', from: S, body: '#Kabir test done' });
  assert.deepEqual(doubts, [{ batchId: 'b-t2', studentId: 's3', body: 'test done', waMessageId: 'r8' }]);
  await relay('student', { id: 'r9', from: S, body: '#list' });
  assert.equal(msg().message, 'Your children:\n#diya Diya (teacher Asha)\n#kabir Kabir (teacher Ravi)');
});

test('a duplicate tag refuses rather than saving to the wrong thread', async () => {
  reset(ASHA_DIYA, pair('t2', 'Ravi', R, 's9', 'Divya', 'diya', S));
  await relay('student', { id: 'd1', from: S, body: '#diya hello' });
  assert.match(msg().message, /More than one child has the tag #diya/);
  assert.equal(doubts.length, 0);
});

async function groupMessage(chat, payload) {
  const req = { body: { event: 'message', device_id: 'x', payload: { chat_id: chat, ...payload } }, rawBody: null, get: () => '' };
  req.rawBody = Buffer.from(JSON.stringify(req.body));
  req.get = () => 'sha256=' + crypto.createHmac('sha256', 's3cret').update(req.rawBody).digest('hex');
  let status;
  await handleWebhook(req, { sendStatus: (c) => { status = c; } });
  return status;
}

test('student group: the parent\'s message goes to the doubt thread; others in the group are ignored', async () => {
  reset(ASHA_DIYA);
  assert.equal(await groupMessage(STUDENT_GROUP, { id: 'g1', participant: S, body: '@912222222222 what is q3?' }), 200);
  assert.deepEqual(doubts, [{ batchId: 'b-t1', studentId: 's1', body: 'what is q3?', waMessageId: 'g1' }]);
  await groupMessage(STUDENT_GROUP, { id: 'g2', participant: '910000000000@s.whatsapp.net', body: 'admin note' });
  assert.equal(doubts.length, 1);
  assert.equal(sent.length, 0);
});

test('an old teacher group: the teacher is pointed to the website, nothing is saved', async () => {
  reset(ASHA_DIYA);
  await groupMessage(TEACHER_GROUP, { id: 'g3', participant: T, body: 'hello' });
  assert.equal(doubts.length, 0);
  assert.deepEqual([sent[0].device, msg().phone], ['teacher', TEACHER_GROUP]);
  assert.match(msg().message, /from the AlmaEd website/);
});

test('in the student group, the parent\'s messages stay out of the teacher\'s doubt chat', async () => {
  const P = '916666666666@s.whatsapp.net';
  reset(pair('t1', 'Asha', T, 's1', 'Diya', 'diya', S, P));
  await groupMessage(STUDENT_GROUP, { id: 'g5', participant: P, body: 'is there class today?' });
  assert.equal(doubts.length, 0);
  assert.equal(sent.length, 0);
  assert.equal(logged.at(-1).status, 'DROPPED');

  await groupMessage(STUDENT_GROUP, { id: 'g6', participant: S, body: '@112451588780049 what is q4?' });
  assert.deepEqual(doubts.map((d) => d.body), ['what is q4?']);
});

test('in the student group, only a message that tags the relay number becomes a doubt', async () => {
  reset(ASHA_DIYA);
  await groupMessage(STUDENT_GROUP, { id: 't1', participant: S, body: 'ok sir, will do' });
  await groupMessage(STUDENT_GROUP, { id: 't2', participant: S, body: 'mail 912222222222@x.com' });
  assert.equal(doubts.length, 0);
  assert.equal(sent.length, 0);

  await groupMessage(STUDENT_GROUP, { id: 't3', participant: S, body: 'sir @912222222222 why is Q3 wrong?' });
  assert.deepEqual(doubts.map((d) => d.body), ['sir why is Q3 wrong?']);
});

test('group members come from gowa v10 /group/participants (phone JID, else LID)', async () => {
  assert.deepEqual(await require('../src/gowa').groupParticipants('student', 'g@g.us'), ['913333333333@s.whatsapp.net', '8@lid']);
});
