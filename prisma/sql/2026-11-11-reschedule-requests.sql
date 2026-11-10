-- Reschedule requests: a student or teacher asks to move a class; the teacher or admin approves. Additive and safe to run twice.
CREATE TABLE IF NOT EXISTS "reschedule_requests" (
  "id" TEXT NOT NULL,
  "classId" TEXT NOT NULL,
  "requestedById" TEXT NOT NULL,
  "newAt" TIMESTAMP(3) NOT NULL,
  "reason" TEXT,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "decidedById" TEXT,
  "decidedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "reschedule_requests_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "reschedule_requests_classId_fkey" FOREIGN KEY ("classId") REFERENCES "Class"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "reschedule_requests_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "reschedule_requests_status_createdAt_idx" ON "reschedule_requests"("status", "createdAt");
ALTER TABLE "reschedule_requests" ENABLE ROW LEVEL SECURITY;
