-- Who taught each class, as admin marks it on the batch page (Classes taken). Additive and safe to run twice.
ALTER TABLE "Class" ADD COLUMN IF NOT EXISTS "takenById" TEXT;
DO $$ BEGIN
  ALTER TABLE "Class" ADD CONSTRAINT "Class_takenById_fkey" FOREIGN KEY ("takenById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
