-- One Google Calendar per batch, shared with its teacher and families. Additive only.
-- Apply against the live database the site and relay use.
ALTER TABLE "Batch" ADD COLUMN "googleCalendarId" TEXT;
