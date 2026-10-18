-- Class recordings on YouTube (lib/recordings.ts). Additive only.
-- Run this before deploying the code that uses it.
CREATE TABLE IF NOT EXISTS "TeacherStream" (
  "teacherId" TEXT NOT NULL PRIMARY KEY REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "streamId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

DO $$ BEGIN
  CREATE TYPE "RecordingStatus" AS ENUM ('CREATED', 'LIVE', 'RECORDED', 'MISSING', 'PRIVACY_WARNING');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "ClassRecording" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "classId" TEXT UNIQUE REFERENCES "Class"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "teacherId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "videoId" TEXT,
  "title" TEXT NOT NULL,
  "scheduledAt" TIMESTAMP(3) NOT NULL,
  "endsAt" TIMESTAMP(3) NOT NULL,
  "status" "RecordingStatus" NOT NULL DEFAULT 'CREATED',
  "consentConfirmedAt" TIMESTAMP(3),
  "isTest" BOOLEAN NOT NULL DEFAULT false,
  "checkedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "ClassRecording_status_endsAt_idx" ON "ClassRecording"("status", "endsAt");
CREATE INDEX IF NOT EXISTS "ClassRecording_teacherId_isTest_idx" ON "ClassRecording"("teacherId", "isTest");

-- The site reads these through Prisma with the server's database role only. Supabase's public
-- API (anon key) must not see them, so row-level security is on with no policies.
ALTER TABLE "TeacherStream" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ClassRecording" ENABLE ROW LEVEL SECURITY;
