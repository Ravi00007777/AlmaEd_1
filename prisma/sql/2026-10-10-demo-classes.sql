-- Demo classes (admin → Demo classes): demo teachers and one-off demo classes. Additive only.
-- Run this before deploying the code that uses them.
CREATE TABLE IF NOT EXISTS "DemoTeacher" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "name" TEXT NOT NULL,
  "email" TEXT,
  "phone" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "DemoClass" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "scheduledAt" TIMESTAMP(3) NOT NULL,
  "topic" TEXT,
  "meetLink" TEXT NOT NULL,
  "status" "ClassStatus" NOT NULL DEFAULT 'SCHEDULED',
  "teacherId" TEXT NOT NULL REFERENCES "DemoTeacher"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "studentId" TEXT REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  "studentName" TEXT,
  "studentEmail" TEXT,
  "studentPhone" TEXT,
  "parentPhone" TEXT,
  "reminderSentAt" TIMESTAMP(3),
  "waConfirmedAt" TIMESTAMP(3),
  "waRemindedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "DemoClass_scheduledAt_idx" ON "DemoClass"("scheduledAt");
