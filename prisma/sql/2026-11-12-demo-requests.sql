-- Demo requests from the public /book page; admin books the real demo from them. Additive and safe to run twice.
CREATE TABLE IF NOT EXISTS "demo_requests" (
  "id" TEXT NOT NULL,
  "studentName" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "email" TEXT,
  "grade" TEXT,
  "note" TEXT,
  "slot" TIMESTAMP(3),
  "status" TEXT NOT NULL DEFAULT 'NEW',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "demo_requests_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "demo_requests_status_createdAt_idx" ON "demo_requests"("status", "createdAt");
ALTER TABLE "demo_requests" ENABLE ROW LEVEL SECURITY;
