-- Self-paced courses: admin's YouTube lessons in order, and which lessons each student finished. Additive and safe to run twice.
CREATE TABLE IF NOT EXISTS "courses" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "price" INTEGER,
  "published" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "courses_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "courses" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS "course_lessons" (
  "id" TEXT NOT NULL,
  "courseId" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "title" TEXT NOT NULL,
  "videoId" TEXT NOT NULL,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "course_lessons_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "course_lessons_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "course_lessons_courseId_position_idx" ON "course_lessons"("courseId", "position");
ALTER TABLE "course_lessons" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS "course_progress" (
  "lessonId" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "doneAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "course_progress_pkey" PRIMARY KEY ("lessonId", "studentId"),
  CONSTRAINT "course_progress_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "course_lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "course_progress_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
ALTER TABLE "course_progress" ENABLE ROW LEVEL SECURITY;
