-- Activity log: who moved or cancelled classes, marked payments, decided reschedules, etc. Additive and safe to run twice.
CREATE TABLE IF NOT EXISTS "activity_log" (
  "id" TEXT NOT NULL,
  "actorId" TEXT,
  "kind" TEXT NOT NULL,
  "text" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "activity_log_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "activity_log_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "activity_log_createdAt_idx" ON "activity_log"("createdAt");
ALTER TABLE "activity_log" ENABLE ROW LEVEL SECURITY;
