-- Google Drive folder per batch for assignments. Additive and nullable.
-- Apply with: npx prisma db execute --file prisma/sql/2026-09-26-batch-drive-link.sql --schema prisma/schema.prisma
ALTER TABLE "Batch" ADD COLUMN "driveLink" TEXT;
