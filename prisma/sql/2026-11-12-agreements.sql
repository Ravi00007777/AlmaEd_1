-- The student agreement admin writes (each save is a new version) and who agreed to which version. Additive and safe to run twice.
CREATE TABLE IF NOT EXISTS "agreements" (
  "id" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "agreements_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "agreements_createdAt_idx" ON "agreements"("createdAt");
ALTER TABLE "agreements" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS "agreement_acceptances" (
  "agreementId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "acceptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "agreement_acceptances_pkey" PRIMARY KEY ("agreementId", "userId"),
  CONSTRAINT "agreement_acceptances_agreementId_fkey" FOREIGN KEY ("agreementId") REFERENCES "agreements"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "agreement_acceptances_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
ALTER TABLE "agreement_acceptances" ENABLE ROW LEVEL SECURITY;
