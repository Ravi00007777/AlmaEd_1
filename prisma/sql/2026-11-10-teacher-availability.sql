-- Teacher availability: weekly free hours a teacher marks; admin finds who is free for a class time. Additive and safe to run twice.
CREATE TABLE IF NOT EXISTS "teacher_availability" (
  "id" TEXT NOT NULL,
  "teacherId" TEXT NOT NULL,
  "weekday" INTEGER NOT NULL,
  "start" TEXT NOT NULL,
  "end" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "teacher_availability_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "teacher_availability_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "teacher_availability_weekday_idx" ON "teacher_availability"("weekday");
