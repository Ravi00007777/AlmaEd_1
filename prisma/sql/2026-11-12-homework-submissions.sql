-- A student's answer to an assignment, and the teacher's marks and comment. Additive and safe to run twice.
CREATE TABLE IF NOT EXISTS "homework_submissions" (
  "id" TEXT NOT NULL,
  "resourceId" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "answer" TEXT,
  "fileUrl" TEXT,
  "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "marks" INTEGER,
  "maxMarks" INTEGER,
  "comment" TEXT,
  "markedAt" TIMESTAMP(3),
  CONSTRAINT "homework_submissions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "homework_submissions_resourceId_fkey" FOREIGN KEY ("resourceId") REFERENCES "Resource"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "homework_submissions_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "homework_submissions_resourceId_studentId_key" ON "homework_submissions"("resourceId", "studentId");
ALTER TABLE "homework_submissions" ENABLE ROW LEVEL SECURITY;
