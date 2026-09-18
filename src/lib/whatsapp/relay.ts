import crypto from 'node:crypto';
import path from 'node:path';
import { prisma } from '@/lib/prisma';
import { supabaseAdmin, RESOURCES_BUCKET } from '@/lib/supabase';
import { wa } from './config';
import * as gowa from './gowa';
import { redact } from './redact';
import { route, type StudentTarget, type Target } from './routing';

// Handles one inbound WhatsApp message: works out who sent it, who it is for,
// strips contact details, relays it to the other side, and records it in the
// batch's doubt thread so the same conversation is readable on the dashboard.

export type WebhookPayload = {
  id?: string;
  from?: string;
  from_lid?: string;
  chat_id?: string;
  is_from_me?: boolean;
  body?: string;
  replied_to_id?: string;
  contact?: unknown;
  image?: unknown;
  video?: unknown;
  audio?: unknown;
  sticker?: unknown;
  location?: unknown;
  document?: string | { path?: string; caption?: string; filename?: string; file_name?: string; mime_type?: string };
};

export function verifySignature(rawBody: string, header: string | null, secret = wa.webhookSecret): boolean {
  if (!rawBody || !header || !secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest();
  const received = Buffer.from(String(header).replace(/^sha256=/, ''), 'hex');
  return received.length === expected.length && crypto.timingSafeEqual(received, expected);
}

type Kind =
  | { kind: 'text'; text: string }
  | { kind: 'document'; mediaPath?: string; caption: string; ext: string; filename: string }
  | { kind: 'image'; mediaPath?: string; caption: string; ext: string }
  | { kind: 'contact' }
  | { kind: 'unsupported' }
  | { kind: 'ignore' };

export function classify(p: WebhookPayload): Kind {
  if (p.contact || /BEGIN:VCARD/i.test(p.body || '')) return { kind: 'contact' };
  if (p.document) {
    const d = typeof p.document === 'string' ? { path: p.document } : p.document;
    const name = d.filename || d.file_name || d.path || '';
    if (/\.vcf$/i.test(name) || /vcard/i.test(('mime_type' in d && d.mime_type) || '')) return { kind: 'contact' };
    const ext = path.extname(d.path || name);
    return {
      kind: 'document',
      mediaPath: d.path,
      caption: ('caption' in d && d.caption) || '',
      ext: /^\.[a-z0-9]{1,5}$/i.test(ext) ? ext.toLowerCase() : '',
      filename: name,
    };
  }
  if (p.image) {
    const img = typeof p.image === 'string' ? { path: p.image } : (p.image as { path?: string; caption?: string });
    const ext = path.extname(img.path || '');
    return { kind: 'image', mediaPath: img.path, caption: img.caption || '', ext: /^\.[a-z0-9]{1,5}$/i.test(ext) ? ext.toLowerCase() : '.jpg' };
  }
  if (p.video || p.audio || p.sticker || p.location) return { kind: 'unsupported' };
  if (p.body) return { kind: 'text', text: p.body };
  return { kind: 'ignore' }; // reactions, polls, receipts
}

const senderJids = (p: WebhookPayload) => [p.from, p.from_lid].filter((v): v is string => Boolean(v));

async function targetsForTeacher(teacherId: string): Promise<Target[]> {
  const batches = await prisma.batch.findMany({
    where: { teacherId },
    include: { students: { include: { student: true } } },
  });
  const targets: Target[] = [];
  for (const batch of batches) {
    if (batch.tag) targets.push({ kind: 'batch', tag: batch.tag, batchId: batch.id, batchName: batch.name });
    for (const member of batch.students) {
      if (member.tag && member.student.isActive) {
        targets.push({
          kind: 'student',
          tag: member.tag,
          batchId: batch.id,
          studentId: member.studentId,
          studentName: member.student.name,
          batchName: batch.name,
        });
      }
    }
  }
  return targets;
}

async function targetsForParent(studentIds: string[]): Promise<Target[]> {
  const memberships = await prisma.batchStudent.findMany({
    where: { studentId: { in: studentIds } },
    include: { batch: { include: { teacher: true } }, student: true },
  });
  return memberships
    .filter((m) => m.tag && m.batch.teacher.isActive)
    .map((m) => ({
      kind: 'student' as const,
      tag: m.tag!,
      batchId: m.batchId,
      studentId: m.studentId,
      studentName: m.student.name,
      batchName: m.batch.name,
    }));
}

async function threadOfMessage(waId: string | undefined) {
  if (!waId) return null;
  const row = await prisma.doubtMessage.findFirst({
    where: { OR: [{ waInId: waId }, { waOutId: waId }] },
    select: { batchId: true, studentId: true },
  });
  return row;
}

async function uploadToStorage(prefix: string, filename: string, file: Buffer, contentType: string) {
  const storagePath = `${prefix}/${Date.now()}-${filename}`;
  const { error } = await supabaseAdmin.storage
    .from(RESOURCES_BUCKET)
    .upload(storagePath, new Uint8Array(file), { contentType });
  if (error) throw new Error(`Storage upload failed: ${error.message}`);
  return supabaseAdmin.storage.from(RESOURCES_BUCKET).getPublicUrl(storagePath).data.publicUrl;
}

// The latest class of this batch that has already started — what a teacher's
// notes or test result belongs to.
const startedClass = (batchId: string) =>
  prisma.class.findFirst({
    where: { batchId, scheduledAt: { lte: new Date() }, status: { not: 'CANCELLED' } },
    orderBy: { scheduledAt: 'desc' },
  });

type Inbound = {
  fromTeacher: boolean;
  senderId: string; // User.id whose name goes on the doubt message
  senderName: string;
  targets: Target[];
};

export async function handleMessage(deviceId: string, p: WebhookPayload): Promise<string> {
  const role = await gowa.roleOfDevice(deviceId);
  if (!role) return 'unknown device';
  const fromTeacher = role === 'teacher';
  const ownDevice = fromTeacher ? wa.teacherDevice : wa.studentDevice;
  const otherDevice = fromTeacher ? wa.studentDevice : wa.teacherDevice;
  const noun = fromTeacher ? 'student' : 'child';

  const jids = senderJids(p);
  const senderNumber = jids[0]!;
  const people = await prisma.user.findMany({
    where: { waJid: { in: jids }, isActive: true, role: fromTeacher ? 'TEACHER' : 'STUDENT' },
  });
  if (people.length === 0) {
    // The relay numbers also receive ordinary chats, so strangers are ignored.
    return 'unknown sender';
  }

  const reply = (text: string) => gowa.sendText(ownDevice, senderNumber, text);

  let inbound: Inbound;
  if (fromTeacher) {
    const teacher = people[0]!;
    inbound = { fromTeacher, senderId: teacher.id, senderName: teacher.name, targets: await targetsForTeacher(teacher.id) };
  } else {
    // A parent's number can belong to several children (siblings); each
    // child's account is the identity their messages are stored under.
    inbound = {
      fromTeacher,
      senderId: people[0]!.id,
      senderName: people[0]!.name,
      targets: await targetsForParent(people.map((s) => s.id)),
    };
  }

  const m = classify(p);
  if (m.kind === 'ignore') return 'ignored';
  if (p.id && (await prisma.doubtMessage.findUnique({ where: { waInId: p.id }, select: { id: true } }))) {
    return 'already handled';
  }
  if (m.kind === 'contact') {
    await reply('Contact cards are not passed on. Please write the details you want to share as text.');
    return 'contact dropped';
  }
  if (m.kind === 'unsupported') {
    await reply('Video, audio, stickers and locations are not passed on. Please send text, a photo or a PDF.');
    return 'unsupported dropped';
  }

  let body = m.kind === 'text' ? m.text : m.caption;
  const wantsResult = fromTeacher && /#result\b/i.test(body);
  if (wantsResult) body = body.replace(/#result\b/gi, '').trim();
  const resourceType = !fromTeacher ? null : /#test\b/i.test(body) ? 'TEST' : /#assignment\b/i.test(body) ? 'ASSIGNMENT' : 'NOTE';
  if (fromTeacher) body = body.replace(/#(test|assignment|note)\b/gi, '').trim();

  const routed = route(inbound.targets, body, await threadOfMessage(p.replied_to_id), noun);
  if (routed.kind !== 'send') {
    await reply(routed.reply);
    return routed.kind;
  }

  const { text, flagged } = redact(routed.body);
  if (flagged && m.kind === 'text') {
    await reply('That message was only contact details, so it was not passed on.');
    return 'flagged';
  }

  const recipients: StudentTarget[] =
    routed.target.kind === 'batch'
      ? (inbound.targets.filter(
          (t): t is StudentTarget => t.kind === 'student' && t.batchId === routed.target.batchId,
        ))
      : [routed.target];
  if (recipients.length === 0) {
    await reply('That batch has no students yet, so nothing was sent.');
    return 'empty batch';
  }

  // Media is downloaded once and reused for every recipient of a batch message.
  let media: Buffer | null = null;
  let imageUrl: string | null = null;
  if ((m.kind === 'document' || m.kind === 'image') && m.mediaPath) {
    media = await gowa.fetchMedia(m.mediaPath);
  }
  if (m.kind === 'image' && media) {
    imageUrl = await uploadToStorage(`doubts/${routed.target.batchId}`, `whatsapp${m.ext}`, media, `image/${m.ext.replace('.', '')}`);
  }

  for (const target of recipients) {
    const student = await prisma.user.findUnique({ where: { id: target.studentId }, select: { waJid: true } });
    const teacherJid = fromTeacher
      ? null
      : (await prisma.batch.findUnique({ where: { id: target.batchId }, select: { teacher: { select: { waJid: true } } } }))?.teacher.waJid ?? null;
    const to = fromTeacher ? student?.waJid ?? null : teacherJid;

    const label = fromTeacher
      ? `Teacher ${inbound.senderName} (for ${target.studentName})${wantsResult ? ' - Test result' : ''}`
      : `Student ${target.studentName} (#${target.tag})`;
    const caption = text.trim() ? `${label}:\n${text}` : label;

    let sent: gowa.SendResult = null;
    if (media && m.kind === 'document') {
      // The original filename can carry a phone number, so it is replaced.
      sent = await gowa.sendFile(otherDevice, to, media, `${target.tag}${m.ext || '.pdf'}`, caption);
    } else if (media && m.kind === 'image') {
      sent = await gowa.sendFile(otherDevice, to, media, `${target.tag}${m.ext}`, caption);
    } else {
      sent = await gowa.sendText(otherDevice, to, caption);
    }

    await prisma.doubtMessage.create({
      data: {
        batchId: target.batchId,
        studentId: target.studentId,
        senderId: fromTeacher ? inbound.senderId : target.studentId,
        body: text.trim() || null,
        imageUrl,
        // Only the first copy carries the inbound id: it is unique, and it is
        // what makes a repeated delivery of the same message a no-op.
        waInId: target === recipients[0] ? p.id ?? null : null,
        waOutId: sent?.message_id ?? null,
      },
    });
  }

  if (fromTeacher && m.kind === 'document' && media) {
    const fileUrl = await uploadToStorage(`${routed.target.batchId}`, `whatsapp${m.ext || '.pdf'}`, media, 'application/pdf');
    await prisma.resource.create({
      data: {
        batchId: routed.target.batchId,
        uploadedById: inbound.senderId,
        type: (resourceType ?? 'NOTE') as 'ASSIGNMENT' | 'TEST' | 'NOTE',
        title: text.trim().slice(0, 80) || `Shared on WhatsApp ${new Date().toLocaleDateString('en-IN')}`,
        fileUrl,
      },
    });
  }

  if (wantsResult) {
    const cls = await startedClass(routed.target.batchId);
    if (cls && !cls.resultSentAt) {
      await prisma.class.update({ where: { id: cls.id }, data: { resultSentAt: new Date() } });
    }
  }

  return 'relayed';
}
