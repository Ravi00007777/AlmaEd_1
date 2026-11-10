-- Monthly progress reports emailed to families (admin → Reports). Additive and safe to run twice.
CREATE TABLE IF NOT EXISTS "ProgressReport" (
  "id" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "month" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProgressReport_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ProgressReport_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "ProgressReport_studentId_month_key" ON "ProgressReport"("studentId", "month");
