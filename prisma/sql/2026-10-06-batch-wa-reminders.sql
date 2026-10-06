-- Per-batch switch for WhatsApp class reminders (admin's "Send reminders" button). Additive only.
ALTER TABLE "Batch" ADD COLUMN IF NOT EXISTS "waReminders" BOOLEAN NOT NULL DEFAULT false;
