-- What Meet's live captions caught in a class (the AlmaED Meet notes extension in the teacher's
-- Chrome), and the AI analysis of it. New table only; nothing else changes.
CREATE TABLE IF NOT EXISTS class_transcripts (
  "classId"    TEXT PRIMARY KEY REFERENCES "Class"(id) ON DELETE CASCADE,
  "teacherId"  TEXT NOT NULL,
  lines        JSONB NOT NULL,
  analysis     JSONB,
  "analysedAt" TIMESTAMP(3),
  "updatedAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
