-- Removing a batch archives it and has the relay empty and leave its WhatsApp groups. Additive only.
-- Apply with: npx prisma db execute --file prisma/sql/2026-09-30-remove-batch.sql --schema prisma/schema.prisma
ALTER TABLE "Batch" ADD COLUMN "archivedAt" TIMESTAMP(3);
ALTER TABLE "WaConversation" ADD COLUMN "removeGroup" BOOLEAN NOT NULL DEFAULT false;
