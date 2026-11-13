-- OMR tests: a question paper link, answer key, time limit and marks; one attempt per student.
-- Additive and safe to run twice.
CREATE TABLE IF NOT EXISTS "omr_tests" (
  "id" TEXT NOT NULL,
  "batchId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "paperUrl" TEXT NOT NULL,
  "key" JSONB NOT NULL,
  "minutes" INTEGER NOT NULL,
  "plus" INTEGER NOT NULL,
  "minus" INTEGER NOT NULL,
  "createdById" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "omr_tests_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "omr_tests_batchId_idx" ON "omr_tests"("batchId");
CREATE TABLE IF NOT EXISTS "omr_attempts" (
  "id" TEXT NOT NULL,
  "testId" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "answers" JSONB,
  "score" INTEGER,
  "total" INTEGER,
  "late" BOOLEAN NOT NULL DEFAULT false,
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "submittedAt" TIMESTAMP(3),
  CONSTRAINT "omr_attempts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "omr_attempts_testId_fkey" FOREIGN KEY ("testId") REFERENCES "omr_tests"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "omr_attempts_testId_studentId_key" ON "omr_attempts"("testId", "studentId");
ALTER TABLE "omr_tests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "omr_attempts" ENABLE ROW LEVEL SECURITY;
