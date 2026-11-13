-- Agreements for teachers too: which side an agreement is for. Existing ones are the student
-- agreement. Additive and safe to run twice (agreements is not a relay table).
ALTER TABLE "agreements" ADD COLUMN IF NOT EXISTS "audience" TEXT NOT NULL DEFAULT 'STUDENT';
