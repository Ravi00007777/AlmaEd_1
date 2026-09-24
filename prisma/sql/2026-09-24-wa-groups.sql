-- Brings the live database up to main's schema (WhatsApp tags, message log,
-- group conversations). Additive only: it creates what the code needs and
-- drops nothing, so columns left by the earlier 1:1 relay (User.waJid,
-- Batch.tag, ...) stay in place with their data; Prisma ignores them.
-- Without this, every full `User` read fails with
-- "The column `User.waTag` does not exist", which breaks login.
-- Apply with: npx prisma db execute --file prisma/sql/2026-09-24-wa-groups.sql --schema prisma/schema.prisma
-- Runs in one transaction: any failure leaves the database unchanged.

BEGIN;

CREATE TYPE "WaDirection" AS ENUM ('TEACHER_TO_STUDENT', 'STUDENT_TO_TEACHER');
CREATE TYPE "WaStatus" AS ENUM ('RELAYED', 'FLAGGED', 'DROPPED');

ALTER TABLE "User" ADD COLUMN "waTag" TEXT;
CREATE UNIQUE INDEX "User_waTag_key" ON "User"("waTag");

CREATE TABLE "WaMessage" (
    "id" TEXT NOT NULL,
    "teacherId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "direction" "WaDirection" NOT NULL,
    "waMessageId" TEXT,
    "outMessageId" TEXT,
    "content" TEXT NOT NULL,
    "status" "WaStatus" NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "WaMessage_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "WaMessage_waMessageId_key" ON "WaMessage"("waMessageId");
CREATE INDEX "WaMessage_teacherId_studentId_sentAt_idx" ON "WaMessage"("teacherId", "studentId", "sentAt");
CREATE INDEX "WaMessage_outMessageId_idx" ON "WaMessage"("outMessageId");
ALTER TABLE "WaMessage" ADD CONSTRAINT "WaMessage_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "WaMessage" ADD CONSTRAINT "WaMessage_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "WaConversation" (
    "id" TEXT NOT NULL,
    "teacherId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "teacherGroupJid" TEXT,
    "studentGroupJid" TEXT,
    "groupName" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "WaConversation_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "WaConversation_teacherGroupJid_key" ON "WaConversation"("teacherGroupJid");
CREATE UNIQUE INDEX "WaConversation_studentGroupJid_key" ON "WaConversation"("studentGroupJid");
CREATE UNIQUE INDEX "WaConversation_teacherId_studentId_key" ON "WaConversation"("teacherId", "studentId");
ALTER TABLE "WaConversation" ADD CONSTRAINT "WaConversation_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "WaConversation" ADD CONSTRAINT "WaConversation_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

COMMIT;
