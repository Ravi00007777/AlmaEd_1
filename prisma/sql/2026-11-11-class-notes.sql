-- Teacher's notes after a class (topic covered, homework, a note for the family). One per class. Additive and safe to run twice.
CREATE TABLE IF NOT EXISTS "class_notes" (
  "classId" TEXT NOT NULL,
  "teacherId" TEXT NOT NULL,
  "covered" TEXT,
  "homework" TEXT,
  "familyNote" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "class_notes_pkey" PRIMARY KEY ("classId"),
  CONSTRAINT "class_notes_classId_fkey" FOREIGN KEY ("classId") REFERENCES "Class"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "class_notes_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
ALTER TABLE "class_notes" ENABLE ROW LEVEL SECURITY;
