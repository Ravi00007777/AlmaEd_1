-- Class topics and the batch's schedule sheet link. Additive and nullable.
-- Apply with: npx prisma db execute --file prisma/sql/2026-09-26-class-topics.sql --schema prisma/schema.prisma
ALTER TABLE "Class" ADD COLUMN "topic" TEXT;
ALTER TABLE "Batch" ADD COLUMN "scheduleSheetLink" TEXT;
