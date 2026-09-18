-- WhatsApp relay: additive schema change + backfill.
-- Only ADD COLUMN / CREATE INDEX / UPDATE of the new columns. Nothing is
-- dropped, renamed or retyped, so the currently deployed app keeps working.
-- Apply with: npx prisma db execute --file prisma/sql/2026-09-17-whatsapp-relay.sql --schema prisma/schema.prisma
-- Runs in one transaction: any failure leaves the database unchanged.

BEGIN;

-- 1. New columns ------------------------------------------------------------

ALTER TABLE "User" ADD COLUMN "waJid" TEXT;

ALTER TABLE "Batch" ADD COLUMN "tag" TEXT;

ALTER TABLE "BatchStudent" ADD COLUMN "tag" TEXT;

ALTER TABLE "Class"
  ADD COLUMN "resultSentAt" TIMESTAMP(3),
  ADD COLUMN "notesReminderCount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "resultReminderCount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "needsFollowup" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "DoubtMessage"
  ADD COLUMN "waInId" TEXT,
  ADD COLUMN "waOutId" TEXT;

-- 2. Backfill ---------------------------------------------------------------

-- WhatsApp JID from phone: keep digits; a bare 10-digit number gets India's 91.
-- Phones that don't end up 11-15 digits stay NULL (admin fixes them in the UI).
UPDATE "User" u
SET "waJid" = n.digits || '@s.whatsapp.net'
FROM (
  SELECT id,
         CASE WHEN length(d) = 10 THEN '91' || d ELSE d END AS digits
  FROM (SELECT id, regexp_replace(phone, '\D', '', 'g') AS d FROM "User" WHERE phone IS NOT NULL) s
) n
WHERE u.id = n.id AND length(n.digits) BETWEEN 11 AND 15;

-- Batch tag: batch name lowercased, letters/digits only, max 18 chars.
-- Clashes within one teacher get -2, -3 ... in creation order.
UPDATE "Batch" b
SET tag = t.tag
FROM (
  SELECT id,
         base || CASE WHEN rn = 1 THEN '' ELSE '-' || rn END AS tag
  FROM (
    SELECT id,
           COALESCE(NULLIF(left(lower(regexp_replace(name, '[^a-zA-Z0-9]', '', 'g')), 18), ''), 'batch') AS base,
           row_number() OVER (
             PARTITION BY "teacherId",
                          COALESCE(NULLIF(left(lower(regexp_replace(name, '[^a-zA-Z0-9]', '', 'g')), 18), ''), 'batch')
             ORDER BY "createdAt", id) AS rn
    FROM "Batch"
  ) x
) t
WHERE b.id = t.id;

-- Student tag per batch membership: student's first name, lowercased.
-- Must be unique across a teacher's batches AND across a parent's children's
-- batches. Numbering clashes globally (-2, -3 ...) guarantees both at once.
-- ponytail: common names get higher suffixes; admin can rename in the UI,
-- where the per-teacher/per-parent check allows shorter tags.
-- "result"/"list" are reserved keywords and become "student".
UPDATE "BatchStudent" bs
SET tag = t.tag
FROM (
  SELECT id,
         base || CASE WHEN rn = 1 THEN '' ELSE '-' || rn END AS tag
  FROM (
    SELECT bs.id,
           b.base,
           row_number() OVER (PARTITION BY b.base ORDER BY bs."createdAt", bs.id) AS rn
    FROM "BatchStudent" bs
    JOIN LATERAL (
      SELECT CASE WHEN f IN ('', 'result', 'list') THEN 'student' ELSE f END AS base
      FROM "Batch" ba,
           LATERAL (SELECT left(lower(regexp_replace(split_part(trim(u.name), ' ', 1), '[^a-zA-Z0-9_-]', '', 'g')), 18) AS f
                    FROM "User" u WHERE u.id = bs."studentId") n
      WHERE ba.id = bs."batchId"
    ) b ON true
  ) x
) t
WHERE bs.id = t.id;

-- 3. Indexes (after backfill, so a clash would fail loudly here) -------------

CREATE INDEX "User_waJid_idx" ON "User"("waJid");
CREATE UNIQUE INDEX "Batch_teacherId_tag_key" ON "Batch"("teacherId", "tag");
CREATE UNIQUE INDEX "BatchStudent_batchId_tag_key" ON "BatchStudent"("batchId", "tag");
CREATE UNIQUE INDEX "DoubtMessage_waInId_key" ON "DoubtMessage"("waInId");
CREATE INDEX "DoubtMessage_waOutId_idx" ON "DoubtMessage"("waOutId");

COMMIT;
