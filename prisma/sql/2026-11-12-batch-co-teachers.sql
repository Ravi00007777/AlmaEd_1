-- A second teacher on a batch: sees it, takes attendance, writes class notes, posts in its discussion. Additive and safe to run twice.
CREATE TABLE IF NOT EXISTS "batch_co_teachers" (
  "batchId" TEXT NOT NULL,
  "teacherId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "batch_co_teachers_pkey" PRIMARY KEY ("batchId", "teacherId"),
  CONSTRAINT "batch_co_teachers_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "Batch"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "batch_co_teachers_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "batch_co_teachers_teacherId_idx" ON "batch_co_teachers"("teacherId");
ALTER TABLE "batch_co_teachers" ENABLE ROW LEVEL SECURITY;
