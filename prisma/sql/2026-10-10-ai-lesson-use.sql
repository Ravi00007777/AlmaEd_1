-- Home page AI lessons: one row per lesson served, to allow 3 per visitor per day. Additive only.
-- Run this before deploying the code that uses it (without it, typed doubts get the built-in scene).
CREATE TABLE IF NOT EXISTS "AiLessonUse" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "visitor" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "AiLessonUse_visitor_createdAt_idx" ON "AiLessonUse"("visitor", "createdAt");
