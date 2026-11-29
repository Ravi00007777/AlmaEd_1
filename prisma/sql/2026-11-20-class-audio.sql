-- Meet notes: the teacher's microphone in 5-minute pieces, deleted once the class's AI report is written (src/lib/meet-notes.ts). New table only.
CREATE TABLE IF NOT EXISTS class_audio (
  "classId"   TEXT NOT NULL,
  "startedAt" TIMESTAMP(3) NOT NULL,
  audio       BYTEA NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("classId", "startedAt")
);
-- Off the public Supabase API (AlmaED reads it through Prisma, which RLS does not stop).
ALTER TABLE class_audio ENABLE ROW LEVEL SECURITY;
