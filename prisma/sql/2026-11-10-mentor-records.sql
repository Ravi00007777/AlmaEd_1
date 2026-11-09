-- Mentor's records: topics and family notes per class, and weekly test scores. New tables only.
-- Additive and safe to run twice.
CREATE TABLE IF NOT EXISTS "session_logs" (
  "classId" TEXT NOT NULL,
  "topics" TEXT NOT NULL,
  "notes" TEXT,
  "authorId" TEXT NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "session_logs_pkey" PRIMARY KEY ("classId")
);

CREATE TABLE IF NOT EXISTS "test_scores" (
  "id" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "teacherId" TEXT NOT NULL,
  "takenOn" TIMESTAMP(3) NOT NULL,
  "subject" TEXT NOT NULL,
  "topic" TEXT,
  "score" DOUBLE PRECISION NOT NULL,
  "maxScore" DOUBLE PRECISION NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "test_scores_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "test_scores_studentId_takenOn_idx" ON "test_scores"("studentId", "takenOn");
