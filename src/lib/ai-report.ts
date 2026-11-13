'use server';

import { auth } from '@/lib/auth';
import { aiReportText } from '@/lib/ai-report-draft';

/** Admin → Reports: the month's report text drafted by AI (lib/ai-report-draft.ts). */
export async function draftReportAi(studentId: string, month: string): Promise<{ text?: string; error?: string }> {
  if ((await auth())?.user.role !== 'ADMIN') return { error: 'Not authorized.' };
  return aiReportText(studentId, month);
}
