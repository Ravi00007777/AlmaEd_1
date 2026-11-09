-- Leads CRM (booking flow and free diagnostic). New tables only; nothing the WhatsApp relay uses changes.
-- Additive and safe to run twice.
DO $$ BEGIN
  CREATE TYPE "LeadStatus" AS ENUM ('NEW', 'CONTACTED', 'DEMO_SCHEDULED', 'DEMO_DONE', 'ENROLLED', 'LOST');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "leads" (
  "id" TEXT NOT NULL,
  "source" TEXT NOT NULL,
  "grade" TEXT,
  "board" TEXT,
  "subjects" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "goal" TEXT,
  "parentName" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "email" TEXT,
  "city" TEXT,
  "slot" TEXT,
  "status" "LeadStatus" NOT NULL DEFAULT 'NEW',
  "counsellorId" TEXT,
  "ipHash" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "leads_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "leads_status_createdAt_idx" ON "leads"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "leads_ipHash_createdAt_idx" ON "leads"("ipHash", "createdAt");

CREATE TABLE IF NOT EXISTS "lead_notes" (
  "id" TEXT NOT NULL,
  "leadId" TEXT NOT NULL,
  "authorId" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "lead_notes_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "lead_notes_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "lead_notes_leadId_createdAt_idx" ON "lead_notes"("leadId", "createdAt");
