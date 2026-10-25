-- The "starts in 2 minutes" class reminder: when it was emailed (the site) and sent on WhatsApp (the relay).
-- Additive and safe to run twice.
ALTER TABLE "Class" ADD COLUMN IF NOT EXISTS "lastCallSentAt" TIMESTAMP(3);
ALTER TABLE "Class" ADD COLUMN IF NOT EXISTS "lastCallWaAt" TIMESTAMP(3);
