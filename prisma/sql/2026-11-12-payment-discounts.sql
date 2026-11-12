-- A discount on a fee request: the amount before it and how it was given ("10%" or "₹500"). The
-- payment's own amount is what's due after the discount. Additive and safe to run twice.
CREATE TABLE IF NOT EXISTS "payment_discounts" (
  "paymentId" TEXT NOT NULL,
  "original" DECIMAL(10,2) NOT NULL,
  "label" TEXT NOT NULL,
  "reason" TEXT,
  CONSTRAINT "payment_discounts_pkey" PRIMARY KEY ("paymentId"),
  CONSTRAINT "payment_discounts_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "Payment"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
ALTER TABLE "payment_discounts" ENABLE ROW LEVEL SECURITY;
