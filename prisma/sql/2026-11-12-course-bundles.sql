-- Courses grouped into bundles on the public /courses page: an optional bundle name per course.
-- `courses` is the site's own table (not the relay's). Additive and safe to run twice.
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "bundle" TEXT;
