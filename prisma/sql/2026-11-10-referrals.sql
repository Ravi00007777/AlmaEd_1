-- Referral program: each parent's code, and the code a lead came with. Only AlmaED's own new tables
-- (parents, leads) change; nothing the WhatsApp relay uses. Additive and safe to run twice.
ALTER TABLE "parents" ADD COLUMN IF NOT EXISTS "referralCode" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "parents_referralCode_key" ON "parents"("referralCode");
ALTER TABLE "leads" ADD COLUMN IF NOT EXISTS "referralCode" TEXT;
CREATE INDEX IF NOT EXISTS "leads_referralCode_idx" ON "leads"("referralCode");
