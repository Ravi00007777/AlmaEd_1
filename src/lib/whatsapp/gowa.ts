import { wa, waEnabled } from './config';
import { assertSafeOutbound } from './redact';

// Thin client for gowa (go-whatsapp-web-multidevice), which holds the two
// relay WhatsApp accounts logged in on a server of its own. One gowa instance
// serves both: X-Device-Id picks the teacher-facing or student-facing number.

const authHeader = () => 'Basic ' + Buffer.from(wa.basicAuth.split(',')[0]!).toString('base64');
const PHONE_JID = /^\d{11,15}@s\.whatsapp\.net$/; // gowa drops bare 10-digit numbers silently

export type SendResult = { message_id?: string } | null;

// While WHATSAPP_ALLOWED_PHONES is set, only those numbers are ever messaged.
export function allowed(jid: string): boolean {
  if (wa.allowedPhones.length === 0) return true;
  const digits = jid.replace(/\D/g, '');
  return wa.allowedPhones.some((p) => digits.endsWith(p.replace(/\D/g, '')));
}

async function call(path: string, init: { method?: string; device?: string; json?: unknown; form?: FormData }) {
  const headers: Record<string, string> = { Authorization: authHeader() };
  if (init.device) headers['X-Device-Id'] = init.device;
  let body: BodyInit | undefined = init.form;
  if (init.json !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(init.json);
  }
  const res = await fetch(wa.baseUrl + path, { method: init.method ?? 'POST', headers, body });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || (data.code && data.code !== 'SUCCESS')) {
    throw new Error(`gowa ${path} -> HTTP ${res.status} ${data.code ?? ''} ${data.message ?? ''}`.trim());
  }
  return data.results;
}

function sendable(jid: string | null | undefined): jid is string {
  if (!waEnabled() || !jid || !PHONE_JID.test(jid)) return false;
  return allowed(jid);
}

export async function sendText(device: string, jid: string | null, message: string): Promise<SendResult> {
  if (!sendable(jid)) return null;
  assertSafeOutbound(message);
  return (await call('/send/message', { device, json: { phone: jid, message } })) ?? null;
}

export async function sendFile(
  device: string,
  jid: string | null,
  file: Buffer,
  filename: string,
  caption: string,
): Promise<SendResult> {
  if (!sendable(jid)) return null;
  assertSafeOutbound(caption);
  const form = new FormData();
  form.append('phone', jid);
  if (caption) form.append('caption', caption);
  form.append('file', new Blob([new Uint8Array(file)]), filename);
  return (await call('/send/file', { device, form })) ?? null;
}

// Webhook media paths look like "statics/media/<chat>/<date>/<file>", served
// by gowa itself. The path comes from an incoming message, so it is checked
// rather than trusted.
export async function fetchMedia(mediaPath: string): Promise<Buffer> {
  if (!/^statics\/media\//.test(mediaPath) || mediaPath.includes('..')) {
    throw new Error('Unexpected media path');
  }
  const res = await fetch(`${wa.baseUrl}/${mediaPath}`, { headers: { Authorization: authHeader() } });
  if (!res.ok) throw new Error(`gowa media download -> HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

export const alertAdmin = (text: string) => sendText(wa.teacherDevice, wa.adminJid || null, `[AlmaEd] ${text}`);

// A webhook's device_id is the paired account's own JID, while config holds
// gowa's device ids ("teacher"/"student"); GET /devices maps one to the other.
const userPart = (s: unknown) => String(s ?? '').split('@')[0]!.split(':')[0];
let deviceUsers: Record<string, string> = {};

export async function roleOfDevice(deviceId: string): Promise<'teacher' | 'student' | null> {
  const match = (): 'teacher' | 'student' | null => {
    const u = userPart(deviceId);
    for (const [role, id] of [['teacher', wa.teacherDevice], ['student', wa.studentDevice]] as const) {
      if (deviceId === id || (deviceUsers[id] && deviceUsers[id] === u)) return role;
    }
    return null;
  };
  const first = match();
  if (first) return first;
  const devices: { id: string; jid?: string }[] = (await call('/devices', { method: 'GET' })) ?? [];
  deviceUsers = Object.fromEntries(devices.map((d) => [d.id, userPart(d.jid)]));
  return match();
}
