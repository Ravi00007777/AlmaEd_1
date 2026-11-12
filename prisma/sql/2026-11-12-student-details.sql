-- Extra details about a student (school, class, board, parent's name), filled in by the student or parent. Additive and safe to run twice.
CREATE TABLE IF NOT EXISTS "student_details" (
  "studentId" TEXT NOT NULL,
  "school" TEXT,
  "grade" TEXT,
  "board" TEXT,
  "parentName" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "student_details_pkey" PRIMARY KEY ("studentId"),
  CONSTRAINT "student_details_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
ALTER TABLE "student_details" ENABLE ROW LEVEL SECURITY;
