-- Doubt chat <-> WhatsApp. The relay sends a teacher's doubt messages and new
-- resources to the student's WhatsApp group, and saves the student's group
-- messages into the doubt thread. waMessageId records the WhatsApp message on
-- each row: NULL on a teacher message or resource means "not sent yet", and
-- its uniqueness makes a repeated webhook for the same inbound message a no-op.
-- Additive only. Existing rows are marked as already handled, so switching this
-- on never replays old messages to WhatsApp.
-- Apply with: npx prisma db execute --file prisma/sql/2026-09-24-doubts-whatsapp.sql --schema prisma/schema.prisma
-- Runs in one transaction: any failure leaves the database unchanged.

BEGIN;

ALTER TABLE "DoubtMessage" ADD COLUMN "waMessageId" TEXT;
CREATE UNIQUE INDEX "DoubtMessage_waMessageId_key" ON "DoubtMessage"("waMessageId");
UPDATE "DoubtMessage" SET "waMessageId" = 'legacy:' || id;

ALTER TABLE "Resource" ADD COLUMN "waMessageId" TEXT;
CREATE UNIQUE INDEX "Resource_waMessageId_key" ON "Resource"("waMessageId");
UPDATE "Resource" SET "waMessageId" = 'legacy:' || id;

COMMIT;
