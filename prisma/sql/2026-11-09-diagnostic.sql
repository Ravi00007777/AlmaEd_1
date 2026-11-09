-- Free diagnostic test: question bank and attempts. New tables only. Additive and safe to run twice.
CREATE TABLE IF NOT EXISTS "diagnostic_questions" (
  "id" TEXT NOT NULL,
  "grade" TEXT NOT NULL,
  "subject" TEXT NOT NULL,
  "skill" TEXT NOT NULL,
  "prompt" TEXT NOT NULL,
  "options" TEXT[] NOT NULL,
  "answerIndex" INTEGER NOT NULL,
  "isSample" BOOLEAN NOT NULL DEFAULT false,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "diagnostic_questions_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "diagnostic_questions_grade_subject_active_idx" ON "diagnostic_questions"("grade", "subject", "active");

CREATE TABLE IF NOT EXISTS "diagnostic_attempts" (
  "id" TEXT NOT NULL,
  "token" TEXT NOT NULL,
  "grade" TEXT NOT NULL,
  "subject" TEXT NOT NULL,
  "questionIds" TEXT[] NOT NULL,
  "answers" INTEGER[] NOT NULL DEFAULT ARRAY[]::INTEGER[],
  "score" INTEGER,
  "skillScores" JSONB,
  "durationSec" INTEGER,
  "submittedAt" TIMESTAMP(3),
  "leadId" TEXT,
  "ipHash" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "diagnostic_attempts_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "diagnostic_attempts_token_key" ON "diagnostic_attempts"("token");
CREATE INDEX IF NOT EXISTS "diagnostic_attempts_ipHash_createdAt_idx" ON "diagnostic_attempts"("ipHash", "createdAt");

-- SAMPLE questions (Class 5 Maths), clearly marked, for the owner to replace in Admin -> Diagnostic.
-- Inserted only once (fixed ids).
INSERT INTO "diagnostic_questions" ("id", "grade", "subject", "skill", "prompt", "options", "answerIndex", "isSample") VALUES
  ('sample-5m-1', '5', 'Maths', 'RECALL', '[Sample] In the fraction 3/8, what is 8 called?', ARRAY['Numerator', 'Denominator', 'Quotient', 'Remainder'], 1, true),
  ('sample-5m-2', '5', 'Maths', 'RECALL', '[Sample] What is 7 × 8?', ARRAY['54', '56', '58', '64'], 1, true),
  ('sample-5m-3', '5', 'Maths', 'UNDERSTANDING', '[Sample] Which fraction is the same as 1/2?', ARRAY['2/3', '3/6', '2/5', '1/4'], 1, true),
  ('sample-5m-4', '5', 'Maths', 'UNDERSTANDING', '[Sample] Which is bigger: 1/3 or 1/5?', ARRAY['1/3', '1/5', 'They are equal', 'Cannot say'], 0, true),
  ('sample-5m-5', '5', 'Maths', 'APPLICATION', '[Sample] A ribbon 120 cm long is cut into 4 equal pieces. How long is each piece?', ARRAY['24 cm', '30 cm', '40 cm', '116 cm'], 1, true),
  ('sample-5m-6', '5', 'Maths', 'APPLICATION', '[Sample] Riya had 24 sweets and gave away 1/3 of them. How many did she give away?', ARRAY['3', '6', '8', '12'], 2, true),
  ('sample-5m-7', '5', 'Maths', 'REASONING', '[Sample] What comes next: 2, 6, 18, 54, …?', ARRAY['108', '162', '72', '60'], 1, true),
  ('sample-5m-8', '5', 'Maths', 'REASONING', '[Sample] A number is even, between 10 and 20, and divisible by 3 and 4. What is it?', ARRAY['12', '16', '18', '14'], 0, true)
ON CONFLICT ("id") DO NOTHING;
