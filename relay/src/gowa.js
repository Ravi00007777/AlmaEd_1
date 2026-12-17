const cfg = require('./config');
const { assertSafeOutbound } = require('./redact');

// gowa accepts several user:pass pairs; the app uses the first.
const AUTH = 'Basic ' + Buffer.from(cfg.gowaBasicAuth.split(',')[0]).toString('base64');
const PHONE_JID = /^\d{11,15}@s\.whatsapp\.net$/; // bare 10-digit numbers fail silently in gowa
const GROUP_JID = /^\d+@g\.us$/;

async function call(path, { method = 'POST', device, json, form } = {}) {
  const headers = { Authorization: AUTH };
  if (device) headers['X-Device-Id'] = device;
  let body = form;
  if (json) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(json);
  }
  const res = await fetch(cfg.gowaUrl + path, { method, headers, body });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || (data.code && data.code !== 'SUCCESS')) {
    throw new Error(`gowa ${method} ${path} -> HTTP ${res.status} ${data.code || ''} ${data.message || ''}`.trim());
  }
  return data.results;
}

// gowa v10 pages lists as { data, pagination }; v9 returned the bare array.
const rows = (r) => (Array.isArray(r) ? r : r?.data ?? []);

function checkRecipient(jid) {
  // A conversation is carried by a group, so both shapes are valid recipients.
  if (!PHONE_JID.test(jid) && !GROUP_JID.test(jid)) {
    throw new Error('Recipient must be 91XXXXXXXXXX@s.whatsapp.net or a group JID ending @g.us');
  }
}

// Returns the new group's JID. The participants WhatsApp refused to add come back separately:
// a person whose privacy settings block being added is simply left out, with no error, so the
// caller has to check rather than assume everyone is in.
async function createGroup(device, title, participants) {
  participants.forEach((jid) => {
    if (!PHONE_JID.test(jid)) throw new Error(`Cannot add ${jid} to a group: not a phone JID`);
  });
  const r = await call('/group', { device, json: { title, participants } });
  return { jid: r.group_id, missing: r.participant_status?.filter((p) => p.status !== 'success') ?? [] };
}

// Joins a group the student already has, from its invite link, and returns the group's JID.
async function joinGroupWithLink(device, link) {
  const r = await call('/group/join-with-link', { device, json: { link } });
  if (!r?.group_id) throw new Error('gowa did not return the joined group');
  return r.group_id;
}

async function leaveGroup(device, jid) {
  return call('/group/leave', { device, json: { group_id: jid } });
}

// Adds people to an existing group. Like createGroup, anyone WhatsApp won't add (their privacy
// settings) comes back rather than failing the call.
async function addParticipants(device, jid, participants) {
  const r = await call('/group/participants', { device, json: { group_id: jid, participants } });
  const list = Array.isArray(r) ? r : r?.participant_status ?? r?.participants ?? [];
  return { missing: list.filter((p) => p.status && p.status !== 'success') };
}

async function removeParticipants(device, jid, participants) {
  return call('/group/participants/remove', { device, json: { group_id: jid, participants } });
}

async function setGroupTopic(device, jid, topic) {
  return call('/group/topic', { device, json: { group_id: jid, topic } });
}

async function renameGroup(device, jid, name) {
  return call('/group/name', { device, json: { group_id: jid, name } });
}

async function groupParticipants(device, jid) {
  const r = await call(`/group/participants?group_id=${encodeURIComponent(jid)}`, { method: 'GET', device });
  return rows(r).map((p) => p.jid || p.lid).filter(Boolean);
}

async function sendText(device, jid, message) {
  checkRecipient(jid);
  assertSafeOutbound(message);
  return call('/send/message', { device, json: { phone: jid, message } });
}

async function sendFile(device, jid, buffer, filename, caption) {
  checkRecipient(jid);
  assertSafeOutbound(caption);
  const form = new FormData();
  form.append('phone', jid);
  if (caption) form.append('caption', caption);
  form.append('file', new Blob([buffer]), filename);
  return call('/send/file', { device, form });
}

// Webhook media paths look like "statics/media/<chat>/<date>/<file>" and are served by gowa itself.
async function fetchMedia(mediaPath) {
  if (!/^statics\/media\//.test(mediaPath) || mediaPath.includes('..')) throw new Error('Unexpected media path');
  const res = await fetch(`${cfg.gowaUrl}/${mediaPath}`, { headers: { Authorization: AUTH } });
  if (!res.ok) throw new Error(`gowa media download -> HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

const alertAdmin = (text) => sendText(cfg.teacherDevice, cfg.adminJid, `[CRM alert] ${text}`);

// Webhooks name the device by its gowa id (v10) or, from gowa v9, by the paired account's JID; .env holds
// gowa device ids. A JID is mapped to its id via GET /devices.
const userPart = (s) => String(s ?? '').split('@')[0].split(':')[0];
let deviceUsers = {}; // gowa device id -> JID user part

async function roleOfDevice(deviceId) {
  const match = () => {
    const u = userPart(deviceId);
    // Student first: with a single relay number (no teacher device), its chats are parent chats.
    for (const [role, id] of [['student', cfg.studentDevice], ['teacher', cfg.teacherDevice]]) {
      if (deviceId === id || (deviceUsers[id] && deviceUsers[id] === u)) return role;
    }
    return null;
  };
  if (match()) return match();
  const devices = rows(await call('/devices', { method: 'GET' }));
  deviceUsers = Object.fromEntries(devices.map((d) => [d.id, userPart(d.jid)]));
  return match();
}

// The user parts a device is known by in groups: its phone number and its LID. A mention of it
// shows up in message text as "@<one of these>". Cached; both only change if the number is re-paired.
const ownIdCache = {};
async function ownIds(device) {
  if (ownIdCache[device]) return ownIdCache[device];
  const devices = rows(await call('/devices', { method: 'GET' }));
  const phone = userPart(devices.find((d) => d.id === device)?.jid);
  if (!phone) throw new Error(`gowa has no paired number for device ${device}`);
  const info = await call(`/user/info?phone=${phone}`, { method: 'GET', device });
  return (ownIdCache[device] = [phone, userPart(info?.resolved_lid)].filter(Boolean));
}

module.exports = { ownIds, sendText, sendFile, fetchMedia, alertAdmin, roleOfDevice, createGroup, renameGroup, groupParticipants, joinGroupWithLink, leaveGroup, setGroupTopic, addParticipants, removeParticipants };
