-- Personal calendars move to an "AlmaED classes" calendar AlmaEd makes in each person's account
-- (scope calendar.app.created), with encrypted tokens. Connections from before (primary calendar,
-- plaintext token) never reached main; they are dropped and those people connect again.
DELETE FROM "CalendarEvent" WHERE "userId" <> '';
DELETE FROM "GoogleConnection";
ALTER TABLE "GoogleConnection" ADD COLUMN "calendarId" TEXT NOT NULL;

-- Which calendar each event is on, so events of deleted classes can still be deleted.
ALTER TABLE "CalendarEvent" ADD COLUMN "calendarId" TEXT;
UPDATE "CalendarEvent" ce SET "calendarId" = b."googleCalendarId"
FROM "Class" c JOIN "Batch" b ON b.id = c."batchId"
WHERE c.id = ce."classId";

ALTER TYPE "ClassStatus" ADD VALUE IF NOT EXISTS 'REMOVED';
