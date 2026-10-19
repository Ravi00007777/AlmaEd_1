-- Automatic class recording by the AlmaEd recorder (lib/recordings.ts, almaed-recorder repo). Additive only.
ALTER TABLE "Batch" ADD COLUMN IF NOT EXISTS "autoRecordAt" TIMESTAMP(3);
ALTER TABLE "ClassRecording" ADD COLUMN IF NOT EXISTS "botStreamId" TEXT;
ALTER TABLE "ClassRecording" ADD COLUMN IF NOT EXISTS "botClaimedAt" TIMESTAMP(3);
