-- AI revision cards made from a class's notes ("what we covered"), shown to its students. Additive and safe to run twice.
CREATE TABLE IF NOT EXISTS "revision_cards" (
  "classId" TEXT NOT NULL,
  "cards" JSONB NOT NULL,
  "fromText" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "revision_cards_pkey" PRIMARY KEY ("classId"),
  CONSTRAINT "revision_cards_classId_fkey" FOREIGN KEY ("classId") REFERENCES "Class"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
ALTER TABLE "revision_cards" ENABLE ROW LEVEL SECURITY;
