-- AI general classes (/student/ai-general): sessions, doubts (text only), progress, practice attempts
-- (hint ladder), mastery, founding cohorts, parental consent, seat requests and weekly summaries.
-- Additive only: new tables, nothing existing changes. Run once in Supabase's SQL editor before turning
-- AI_CLASSES_ENABLED on.
CREATE TABLE IF NOT EXISTS "ai_class_sessions" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),
    CONSTRAINT "ai_class_sessions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "ai_class_turns" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "beatId" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "flagged" BOOLEAN NOT NULL DEFAULT false,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ai_class_turns_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ai_class_turns_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "ai_class_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "ai_class_progress" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "lastBeatId" TEXT NOT NULL,
    "checks" JSONB NOT NULL DEFAULT '{}',
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ai_class_progress_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ai_class_sessions_studentId_startedAt_idx" ON "ai_class_sessions"("studentId", "startedAt");
CREATE INDEX IF NOT EXISTS "ai_class_turns_studentId_createdAt_idx" ON "ai_class_turns"("studentId", "createdAt");
CREATE INDEX IF NOT EXISTS "ai_class_turns_flagged_createdAt_idx" ON "ai_class_turns"("flagged", "createdAt");
CREATE UNIQUE INDEX IF NOT EXISTS "ai_class_progress_studentId_lessonId_key" ON "ai_class_progress"("studentId", "lessonId");

CREATE TABLE IF NOT EXISTS "ai_class_attempts" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "conceptId" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "hintLevel" INTEGER NOT NULL DEFAULT 0,
    "solved" BOOLEAN NOT NULL DEFAULT false,
    "revealed" BOOLEAN NOT NULL DEFAULT false,
    "misconceptions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "answers" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "ai_class_attempts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "ai_class_mastery" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "conceptId" TEXT NOT NULL,
    "p" DOUBLE PRECISION NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ai_class_mastery_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "ai_class_cohorts" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_class_cohorts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "ai_class_cohort_members" (
    "id" TEXT NOT NULL,
    "cohortId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "addedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_class_cohort_members_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ai_class_cohort_members_cohortId_fkey" FOREIGN KEY ("cohortId") REFERENCES "ai_class_cohorts"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "ai_class_consents" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "parentName" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_class_consents_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "ai_class_seat_requests" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "note" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedAt" TIMESTAMP(3),

    CONSTRAINT "ai_class_seat_requests_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "ai_class_summaries" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "weekStart" TIMESTAMP(3) NOT NULL,
    "text" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "approvedBy" TEXT,
    "approvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_class_summaries_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ai_class_attempts_studentId_startedAt_idx" ON "ai_class_attempts"("studentId", "startedAt");

CREATE INDEX IF NOT EXISTS "ai_class_attempts_conceptId_finishedAt_idx" ON "ai_class_attempts"("conceptId", "finishedAt");

CREATE UNIQUE INDEX IF NOT EXISTS "ai_class_mastery_studentId_lessonId_conceptId_key" ON "ai_class_mastery"("studentId", "lessonId", "conceptId");

CREATE INDEX IF NOT EXISTS "ai_class_cohort_members_studentId_idx" ON "ai_class_cohort_members"("studentId");

CREATE UNIQUE INDEX IF NOT EXISTS "ai_class_cohort_members_cohortId_studentId_key" ON "ai_class_cohort_members"("cohortId", "studentId");

CREATE INDEX IF NOT EXISTS "ai_class_consents_studentId_idx" ON "ai_class_consents"("studentId");

CREATE INDEX IF NOT EXISTS "ai_class_seat_requests_status_createdAt_idx" ON "ai_class_seat_requests"("status", "createdAt");

CREATE UNIQUE INDEX IF NOT EXISTS "ai_class_summaries_studentId_weekStart_key" ON "ai_class_summaries"("studentId", "weekStart");
