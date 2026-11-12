-- Batch discussion board: posts and replies by the batch's teacher and students. Additive and safe to run twice.
CREATE TABLE IF NOT EXISTS "batch_posts" (
  "id" TEXT NOT NULL,
  "batchId" TEXT NOT NULL,
  "authorId" TEXT NOT NULL,
  "parentId" TEXT,
  "body" TEXT NOT NULL,
  "pinned" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "batch_posts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "batch_posts_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "Batch"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "batch_posts_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "batch_posts_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "batch_posts"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "batch_posts_batchId_createdAt_idx" ON "batch_posts"("batchId", "createdAt");
ALTER TABLE "batch_posts" ENABLE ROW LEVEL SECURITY;
