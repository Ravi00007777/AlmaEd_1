import { prisma } from '@/lib/prisma';

// "https://chat.whatsapp.com/AbCdEf..." from WhatsApp's Group info -> Invite via link.
const INVITE = /^https:\/\/chat\.whatsapp\.com\/(?:invite\/)?[A-Za-z0-9]{10,}\/?$/;

export const isGroupInviteLink = (value: string) => INVITE.test(value.trim());

/**
 * Tells the WhatsApp relay to use this student's existing group instead of making one.
 * The relay (almaed repo) joins it with the student-facing number, switches to it, and
 * leaves any group it had made for this pair before.
 */
export async function linkExistingGroup(teacherId: string, studentId: string, link: string) {
  const studentGroupInvite = link.trim();
  await prisma.waConversation.upsert({
    where: { teacherId_studentId: { teacherId, studentId } },
    create: { teacherId, studentId, studentGroupInvite, existingGroup: true },
    update: { studentGroupInvite, wantsNewGroup: false, note: null },
  });
}

/** Tells the relay to make a new WhatsApp group (student + admin + student number) for this pair. */
export async function requestNewGroup(teacherId: string, studentId: string) {
  await prisma.waConversation.upsert({
    where: { teacherId_studentId: { teacherId, studentId } },
    create: { teacherId, studentId, wantsNewGroup: true },
    update: { wantsNewGroup: true, note: null },
  });
}
