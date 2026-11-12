-- Prepaid class packs admin adds to a student; each class that ends uses one. Additive and safe to run twice.
CREATE TABLE IF NOT EXISTS "credit_packs" (
  "id" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "classes" INTEGER NOT NULL,
  "note" TEXT,
  "lowAlertedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "credit_packs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "credit_packs_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "credit_packs_studentId_createdAt_idx" ON "credit_packs"("studentId", "createdAt");
ALTER TABLE "credit_packs" ENABLE ROW LEVEL SECURITY;
