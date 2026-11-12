-- When a fee request is due (IST midnight of that day). Fee reminders start the day after it.
-- Additive and safe to run twice.
CREATE TABLE IF NOT EXISTS "payment_due_dates" (
  "paymentId" TEXT NOT NULL,
  "dueAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "payment_due_dates_pkey" PRIMARY KEY ("paymentId"),
  CONSTRAINT "payment_due_dates_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "Payment"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
ALTER TABLE "payment_due_dates" ENABLE ROW LEVEL SECURITY;
