-- When admin was told the AlmaEd recorder hadn't taken a class by its start (lib/recordings.ts). Additive only.
ALTER TABLE "ClassRecording" ADD COLUMN IF NOT EXISTS "botAlertedAt" TIMESTAMP(3);
