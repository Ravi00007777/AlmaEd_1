-- Each class can have its own Google Meet link (from the schedule sheet or typed by admin);
-- null keeps using the batch's link. Additive and nullable.
-- Apply with: npx prisma db execute --file prisma/sql/2026-09-26-class-meet-link.sql --schema prisma/schema.prisma
ALTER TABLE "Class" ADD COLUMN "meetLink" TEXT;
