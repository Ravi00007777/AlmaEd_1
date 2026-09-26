-- Extra notification emails per user (up to 3, enforced by the app). Additive:
-- existing users get an empty list; login and password reset still use "email".
-- Apply with: npx prisma db execute --file prisma/sql/2026-09-26-alt-emails.sql --schema prisma/schema.prisma
ALTER TABLE "User" ADD COLUMN "altEmails" TEXT[] NOT NULL DEFAULT '{}';
