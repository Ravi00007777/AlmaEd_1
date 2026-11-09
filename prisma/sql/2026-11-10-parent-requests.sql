-- Parent requests: reschedule, leave, ticket, mentor change. New table only. Additive and safe to run twice.
CREATE TABLE IF NOT EXISTS "parent_requests" (
  "id" TEXT NOT NULL,
  "parentId" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "classId" TEXT,
  "fromDate" TIMESTAMP(3),
  "toDate" TIMESTAMP(3),
  "status" TEXT NOT NULL DEFAULT 'OPEN',
  "adminReply" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "parent_requests_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "parent_requests_status_createdAt_idx" ON "parent_requests"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "parent_requests_parentId_createdAt_idx" ON "parent_requests"("parentId", "createdAt");
