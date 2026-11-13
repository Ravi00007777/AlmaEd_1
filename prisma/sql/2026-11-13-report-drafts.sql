-- AI drafts of last month's progress reports, made by the cron early each month; admin edits and
-- sends them on Admin → Reports. Additive and safe to run twice.
CREATE TABLE IF NOT EXISTS "report_drafts" (
  "studentId" TEXT NOT NULL,
  "month" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "report_drafts_pkey" PRIMARY KEY ("studentId", "month")
);
ALTER TABLE "report_drafts" ENABLE ROW LEVEL SECURITY;
