-- Teacher leaves and institute holidays (whole IST days, "YYYY-MM-DD"). Additive and safe to run twice.
CREATE TABLE IF NOT EXISTS "teacher_leaves" (
  "id" TEXT NOT NULL,
  "teacherId" TEXT NOT NULL,
  "from" TEXT NOT NULL,
  "to" TEXT NOT NULL,
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "teacher_leaves_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "teacher_leaves_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "teacher_leaves_to_idx" ON "teacher_leaves"("to");
ALTER TABLE "teacher_leaves" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS "holidays" (
  "id" TEXT NOT NULL,
  "date" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "holidays_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "holidays_date_key" ON "holidays"("date");
ALTER TABLE "holidays" ENABLE ROW LEVEL SECURITY;
