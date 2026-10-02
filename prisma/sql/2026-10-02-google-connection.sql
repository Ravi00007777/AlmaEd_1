-- Teachers' and students' own Google Calendar connections. Additive only.
CREATE TABLE "GoogleConnection" (
  "userId" TEXT PRIMARY KEY,
  "email" TEXT NOT NULL,
  "refreshToken" TEXT NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
