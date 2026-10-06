-- Personal calendars move to an "AlmaED classes" calendar AlmaEd makes in each person's account
-- (scope calendar.app.created), with encrypted tokens. Additive only: builds on
-- 2026-10-02-google-connection.sql (run that first if "GoogleConnection" doesn't exist yet).
-- Adding calendarId fails if old-style connections exist; run
-- scripts/cleanup-old-calendar-connections.ts --apply first in that case.
ALTER TABLE "GoogleConnection" ADD COLUMN "calendarId" TEXT NOT NULL;

-- Which calendar each event is on, so events of deleted classes can still be deleted.
ALTER TABLE "CalendarEvent" ADD COLUMN "calendarId" TEXT;
UPDATE "CalendarEvent" ce SET "calendarId" = b."googleCalendarId"
FROM "Class" c JOIN "Batch" b ON b.id = c."batchId"
WHERE c.id = ce."classId";

ALTER TYPE "ClassStatus" ADD VALUE IF NOT EXISTS 'REMOVED';
