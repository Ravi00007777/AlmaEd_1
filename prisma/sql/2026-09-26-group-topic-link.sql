-- Tracks the assignments Drive link last written into each student group's WhatsApp
-- description. Additive and nullable.
-- Apply with: npx prisma db execute --file prisma/sql/2026-09-26-group-topic-link.sql --schema prisma/schema.prisma
ALTER TABLE "WaConversation" ADD COLUMN "groupTopicLink" TEXT;
