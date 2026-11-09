// Parent requests and plan money, pure (tested in test/requests.test.ts).

export const REQUEST_TYPES = ['RESCHEDULE', 'LEAVE', 'TICKET', 'MENTOR_CHANGE'] as const;
export type RequestType = (typeof REQUEST_TYPES)[number];
export const REQUEST_LABEL: Record<RequestType, string> = {
  RESCHEDULE: 'Reschedule a class',
  LEAVE: 'Leave (days off)',
  TICKET: 'Question or problem',
  MENTOR_CHANGE: 'Change of mentor',
};
export const REQUEST_STATUSES = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'DECLINED'] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];
export const STATUS_TEXT: Record<RequestStatus, string> = { OPEN: 'Open', IN_PROGRESS: 'In progress', RESOLVED: 'Resolved', DECLINED: 'Declined' };

/** A plan is due for renewal when 2 or fewer classes are left, or it ends within 14 days. */
export const renewalDue = (e: { classesRemaining: number; endsAt: Date }, now = new Date()) =>
  e.classesRemaining <= 2 || e.endsAt.getTime() - now.getTime() <= 14 * 864e5;

/**
 * The value of the unused classes: classes left × what one class cost (amount paid ÷ classes bought).
 * Before any deduction the refund policy makes (TODO owner: REFUND_POLICY in src/config/pricing.ts).
 */
export function unusedValue(amountPaid: number, classesPurchased: number, classesRemaining: number): number {
  if (classesPurchased <= 0) return 0;
  return Math.round((amountPaid / classesPurchased) * Math.max(0, Math.min(classesRemaining, classesPurchased)));
}
