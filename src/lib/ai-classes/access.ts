// AI general classes: who gets in. The flag must be on; the student must be in an enabled founding
// cohort (else they can request a seat); and a parent must have given consent before the first
// session (else the consent form). Consent and data handling need legal review under India's DPDP
// Act before a wider release.
import { prisma } from '../prisma';
import { aiClassesEnabled } from './flag';

export type Gate = 'off' | 'request-seat' | 'consent' | 'open';

export function gate(flag: boolean, member: boolean, consent: boolean): Gate {
  if (!flag) return 'off';
  if (!member) return 'request-seat';
  return consent ? 'open' : 'consent';
}

export async function studentGate(studentId: string): Promise<Gate> {
  if (!aiClassesEnabled()) return 'off';
  // The classes' tables are made by hand in the live database (additive SQL): until they exist, or
  // if the database can't be read, the classes are simply off rather than the page crashing.
  try {
    const [member, consent] = await Promise.all([
      prisma.aiClassCohortMember.findFirst({ where: { studentId, cohort: { enabled: true } }, select: { id: true } }),
      prisma.aiClassConsent.findFirst({ where: { studentId, scope: 'basic' }, select: { id: true } }),
    ]);
    return gate(true, !!member, !!consent);
  } catch (err) {
    console.error('[ai-classes] access check failed, classes off:', err instanceof Error ? err.message : err);
    return 'off';
  }
}
