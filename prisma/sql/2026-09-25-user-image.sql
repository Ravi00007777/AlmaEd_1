-- Profile pictures: the public URL of each user's avatar (avatars/<id>.jpg in
-- the resources bucket). Additive and nullable; null means "show initials".
-- Apply with: npx prisma db execute --file prisma/sql/2026-09-25-user-image.sql --schema prisma/schema.prisma
ALTER TABLE "User" ADD COLUMN "image" TEXT;
