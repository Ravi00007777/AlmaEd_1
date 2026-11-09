export const HIRING_STAGES = ['APPLIED', 'SCREENED', 'DEMO', 'ONBOARDED', 'REJECTED'] as const;
export type HiringStage = (typeof HIRING_STAGES)[number];
export const STAGE_LABEL: Record<HiringStage, string> = { APPLIED: 'Applied', SCREENED: 'Screened', DEMO: 'Demo', ONBOARDED: 'Onboarded', REJECTED: 'Rejected' };
