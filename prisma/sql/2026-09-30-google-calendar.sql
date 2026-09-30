-- Google Calendar invites for classes: the connection token, and which event carries which class
-- for which person. Additive only.
-- Apply with (against the live database the site and relay use):
--   psql "$DATABASE_URL" -f prisma/sql/2026-09-30-google-calendar.sql
CREATE TABLE "AppSetting" (
  "key" TEXT PRIMARY KEY,
  "value" TEXT NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE TABLE "CalendarEvent" (
  "id" TEXT PRIMARY KEY,
  "classId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "eventId" TEXT NOT NULL,
  "hash" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE UNIQUE INDEX "CalendarEvent_classId_userId_key" ON "CalendarEvent"("classId", "userId");
