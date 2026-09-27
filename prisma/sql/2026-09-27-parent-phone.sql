-- A student's parent's WhatsApp number (added to the student's WhatsApp group, but their
-- messages never reach the teacher), and which parent number the relay last added to each
-- group. Additive and nullable.
-- Apply with: npx prisma db execute --file prisma/sql/2026-09-27-parent-phone.sql --schema prisma/schema.prisma
ALTER TABLE "User" ADD COLUMN "parentPhone" TEXT;
ALTER TABLE "WaConversation" ADD COLUMN "parentJidAdded" TEXT;
