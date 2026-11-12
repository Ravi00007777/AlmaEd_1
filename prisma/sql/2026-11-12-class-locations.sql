-- An in-person class: where it happens, instead of the Meet link. Additive and safe to run twice.
CREATE TABLE IF NOT EXISTS "class_locations" (
  "classId" TEXT NOT NULL,
  "address" TEXT NOT NULL,
  CONSTRAINT "class_locations_pkey" PRIMARY KEY ("classId"),
  CONSTRAINT "class_locations_classId_fkey" FOREIGN KEY ("classId") REFERENCES "Class"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
ALTER TABLE "class_locations" ENABLE ROW LEVEL SECURITY;
