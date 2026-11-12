import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { normaliseTag } from '@/lib/wa-tag';

// Creating a student account, shared by Add student and the CSV import. Not a server-actions
// file: callers check admin first.
export const studentSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('Enter a valid email'),
  phone: z.string().trim().optional(),
  parentPhone: z.string().trim().optional(),
  waTag: z.string().trim().optional(),
  // Optional: a student created without a password can only sign in with
  // "Continue with Google" using this exact email — admin's choice per
  // student depending on how they'll actually log in.
  password: z.string().min(8, 'Password must be at least 8 characters').optional(),
});

// Keeps "+91 98765 43210" readable but checks it's a real number: 10 digits (India, the
// relay adds 91) or 11-15 with a country code. undefined = not a usable number.
export function cleanPhone(raw: string): string | undefined {
  const digits = raw.replace(/\D/g, '');
  if (digits.length !== 10 && (digits.length < 11 || digits.length > 15)) return undefined;
  return raw.trim();
}

/** Creates the account, or returns why it can't. */
export async function addStudent(input: z.input<typeof studentSchema>, createdById: string): Promise<string | null> {
  const parsed = studentSchema.safeParse(input);
  if (!parsed.success) return parsed.error.issues[0]?.message ?? 'Invalid input';
  const { name, email, password } = parsed.data;
  const phone = parsed.data.phone || null;
  const parentPhone = parsed.data.parentPhone ? cleanPhone(parsed.data.parentPhone) : null;
  if (parentPhone === undefined) return 'Enter the parent\'s number with its country code, e.g. +91 98765 43210.';

  let waTag: string;
  try {
    waTag = normaliseTag(parsed.data.waTag, name);
  } catch (err) {
    return err instanceof Error ? err.message : 'Invalid tag';
  }
  if (await prisma.user.findUnique({ where: { waTag } })) return `Tag #${waTag} is already used by another student.`;
  if (await prisma.user.findUnique({ where: { email } })) return 'An account with this email already exists.';

  const passwordHash = password ? await bcrypt.hash(password, 10) : null;
  await prisma.user.create({ data: { name, email, phone, parentPhone, waTag, passwordHash, role: 'STUDENT', createdById } });
  return null;
}
