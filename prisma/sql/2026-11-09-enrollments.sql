-- Enrollments: a plan bought by UPI, created by admin. New table only. Additive and safe to run twice.
CREATE TABLE IF NOT EXISTS "enrollments" (
  "id" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "planId" TEXT NOT NULL,
  "classesPurchased" INTEGER NOT NULL,
  "classesRemaining" INTEGER NOT NULL,
  "paymentId" TEXT,
  "startsAt" TIMESTAMP(3) NOT NULL,
  "endsAt" TIMESTAMP(3) NOT NULL,
  "note" TEXT,
  "createdById" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "enrollments_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "enrollments_paymentId_key" ON "enrollments"("paymentId");
CREATE INDEX IF NOT EXISTS "enrollments_studentId_idx" ON "enrollments"("studentId");
CREATE INDEX IF NOT EXISTS "enrollments_endsAt_idx" ON "enrollments"("endsAt");
