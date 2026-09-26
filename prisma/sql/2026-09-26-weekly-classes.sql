-- Weekly repeating classes and the teacher's WhatsApp class reminder. Additive only.
-- Apply with: npx prisma db execute --file prisma/sql/2026-09-26-weekly-classes.sql --schema prisma/schema.prisma
-- Runs in one transaction: any failure leaves the database unchanged.
BEGIN;

CREATE TABLE "WeeklySlot" (
    "id" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "weekday" INTEGER NOT NULL,
    "time" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "WeeklySlot_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "WeeklySlot_batchId_weekday_time_key" ON "WeeklySlot"("batchId", "weekday", "time");
ALTER TABLE "WeeklySlot" ADD CONSTRAINT "WeeklySlot_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "Batch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Class" ADD COLUMN "slotId" TEXT, ADD COLUMN "teacherWaRemindedAt" TIMESTAMP(3);
CREATE UNIQUE INDEX "Class_slotId_scheduledAt_key" ON "Class"("slotId", "scheduledAt");
ALTER TABLE "Class" ADD CONSTRAINT "Class_slotId_fkey" FOREIGN KEY ("slotId") REFERENCES "WeeklySlot"("id") ON DELETE SET NULL ON UPDATE CASCADE;

COMMIT;
