-- Teach with AlmaED: mentor applications. New table only. Additive and safe to run twice.
CREATE TABLE IF NOT EXISTS "mentor_applications" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "college" TEXT NOT NULL,
  "degree" TEXT NOT NULL,
  "subjects" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "classes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "experience" TEXT,
  "availability" TEXT,
  "status" TEXT NOT NULL DEFAULT 'APPLIED',
  "notes" TEXT,
  "ipHash" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "mentor_applications_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "mentor_applications_status_createdAt_idx" ON "mentor_applications"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "mentor_applications_ipHash_createdAt_idx" ON "mentor_applications"("ipHash", "createdAt");
