-- Subjects each teacher teaches (Admin → Teachers → a teacher), to find a free teacher by subject on
-- Admin → Availability (like Wise's instructor tags). New table only.
CREATE TABLE IF NOT EXISTS teacher_subjects (
  "teacherId" TEXT NOT NULL,
  subject     TEXT NOT NULL,
  PRIMARY KEY ("teacherId", subject)
);
