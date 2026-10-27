-- Free 7-day trial accounts (public sign-up at /register, AI classes only): when the trial ends.
-- Null for every account admin creates. Additive and safe to run twice.
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "trialEndsAt" TIMESTAMP(3);
