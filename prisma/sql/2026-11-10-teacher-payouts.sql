-- Teacher payouts: a per-class rate for each teacher, and each month's payout once admin marks it paid. Additive and safe to run twice.
CREATE TABLE IF NOT EXISTS "teacher_pay_rates" (
  "teacherId" TEXT NOT NULL,
  "perClass" INTEGER NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "teacher_pay_rates_pkey" PRIMARY KEY ("teacherId"),
  CONSTRAINT "teacher_pay_rates_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE TABLE IF NOT EXISTS "teacher_payouts" (
  "id" TEXT NOT NULL,
  "teacherId" TEXT NOT NULL,
  "month" TEXT NOT NULL,
  "classes" INTEGER NOT NULL,
  "amount" INTEGER NOT NULL,
  "paidAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "recordedById" TEXT NOT NULL,
  CONSTRAINT "teacher_payouts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "teacher_payouts_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "teacher_payouts_teacherId_month_key" ON "teacher_payouts"("teacherId", "month");
