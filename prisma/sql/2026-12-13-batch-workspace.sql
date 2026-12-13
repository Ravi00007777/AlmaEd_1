-- The Zoom dashboard (lib/workspace.ts): each batch belongs to one admin dashboard and one class
-- platform. Additive: every existing batch stays in the main dashboard on Google Meet.
ALTER TABLE "Batch" ADD COLUMN IF NOT EXISTS "workspace" TEXT NOT NULL DEFAULT 'main';
ALTER TABLE "Batch" ADD COLUMN IF NOT EXISTS "platform" TEXT NOT NULL DEFAULT 'google_meet';
CREATE INDEX IF NOT EXISTS "Batch_workspace_idx" ON "Batch" ("workspace");

-- Admin's choice (2026-12-13): Vishwas Sir's batch moves to the Zoom dashboard, on Zoom. Its Zoom
-- join link replaces the Meet link on its batch page (Settings, Links) once admin pastes it.
UPDATE "Batch" SET "workspace" = 'zoom', "platform" = 'zoom' WHERE "name" = 'VishwasSir' AND "archivedAt" IS NULL;
