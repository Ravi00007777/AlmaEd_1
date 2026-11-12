-- Welcome checklist admin writes for new students and teachers, and which steps each person ticked. Additive and safe to run twice.
CREATE TABLE IF NOT EXISTS "onboarding_steps" (
  "id" TEXT NOT NULL,
  "role" TEXT NOT NULL,
  "text" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "onboarding_steps_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "onboarding_steps_role_position_idx" ON "onboarding_steps"("role", "position");
ALTER TABLE "onboarding_steps" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS "onboarding_done" (
  "stepId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "doneAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "onboarding_done_pkey" PRIMARY KEY ("stepId", "userId"),
  CONSTRAINT "onboarding_done_stepId_fkey" FOREIGN KEY ("stepId") REFERENCES "onboarding_steps"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "onboarding_done_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
ALTER TABLE "onboarding_done" ENABLE ROW LEVEL SECURITY;
