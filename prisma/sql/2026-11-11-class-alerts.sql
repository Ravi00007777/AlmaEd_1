-- Which extra class reminders (1d, 1h, 10m before) went out, per class and time, so each goes once. Additive and safe to run twice.
CREATE TABLE IF NOT EXISTS "class_alerts_sent" (
  "classId" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "at" TIMESTAMP(3) NOT NULL,
  "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "class_alerts_sent_pkey" PRIMARY KEY ("classId", "kind", "at"),
  CONSTRAINT "class_alerts_sent_classId_fkey" FOREIGN KEY ("classId") REFERENCES "Class"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
ALTER TABLE "class_alerts_sent" ENABLE ROW LEVEL SECURITY;
