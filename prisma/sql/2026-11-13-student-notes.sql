-- Admin's private note on a student. Students and teachers never see it. Additive and safe to run twice.
CREATE TABLE IF NOT EXISTS "student_notes" (
  "studentId" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "student_notes_pkey" PRIMARY KEY ("studentId")
);
ALTER TABLE "student_notes" ENABLE ROW LEVEL SECURITY;
