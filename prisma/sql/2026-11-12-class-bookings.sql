-- A student asks for an extra class in their 1:1 batch at a free time of their teacher; the teacher or admin approves. Additive and safe to run twice.
CREATE TABLE IF NOT EXISTS "class_bookings" (
  "id" TEXT NOT NULL,
  "batchId" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "at" TIMESTAMP(3) NOT NULL,
  "note" TEXT,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "class_bookings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "class_bookings_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "Batch"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "class_bookings_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "class_bookings_status_at_idx" ON "class_bookings"("status", "at");
ALTER TABLE "class_bookings" ENABLE ROW LEVEL SECURITY;
