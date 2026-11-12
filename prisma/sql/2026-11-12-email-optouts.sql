-- People who turned off the extra class reminder emails (1 day, 1 hour, 10 min). Additive and safe to run twice.
CREATE TABLE IF NOT EXISTS "email_optouts" (
  "userId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "email_optouts_pkey" PRIMARY KEY ("userId"),
  CONSTRAINT "email_optouts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
ALTER TABLE "email_optouts" ENABLE ROW LEVEL SECURITY;
