-- Personal calendars move to an "AlmaED classes" calendar AlmaEd makes in each person's account
-- (scope calendar.app.created), with encrypted tokens. Additive only: builds on
-- 2026-10-02-google-connection.sql (run that first if "GoogleConnection" doesn't exist yet).
-- First-version connections are kept as they are and skipped by the sync; run
-- scripts/cleanup-old-calendar-connections.ts --apply if their old events should be removed.
ALTER TABLE "GoogleConnection" ADD COLUMN IF NOT EXISTS "calendarId" TEXT; -- null on first-version connections, which the sync skips

-- Which calendar each event is on, so events of deleted classes can still be deleted.
ALTER TABLE "CalendarEvent" ADD COLUMN "calendarId" TEXT;
UPDATE "CalendarEvent" ce SET "calendarId" = b."googleCalendarId"
FROM "Class" c JOIN "Batch" b ON b.id = c."batchId"
WHERE c.id = ce."classId" AND ce."userId" = ''; -- batch calendar rows only

ALTER TYPE "ClassStatus" ADD VALUE IF NOT EXISTS 'REMOVED';

-- Fix for databases where the line above ran without the userId filter: first-version personal
-- rows must keep calendarId null, so the sync leaves them alone.
UPDATE "CalendarEvent" SET "calendarId" = NULL
WHERE "userId" <> '' AND "userId" NOT IN (SELECT "userId" FROM "GoogleConnection" WHERE "calendarId" IS NOT NULL);
