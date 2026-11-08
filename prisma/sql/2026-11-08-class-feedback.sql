-- Students' star ratings of their classes (student dashboard → "How was your class?"). Additive and safe to run twice.
CREATE TABLE IF NOT EXISTS "ClassFeedback" (
  "id" TEXT NOT NULL,
  "classId" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "stars" INTEGER NOT NULL,
  "comment" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ClassFeedback_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ClassFeedback_classId_fkey" FOREIGN KEY ("classId") REFERENCES "Class"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ClassFeedback_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "ClassFeedback_classId_studentId_key" ON "ClassFeedback"("classId", "studentId");
