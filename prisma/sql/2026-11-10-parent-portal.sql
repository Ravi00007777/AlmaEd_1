-- Parent portal: parents, their children (student User ids) and one-time sign-in links. New tables only.
-- Additive and safe to run twice.
CREATE TABLE IF NOT EXISTS "parents" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "phone" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "parents_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "parents_email_key" ON "parents"("email");

CREATE TABLE IF NOT EXISTS "parent_children" (
  "parentId" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "parent_children_pkey" PRIMARY KEY ("parentId", "studentId"),
  CONSTRAINT "parent_children_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "parents"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "parent_children_studentId_idx" ON "parent_children"("studentId");

CREATE TABLE IF NOT EXISTS "parent_login_tokens" (
  "id" TEXT NOT NULL,
  "parentId" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "usedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "parent_login_tokens_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "parent_login_tokens_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "parents"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "parent_login_tokens_tokenHash_key" ON "parent_login_tokens"("tokenHash");
CREATE INDEX IF NOT EXISTS "parent_login_tokens_parentId_createdAt_idx" ON "parent_login_tokens"("parentId", "createdAt");
