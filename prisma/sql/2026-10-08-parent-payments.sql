-- Parents see their payments on a Fees page and can tap "I've paid" (with an optional UPI
-- reference); admin then marks the payment received. Additive only: two nullable columns.
-- Run this before deploying the code that reads them.
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "parentPaidAt" TIMESTAMP(3);
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "parentReference" TEXT;
