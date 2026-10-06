-- WhatsApp schedule messages waiting for the relay. Additive only.
CREATE TABLE IF NOT EXISTS "WaNotice" (
  "id" TEXT PRIMARY KEY,
  "batchId" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "waMessageId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "WaNotice_waMessageId_idx" ON "WaNotice"("waMessageId");
