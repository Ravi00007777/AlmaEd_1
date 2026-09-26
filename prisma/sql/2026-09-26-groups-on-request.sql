-- WhatsApp groups are made only when admin asks, not when a batch is created. Additive only;
-- existing groups are unaffected.
-- Apply with: npx prisma db execute --file prisma/sql/2026-09-26-groups-on-request.sql --schema prisma/schema.prisma
ALTER TABLE "WaConversation" ADD COLUMN "wantsNewGroup" BOOLEAN NOT NULL DEFAULT false;
