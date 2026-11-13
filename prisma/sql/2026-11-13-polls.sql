-- Polls on batch discussion posts (the post's body is the question); one vote per person.
-- Additive and safe to run twice.
CREATE TABLE IF NOT EXISTS "post_polls" (
  "postId" TEXT NOT NULL,
  "options" JSONB NOT NULL,
  CONSTRAINT "post_polls_pkey" PRIMARY KEY ("postId"),
  CONSTRAINT "post_polls_postId_fkey" FOREIGN KEY ("postId") REFERENCES "batch_posts"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE TABLE IF NOT EXISTS "poll_votes" (
  "postId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "option" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "poll_votes_pkey" PRIMARY KEY ("postId", "userId"),
  CONSTRAINT "poll_votes_postId_fkey" FOREIGN KEY ("postId") REFERENCES "post_polls"("postId") ON DELETE CASCADE ON UPDATE CASCADE
);
ALTER TABLE "post_polls" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "poll_votes" ENABLE ROW LEVEL SECURITY;
