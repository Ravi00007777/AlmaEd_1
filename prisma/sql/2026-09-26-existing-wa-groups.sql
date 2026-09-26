-- Link a student's existing WhatsApp group instead of making a new one. Additive only.
-- Apply with: npx prisma db execute --file prisma/sql/2026-09-26-existing-wa-groups.sql --schema prisma/schema.prisma
ALTER TABLE "WaConversation"
  ADD COLUMN "studentGroupInvite" TEXT,
  ADD COLUMN "existingGroup" BOOLEAN NOT NULL DEFAULT false;
