-- Per-batch emails for the shared calendar and class reminders, set by admin. Additive only.
ALTER TABLE "Batch" ADD COLUMN "teacherEmails" TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE "Batch" ADD COLUMN "familyEmails" TEXT[] NOT NULL DEFAULT '{}';
