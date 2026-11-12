-- Siblings: students with the same familyId. Each child keeps their own login; their Family page
-- shows the others' classes and fees. Additive and safe to run twice.
CREATE TABLE IF NOT EXISTS "family_members" (
  "studentId" TEXT NOT NULL,
  "familyId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "family_members_pkey" PRIMARY KEY ("studentId")
);
CREATE INDEX IF NOT EXISTS "family_members_familyId_idx" ON "family_members"("familyId");
ALTER TABLE "family_members" ENABLE ROW LEVEL SECURITY;
