-- Reminder emails sent for an unpaid fee request (lib/fee-reminders.ts). Additive and safe to run twice.
CREATE TABLE IF NOT EXISTS "payment_reminders" (
  "id" TEXT NOT NULL,
  "paymentId" TEXT NOT NULL,
  "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "payment_reminders_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "payment_reminders_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "Payment"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "payment_reminders_paymentId_idx" ON "payment_reminders"("paymentId");
ALTER TABLE "payment_reminders" ENABLE ROW LEVEL SECURITY;
