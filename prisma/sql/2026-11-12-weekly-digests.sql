-- The Sunday email to each family about their child's week (lib/weekly-digest.ts). Additive and safe to run twice.
CREATE TABLE IF NOT EXISTS "weekly_digests" (
  "studentId" TEXT NOT NULL,
  "week" TEXT NOT NULL,
  "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "weekly_digests_pkey" PRIMARY KEY ("studentId", "week"),
  CONSTRAINT "weekly_digests_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
ALTER TABLE "weekly_digests" ENABLE ROW LEVEL SECURITY;
