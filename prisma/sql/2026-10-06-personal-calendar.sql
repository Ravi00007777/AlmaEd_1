-- Personal calendars move to an "AlmaED classes" calendar AlmaEd makes in each person's account
-- (scope calendar.app.created), with encrypted tokens. Connections from before (primary calendar,
-- plaintext token) are dropped and those people connect again. Run
-- scripts/cleanup-old-calendar-connections.ts --apply FIRST, so their old events are deleted from
-- their calendars; anything it couldn't clean is dropped here regardless.
DELETE FROM "CalendarEvent" WHERE "userId" <> '';
DELETE FROM "GoogleConnection";
ALTER TABLE "GoogleConnection" ADD COLUMN "calendarId" TEXT NOT NULL;

-- Which calendar each event is on, so events of deleted classes can still be deleted.
ALTER TABLE "CalendarEvent" ADD COLUMN "calendarId" TEXT;
UPDATE "CalendarEvent" ce SET "calendarId" = b."googleCalendarId"
FROM "Class" c JOIN "Batch" b ON b.id = c."batchId"
WHERE c.id = ce."classId";

ALTER TYPE "ClassStatus" ADD VALUE IF NOT EXISTS 'REMOVED';
